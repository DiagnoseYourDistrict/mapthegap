"""Panchayat Advancement Index (Ministry of Panchayati Raj) -> panchayat files and district summaries.

Usage:
    python pipeline/sources/pai_download.py   # optional: fetch fresh scores from pai.gov.in into raw/pai/
    python pipeline/sources/pai.py            # build the outputs below

Reads raw/pai/pai_gp_<year>.csv.gz (one row per gram panchayat: LGD codes, names, overall score and the
nine theme scores) and writes:

  tidy/pai/district.csv       averages over all scored gram panchayats, for each Census 2011 district
                              (today's LGD districts are added to the 2011 district that holds most of
                              their 2011 population; see crosswalk/README.md)
  ../public/data/pai/index.json        every LGD district with its averages, plus state and India averages
  ../public/data/pai/d_<lgd>.json      every gram panchayat of one LGD district, with block names

Years: PAI 1.0 is 2022-23 (stored as year 2022), PAI 2.0 is 2023-24 (year 2023).
Grades follow the PAI report: Achiever 90 and above, Front Runner 75 to 90, Performer 60 to 75,
Aspirant 40 to 60, Beginner below 40.
"""
import csv
import gzip
import json
from collections import defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT.parent / "public" / "data" / "pai"
YEARS = {"2022-23": "2022", "2023-24": "2023"}
COLS = ["pai", "t1_poverty_livelihoods", "t2_health", "t3_child_friendly", "t4_water", "t5_clean_green",
        "t6_infrastructure", "t7_socially_just", "t8_good_governance", "t9_women_friendly"]
IND = ["pai", "pai_t1", "pai_t2", "pai_t3", "pai_t4", "pai_t5", "pai_t6", "pai_t7", "pai_t8", "pai_t9"]


def mean(xs):
    return round(sum(xs) / len(xs), 2) if xs else None


def dumps(o):
    return json.dumps(o, ensure_ascii=False, separators=(",", ":"))


def main():
    # LGD district -> main 2011 district, and state names
    main11 = {}
    for r in csv.DictReader(open(ROOT / "crosswalk/lgd_to_2011.csv", encoding="utf-8")):
        if r["lgd_level"] == "district" and r["pop_share"]:
            s = float(r["pop_share"])
            if r["lgd_code"] not in main11 or s > main11[r["lgd_code"]][1]:
                main11[r["lgd_code"]] = (r["pc11_id"], s, r["lgd_parent"])
    # state names from the LGD district list (state code -> name)
    import openpyxl
    wb = openpyxl.load_workbook(sorted((ROOT / "raw" / "lgd").glob("lgd_all_districts_*.xlsx"))[-1], read_only=True)
    lgd_state_name, dist_state = {}, {}
    for r in list(wb.active.iter_rows(values_only=True))[2:]:
        if r[1]:
            lgd_state_name[str(int(r[1]))] = r[2]
            dist_state[str(int(r[3]))] = str(int(r[1]))

    gp = {}            # gp code -> row data
    for label, year in YEARS.items():
        path = ROOT / "raw" / "pai" / f"pai_gp_{label}.csv.gz"
        if not path.exists():
            continue
        for r in csv.DictReader(gzip.open(path, "rt", encoding="utf-8")):
            r["state_lgd"] = dist_state.get(r["district_lgd"], r["state_lgd"])   # a few portal rows carry the wrong state
            vals = [float(r[c]) if r[c] not in ("", None) else None for c in COLS]
            if vals[0] is None:
                continue
            g = gp.setdefault(r["gp_lgd"], {"name": r["gp_name"], "block": r["block_lgd"], "block_name": r["block_name"],
                                            "district": r["district_lgd"], "district_name": r["district_name"],
                                            "state": r["state_lgd"], "y": {}})
            if year == "2023" or not g.get("set23"):   # names and units as in the latest year
                g.update(name=r["gp_name"], block=r["block_lgd"], block_name=r["block_name"],
                         district=r["district_lgd"], district_name=r["district_name"], state=r["state_lgd"], set23=year == "2023")
            g["y"][year] = vals
    years = sorted({y for g in gp.values() for y in g["y"]})
    # group
    by_d = defaultdict(list)
    for code, g in gp.items():
        by_d[g["district"]].append((code, g))
    def averages(items):
        out = {}
        for y in years:
            rows = [g["y"][y] for _, g in items if y in g["y"]]
            if rows:
                out[y] = [mean([r[k] for r in rows if r[k] is not None]) for k in range(len(COLS))]
                hi = sum(1 for r in rows if r[0] >= 75) / len(rows) * 100
                lo = sum(1 for r in rows if r[0] < 60) / len(rows) * 100
                out[y] += [round(hi, 1), round(lo, 1), len(rows)]
        return out

    OUT.mkdir(parents=True, exist_ok=True)
    for f in OUT.glob("d_*.json"):
        f.unlink()
    index = {"years": {y: l for l, y in YEARS.items() if y in years},
             "cols": IND + ["pai_hi", "pai_lo", "n"], "districts": [], "states": {}, "india": averages(list(gp.items()))}
    by_s = defaultdict(list)
    to11 = defaultdict(list)
    for d, items in sorted(by_d.items(), key=lambda kv: int(kv[0])):
        g0 = items[0][1]
        by_s[g0["state"]].extend(items)
        pc = main11.get(d, (None, 0, ""))[0]
        if pc:
            to11[pc].extend(items)
        index["districts"].append({"lgd": d, "n": g0["district_name"], "s": g0["state"], "pc11": pc, "avg": averages(items)})
        blocks = {}
        rows = []
        for code, g in sorted(items, key=lambda kv: (kv[1]["block_name"], kv[1]["name"])):
            blocks[g["block"]] = g["block_name"]
            rows.append([code, g["name"], g["block"]] + [[round(v, 1) if v is not None else None for v in g["y"][y]] if y in g["y"] else None for y in years])
        (OUT / f"d_{d}.json").write_text(dumps({"lgd": d, "n": g0["district_name"], "years": years, "blocks": blocks, "gps": rows}), encoding="utf-8")
    for s, items in by_s.items():
        index["states"][s] = {"n": lgd_state_name.get(s, s), "avg": averages(items)}
    (OUT / "index.json").write_text(dumps(index), encoding="utf-8")
    # tidy district file (2011 units)
    rows = []
    for pc, items in to11.items():
        for y, v in averages(items).items():
            for k, ind in enumerate(IND + ["pai_hi", "pai_lo"]):
                if v[k] is not None:
                    rows.append([pc, ind, y, v[k], "pai"])
    rows.sort(key=lambda r: (r[1], r[0], r[2]))
    tp = ROOT / "tidy" / "pai" / "district.csv"
    tp.parent.mkdir(parents=True, exist_ok=True)
    with open(tp, "w", newline="", encoding="utf-8") as f:
        w = csv.writer(f, lineterminator="\n")
        w.writerow(["place_id", "indicator_id", "year", "value", "source_id"])
        w.writerows(rows)
    print(f"{len(gp):,} gram panchayats in {len(by_d)} LGD districts; {len(to11)} Census 2011 districts; {len(rows):,} tidy rows")


if __name__ == "__main__":
    main()
