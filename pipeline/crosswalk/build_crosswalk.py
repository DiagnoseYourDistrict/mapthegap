"""Link today's districts and sub-districts (Local Government Directory) to Census 2011 units.

Usage:
    pip install openpyxl
    python pipeline/crosswalk/build_crosswalk.py

Inputs:
    pipeline/raw/lgd/lgd_all_districts_<date>.xlsx      LGD "All Districts of India" (Xls report)
    pipeline/raw/lgd/lgd_all_subdistricts_<date>.xlsx   LGD "All Sub-Districts of India" (Xls report)
    pipeline/places/*.csv and pipeline/tidy/pca/*.csv   2011 units and their 2011 population

Output:
    pipeline/crosswalk/lgd_to_2011.csv   one row per (today's unit, 2011 unit) pair
    pipeline/crosswalk/BUILT.txt         the LGD download date and counts
See README.md in this folder for the method.
"""
import csv
import glob
import re
import sys
import warnings
from collections import defaultdict
from pathlib import Path

import openpyxl

PIPE = Path(__file__).resolve().parents[1]
warnings.filterwarnings("ignore", category=UserWarning, module="openpyxl")


def latest(pattern):
    files = sorted(glob.glob(str(PIPE / "raw" / "lgd" / pattern)))
    if not files:
        sys.exit(f"Missing pipeline/raw/lgd/{pattern}. Download it from https://lgdirectory.gov.in/downloadDirectory.do")
    return Path(files[-1])


def rows(path, header):
    data = list(openpyxl.load_workbook(path, read_only=True).active.iter_rows(values_only=True))
    i = next(k for k, r in enumerate(data) if r and r[0] == "S.No.")
    got = [str(c).strip() for c in data[i]]
    if got != header:
        sys.exit(f"{path.name}: unexpected columns {got}. LGD may have changed its report format.")
    return [dict(zip(header, r)) for r in data[i + 1:] if r and r[0] is not None]


def code(v):
    return int(v) if v not in (None, "", 0, 0.0) else 0


def title(s):
    return re.sub(r"\s+", " ", str(s)).strip()


def main():
    dfile = latest("lgd_all_districts_*.xlsx")
    sfile = latest("lgd_all_subdistricts_*.xlsx")
    stamp = re.search(r"(\d{4}-\d{2}-\d{2})", dfile.name).group(1)
    D = rows(dfile, ["S.No.", "State Code", "State Name (In English)", "District Code", "District Name(In English)", "Census 2001 Code", "Census 2011 Code"])
    SD = rows(sfile, ["S.No.", "State Code", "State Name", "District Code", "District Name", "Sub-district Code", "Sub-district Version", "Sub-district Name", "Census 2001 Code", "Census 2011 Code"])

    # 2011 units, keyed by their national Census 2011 codes
    with open(PIPE / "places/districts.csv", encoding="utf-8") as f:
        d11 = {r["district_id"][3:]: r["district_id"] for r in csv.DictReader(f)}
    with open(PIPE / "places/blocks.csv", encoding="utf-8") as f:
        s11 = {r["block_id"][7:]: r["block_id"] for r in csv.DictReader(f)}
    pop = {}
    for p in glob.glob(str(PIPE / "tidy/pca/*.csv")):
        with open(p, encoding="utf-8") as f:
            for r in csv.DictReader(f):
                if r["indicator_id"] == "pop" and r["year"] == "2011":
                    pop[r["place_id"]] = float(r["value"])

    out = []
    # ---- sub-districts ----
    by_district = defaultdict(list)  # LGD district code -> list of (2011 block id or None, LGD sub-district row)
    for r in SD:
        c11 = code(r["Census 2011 Code"])
        bid = s11.get(f"{c11:05d}") if c11 else None
        by_district[code(r["District Code"])].append((bid, r))

    # ---- districts: population-weighted parents from their sub-districts ----
    dist_main = {}
    unmapped = []
    for r in D:
        lc = code(r["District Code"]); name = title(r["District Name(In English)"]); state = title(r["State Name (In English)"])
        weights = defaultdict(float); unknown = 0
        for bid, _ in by_district.get(lc, []):
            if bid:
                weights[bid[:6]] += pop.get(bid, 0)
            else:
                unknown += 1
        total = sum(weights.values())
        c11 = code(r["Census 2011 Code"])
        own = d11.get(f"{c11:03d}") if c11 else None
        if total > 0:
            parts = sorted(weights.items(), key=lambda kv: -kv[1])
            for k, (did, w) in enumerate(parts):
                note = []
                if own and did == own:
                    note.append("Same LGD and Census 2011 district")
                elif not own:
                    note.append("Created after 2011")
                if len(parts) > 1:
                    note.append(f"Drawn from {len(parts)} Census 2011 districts")
                if unknown:
                    note.append(f"{unknown} of its sub-district{'s are' if unknown > 1 else ' is'} new since 2011 and not counted in the share")
                out.append(["district", lc, name, state, did, round(w / total, 4), "; ".join(note)])
            dist_main[lc] = parts[0][0]
        elif own:
            out.append(["district", lc, name, state, own, "", "Linked by its Census 2011 code; sub-districts are all new"])
            dist_main[lc] = own
        else:
            unmapped.append(f"{name} ({state})")

    for lc, items in by_district.items():
        for bid, r in items:
            name = title(r["Sub-district Name"]); parent = f"{title(r['District Name'])}, {title(r['State Name'])}"
            sc = code(r["Sub-district Code"])
            if bid:
                out.append(["subdistrict", sc, name, parent, bid, 1.0, ""])
            elif lc in dist_main:
                out.append(["subdistrict", sc, name, parent, dist_main[lc], "", "New since 2011; data shown for the 2011 district that holds most of its district"])

    out.sort(key=lambda x: (x[0], x[1], -(x[5] or 0)))
    path = PIPE / "crosswalk/lgd_to_2011.csv"
    with open(path, "w", newline="", encoding="utf-8") as f:
        w = csv.writer(f, lineterminator="\n")
        w.writerow(["lgd_level", "lgd_code", "lgd_name", "lgd_parent", "pc11_id", "pop_share", "note"])
        w.writerows(out)
    n_d = len({x[1] for x in out if x[0] == "district"}); n_s = len({x[1] for x in out if x[0] == "subdistrict"})
    new_d = len([r for r in D if not code(r["Census 2011 Code"])])
    (PIPE / "crosswalk/BUILT.txt").write_text(
        f"LGD files of {stamp}: {n_d} of {len(D)} districts ({new_d} created after 2011) and {n_s} of {len(SD)} sub-districts linked\n", encoding="utf-8")
    print((PIPE / "crosswalk/BUILT.txt").read_text().strip())
    if unmapped:
        print("Not linked (no sub-district with a Census 2011 code):", ", ".join(unmapped))


if __name__ == "__main__":
    main()
