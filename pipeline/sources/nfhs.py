"""NFHS district fact sheets -> tidy/nfhs/district.csv

Usage:
    python pipeline/sources/nfhs.py

Reads raw/nfhs/nfhs5_district_factsheet_values.csv.gz (built by nfhs_extract.py from the official fact
sheets) and raw/nfhs/nfhs5_district_files.csv (which 2011 district each fact sheet belongs to).
Every indicator in indicators.csv with source_id "nfhs" is taken from the fact sheet row with the same
number (h73 = indicator 73). NFHS-5 values go to year 2020 (fieldwork 2019-21) and the NFHS-4 column,
where the sheet shows one, to 2016 (2015-16).

Linking to Census 2011 districts: a fact sheet whose district has the same name as a 2011 district is used
for it. Where a 2011 district has no such sheet (it was renamed or split), the sheet of the today's district
holding most of its 2011 population is used. Values in brackets (25-49 unweighted cases) are kept; "*"
(fewer than 25 cases) is left out. Sheets for districts created after 2011 that are not the main successor
of a 2011 district are not shown at 2011 level.
"""
import csv
import gzip
from collections import defaultdict
from pathlib import Path

SOURCE_ID = "nfhs"
ROOT = Path(__file__).resolve().parents[1]
PRIORITY = {"census_name": 0, "manual": 1, "lgd_name": 2}


def val(s):
    s = s.strip().replace(",", "").strip("()")
    try:
        return float(s)
    except ValueError:
        return None


def main():
    inds = {int(r["id"][1:]): r["id"] for r in csv.DictReader(open(ROOT / "indicators.csv", encoding="utf-8"))
            if r["source_id"] == SOURCE_ID}
    files = list(csv.DictReader(open(ROOT / "raw/nfhs/nfhs5_district_files.csv", encoding="utf-8")))
    best = {}
    for f in files:
        if f["link_method"] not in PRIORITY:
            continue
        key = (PRIORITY[f["link_method"]], -float(f["lgd_pop_share"] or 1))
        if f["pc11_district"] not in best or key < best[f["pc11_district"]][0]:
            best[f["pc11_district"]] = (key, f["file"])
    use = {file: pid for pid, (_, file) in best.items()}
    # canonical labels, to catch a sheet whose numbering is off
    vals = list(csv.DictReader(gzip.open(ROOT / "raw/nfhs/nfhs5_district_factsheet_values.csv.gz", "rt", encoding="utf-8")))
    canon = defaultdict(lambda: defaultdict(int))
    for r in vals:
        canon[int(r["ind_no"])][r["label"][:40]] += 1
    canon = {n: max(c, key=c.get) for n, c in canon.items()}
    by_label = {v: k for k, v in canon.items()}
    out = {}
    for r in vals:
        pid = use.get(r["file"])
        if not pid:
            continue
        n = int(r["ind_no"])
        if r["label"][:40] != canon[n]:
            n = by_label.get(r["label"][:40])
            if n is None:
                continue
        if n not in inds:
            continue
        for year, col in (("2020", "nfhs5"), ("2016", "nfhs4")):
            v = val(r[col])
            if v is not None:
                out[(pid, inds[n], year)] = v
    rows = sorted(out.items(), key=lambda kv: (kv[0][1], kv[0][0], kv[0][2]))
    path = ROOT / "tidy" / SOURCE_ID / "district.csv"
    with open(path, "w", newline="", encoding="utf-8") as f:
        w = csv.writer(f, lineterminator="\n")
        w.writerow(["place_id", "indicator_id", "year", "value", "source_id"])
        for (p, i, y), v in rows:
            w.writerow([p, i, y, int(v) if v.is_integer() else v, SOURCE_ID])
    # fact sheet link for each 2011 district
    dpath = ROOT / "places" / "districts.csv"
    d = list(csv.DictReader(open(dpath, encoding="utf-8")))
    url = {f["file"]: f["url"] for f in files}
    for r in d:
        r["nfhs_pdf"] = url[best[r["district_id"]][1]] if r["district_id"] in best else ""
    with open(dpath, "w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=list(d[0]), lineterminator="\n")
        w.writeheader(); w.writerows(d)
    # fact sheets not shown at 2011 level
    with open(ROOT / "places" / "nfhs_new_districts.csv", "w", newline="", encoding="utf-8") as f:
        w = csv.writer(f, lineterminator="\n"); w.writerow(["nfhs_file"])
        for x in sorted({fl["file"] for fl in files} - set(use)):
            w.writerow([x])
    print(f"Wrote {len(rows):,} rows for {len({k[0] for k in out})} districts to {path.relative_to(ROOT.parent)}")


if __name__ == "__main__":
    main()
