"""Build the site's data files from the tidy files.

Usage:
    python pipeline/build_site.py            # check the tidy files and write public/data
    python pipeline/build_site.py --check    # check only; fail if public/data is out of date

Inputs (all in pipeline/):
    sources.csv           one row per source: URL, licence, download date, checksum
    indicators.csv        the indicator catalogue
    places/*.csv          states, districts and blocks (Census 2011 codes)
    tidy/<source>/*.csv   observations: place_id, indicator_id, year, value, source_id
    crosswalk/*.csv       optional: today's LGD units linked to 2011 units (see crosswalk/README.md)

Outputs (public/data/):
    meta.json, data_d.json, data_s_<state>.json, places.json, sources.json, crosswalk.json
    and pipeline/tidy/MANIFEST.csv with a SHA-256 checksum of every tidy file.
"""
import csv
import hashlib
import json
import re
import sys
from collections import defaultdict
from pathlib import Path

PIPE = Path(__file__).resolve().parent
OUT = PIPE.parent / "public" / "data"
TIDY_HEADER = ["place_id", "indicator_id", "year", "value", "source_id"]


def read_csv(path):
    with open(path, newline="", encoding="utf-8") as f:
        return list(csv.DictReader(f))


def sha256(path):
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for chunk in iter(lambda: f.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()


def num(s):
    v = float(s)
    return int(v) if v.is_integer() else v


class Errors(list):
    def add(self, msg):
        if len(self) < 50:
            print("ERROR:", msg, file=sys.stderr)
        self.append(msg)


def load():
    err = Errors()
    sources = read_csv(PIPE / "sources.csv")
    sids = {s["source_id"] for s in sources}
    inds = read_csv(PIPE / "indicators.csv")
    ind_by_id = {i["id"]: i for i in inds}
    for i in inds:
        if i["source_id"] not in sids:
            err.add(f"indicators.csv: {i['id']} uses unknown source {i['source_id']}")
        if i["level"] not in ("d", "ds"):
            err.add(f"indicators.csv: {i['id']} level must be d or ds")
    states = {r["state_code"]: r["name"] for r in read_csv(PIPE / "places/states.csv")}
    districts = {r["district_id"]: r for r in read_csv(PIPE / "places/districts.csv")}
    blocks = {r["block_id"]: r for r in read_csv(PIPE / "places/blocks.csv")}
    for b in blocks.values():
        if b["district_id"] not in districts:
            err.add(f"places/blocks.csv: {b['block_id']} has unknown district {b['district_id']}")

    obs_d = defaultdict(lambda: defaultdict(dict))
    obs_s = defaultdict(lambda: defaultdict(lambda: defaultdict(dict)))
    manifest = []
    seen = set()
    for path in sorted((PIPE / "tidy").glob("*/*.csv")):
        rows = read_csv(path)
        with open(path, newline="", encoding="utf-8") as f:
            header = next(csv.reader(f))
        if header != TIDY_HEADER:
            err.add(f"{path}: header must be {','.join(TIDY_HEADER)}")
            continue
        for n, r in enumerate(rows, 2):
            where = f"{path.relative_to(PIPE)}:{n}"
            pid, ind, yr, val, sid = (r[k] for k in TIDY_HEADER)
            if ind not in ind_by_id:
                err.add(f"{where}: unknown indicator {ind}")
                continue
            if sid != ind_by_id[ind]["source_id"]:
                err.add(f"{where}: source {sid} does not match indicators.csv ({ind_by_id[ind]['source_id']})")
            if not (yr.isdigit() and len(yr) == 4):
                err.add(f"{where}: year must be four digits")
            try:
                v = num(val)
            except ValueError:
                err.add(f"{where}: value is not a number: {val!r}")
                continue
            key = (pid, ind, yr)
            if key in seen:
                err.add(f"{where}: duplicate {key}")
            seen.add(key)
            if pid in districts:
                obs_d[ind][pid][yr] = v
            elif pid in blocks:
                if ind_by_id[ind]["level"] != "ds":
                    err.add(f"{where}: {ind} is district-only but has a block value")
                obs_s[pid[:2]][ind][pid][yr] = v
            else:
                err.add(f"{where}: unknown place {pid}")
        manifest.append([str(path.relative_to(PIPE / "tidy")), len(rows), sha256(path)])
    if err:
        sys.exit(f"{len(err)} problem(s) in the pipeline files. Nothing was written.")
    return sources, inds, states, districts, blocks, obs_d, obs_s, manifest


def crosswalk(names):
    """Optional crosswalk from today's LGD units to 2011 units (built by crosswalk/build_crosswalk.py).

    For the browser, rows that add nothing to search are left out: a unit with the same
    name as its 2011 unit and no change. The full table stays in pipeline/crosswalk/lgd_to_2011.csv.
    """
    path = PIPE / "crosswalk" / "lgd_to_2011.csv"
    if not path.exists():
        return None
    norm = lambda x: re.sub(r"[^a-z]", "", x.lower())
    rows = [r for r in read_csv(path) if not (
        r["pop_share"] == "1.0" and r["note"] in ("", "Same LGD and Census 2011 district")
        and norm(r["lgd_name"]) == norm(names.get(r["pc11_id"], "")))]
    # Compact form for the browser: [lgd_level, lgd_code, name, parent_name, pc11_id, share_of_2011_pop, note]
    return {
        "built": (PIPE / "crosswalk" / "BUILT.txt").read_text(encoding="utf-8").strip() if (PIPE / "crosswalk" / "BUILT.txt").exists() else "",
        "rows": [[r["lgd_level"], r["lgd_code"], r["lgd_name"], r["lgd_parent"], r["pc11_id"],
                  float(r["pop_share"]) if r["pop_share"] else None, r["note"]] for r in rows],
    }


def dumps(obj):
    return json.dumps(obj, ensure_ascii=False, separators=(",", ":"), sort_keys=False)


def build():
    sources, inds, states, districts, blocks, obs_d, obs_s, manifest = load()
    year_labels = {}
    for r in read_csv(PIPE / "places/year_labels.csv"):
        year_labels.setdefault(r["source_id"], {})[r["year"]] = r["label"]
    src_by_id = {s["source_id"]: s for s in sources}
    files = {}

    meta_inds = []
    for i in inds:
        s = src_by_id[i["source_id"]]
        years = sorted({y for p in obs_d.get(i["id"], {}).values() for y in p}
                       | {y for st in obs_s.values() for p in st.get(i["id"], {}).values() for y in p})
        meta_inds.append({
            "id": i["id"], "label": i["label"], "theme": i["theme"], "unit": i["unit"], "dir": int(i["dir"]),
            "source": s["name"] + (f", via {s['via']}" if s["via"] else ""), "source_id": i["source_id"],
            "level": i["level"], "note": i["note"], "years": years, "group": i.get("group", ""),
        })
    files["meta.json"] = {
        "indicators": meta_inds,
        "states": dict(sorted(states.items())),
        "districts": {k: {"n": v["name"], "s": states[v["state_code"]], **({"pdf": v["nfhs_pdf"]} if v["nfhs_pdf"] else {})}
                      for k, v in districts.items()},
        "nfhs_new_districts": [r["nfhs_file"] for r in read_csv(PIPE / "places/nfhs_new_districts.csv")],
        "year_labels": year_labels,
    }
    files["data_d.json"] = {i: dict(sorted(p.items())) for i, p in obs_d.items()}
    for st in sorted(states):
        files[f"data_s_{st}.json"] = {i: dict(sorted(p.items())) for i, p in obs_s.get(st, {}).items()}
    # search index: [id, name, parent label]
    files["places.json"] = (
        [[k, v["name"], states[v["state_code"]]] for k, v in sorted(districts.items())]
        + [[k, v["name"], districts[v["district_id"]]["name"] + ", " + states[k[:2]]] for k, v in sorted(blocks.items())]
    )
    files["sources.json"] = sources
    cw = crosswalk({**{k: v['name'] for k, v in districts.items()}, **{k: v['name'] for k, v in blocks.items()}})
    if cw:
        files["crosswalk.json"] = cw
    return files, manifest


def main():
    check = "--check" in sys.argv
    files, manifest = build()
    stale = []
    for name, obj in files.items():
        text = dumps(obj)
        path = OUT / name
        if check:
            if not path.exists() or path.read_text(encoding="utf-8") != text:
                stale.append(name)
        else:
            OUT.mkdir(parents=True, exist_ok=True)
            path.write_text(text, encoding="utf-8")
    mpath = PIPE / "tidy" / "MANIFEST.csv"
    mtext = "file,rows,sha256\n" + "".join(f"{f},{n},{h}\n" for f, n, h in manifest)
    if check:
        if not mpath.exists() or mpath.read_text(encoding="utf-8") != mtext:
            stale.append("tidy/MANIFEST.csv")
        if stale:
            sys.exit("Out of date: " + ", ".join(stale) + ". Run python pipeline/build_site.py and commit the result.")
        print(f"OK: {len(files)} data files match the pipeline.")
    else:
        mpath.write_text(mtext, encoding="utf-8")
        print(f"Wrote {len(files)} files to {OUT.relative_to(PIPE.parent)} from {len(manifest)} tidy files.")


if __name__ == "__main__":
    main()
