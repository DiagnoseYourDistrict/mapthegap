"""One-time import of the hand-built site files (release of 2026-11-28) into tidy files.

The first versions of MapTheGap were built by hand and uploaded as JSON. This script
turns those JSON files into the pipeline's tidy format so that every later change is
made in the pipeline and can be reviewed line by line.

Usage:
    python pipeline/sources/legacy_import.py path/to/old-site-folder

Writes:
    pipeline/indicators.csv
    pipeline/places/states.csv, districts.csv, blocks.csv, nfhs_new_districts.csv
    pipeline/tidy/<source_id>/district.csv and block_<state>.csv
"""
import csv
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]

# Map the free-text source names in the old meta.json to source_id values in sources.csv.
SOURCE_IDS = {
    "NFHS district fact sheets": "nfhs",
    "Population Census of India (Primary Census Abstract)": "pca",
    "Economic Census of India": "ec",
    "Census 2011 Village Directory": "vd",
    "Mission Antyodaya village survey 2020": "ma",
    "Socio-Economic and Caste Census 2012": "secc",
    "DMSP-OLS night lights": "dmsp",
    "VIIRS annual night lights": "viirs",
}


def source_id(text):
    for prefix, sid in SOURCE_IDS.items():
        if text.startswith(prefix):
            return sid
    raise ValueError(f"Unknown source: {text}")


def write_csv(path, header, rows):
    path.parent.mkdir(parents=True, exist_ok=True)
    with open(path, "w", newline="", encoding="utf-8") as f:
        w = csv.writer(f, lineterminator="\n")
        w.writerow(header)
        w.writerows(rows)


def num(v):
    """Write numbers without float noise: 12.0 -> 12, 12.345678 kept as is."""
    if v is None:
        return ""
    if float(v).is_integer():
        return str(int(v))
    return repr(float(v))


def main(old):
    old = Path(old)
    meta = json.loads((old / "meta.json").read_text(encoding="utf-8"))
    inds = meta["indicators"]
    sid = {i["id"]: source_id(i["source"]) for i in inds}

    write_csv(ROOT / "indicators.csv",
              ["id", "label", "theme", "unit", "dir", "level", "source_id", "note"],
              [[i["id"], i["label"], i["theme"], i["unit"], i["dir"], i["level"], sid[i["id"]], i["note"]] for i in inds])

    write_csv(ROOT / "places/states.csv", ["state_code", "name"], sorted(meta["states"].items()))
    write_csv(ROOT / "places/districts.csv", ["district_id", "name", "state_code", "nfhs_pdf"],
              sorted([k, v["n"], k[:2], v.get("pdf", "")] for k, v in meta["districts"].items()))
    write_csv(ROOT / "places/nfhs_new_districts.csv", ["nfhs_file"], [[x] for x in meta["nfhs_new_districts"]])
    write_csv(ROOT / "places/year_labels.csv", ["year", "label"], sorted(meta["year_labels"].items()))

    blocks = []
    for g in sorted(old.glob("geo_subdist_*.json")):
        for f in json.loads(g.read_text(encoding="utf-8"))["features"]:
            p = f["properties"]
            if not p.get("subdistrict_name") or p["id"][:6] not in meta["districts"]:
                continue  # one unnamed shape with no 2011 district (01-000-00000)
            blocks.append([p["id"], p["subdistrict_name"], p["id"][:6]])
    write_csv(ROOT / "places/blocks.csv", ["block_id", "name", "district_id"], sorted(blocks))

    # tidy observations
    out = {}
    skipped = set()
    known = set(meta["districts"]) | {b[0] for b in blocks}
    files = [("district", old / "data_d.json")] + [("block_" + p.stem[-2:], p) for p in sorted(old.glob("data_s_*.json"))]
    for part, path in files:
        data = json.loads(path.read_text(encoding="utf-8"))
        for ind, places in data.items():
            for place, series in places.items():
                if place not in known:
                    # SHRUG placeholders (sub-district codes 99998 and 99999, district 000) for areas
                    # not matched to a named 2011 unit. They have no name, so they cannot be shown.
                    skipped.add(place)
                    continue
                for year, v in series.items():
                    if v is None:
                        continue
                    out.setdefault((sid[ind], part), []).append([place, ind, year, num(v), sid[ind]])
    tidy = ROOT / "tidy"
    for (s, part), rows in sorted(out.items()):
        rows.sort(key=lambda r: (r[1], r[0], r[2]))
        write_csv(tidy / s / f"{part}.csv", ["place_id", "indicator_id", "year", "value", "source_id"], rows)
    print(f"Left out {len(skipped)} unnamed placeholder places: {', '.join(sorted(skipped))}")
    print(f"Wrote {sum(len(r) for r in out.values()):,} observations in {len(out)} files")


if __name__ == "__main__":
    main(sys.argv[1])
