"""NITI Aayog district MPI -> tidy/niti_mpi/district.csv

Usage:
    python pipeline/sources/niti_mpi_extract.py   # report text -> raw/niti_mpi/district_mpi_2023.csv
    python pipeline/sources/niti_mpi.py           # that file -> tidy/niti_mpi/district.csv

Indicators: mpi_h (headcount ratio, % of people who are multidimensionally poor), mpi_a (intensity, the
average share of weighted deprivations among the poor, %) and mpi (H x A). Year 2020 is NFHS-5 (2019-21);
year 2016 is NFHS-4 (2015-16) and is kept only for the 575 districts NITI Aayog calls comparable across the
two surveys, so a change over time is never shown across a boundary change.

Linking the report's 707 districts (2017 boundaries) to Census 2011 districts, in the same way as the NFHS
fact sheets (sources/nfhs.py): a 2011 district takes the NITI figure of the district with the same name in the
same state. Otherwise it takes the figure of the district whose NFHS-5 fact sheet sources/nfhs.py already uses
for it (the today's district holding most of its 2011 population). Districts created after 2011 that are not
the main successor of a 2011 district are not shown at 2011 level.
"""
import csv
import re
from pathlib import Path

SOURCE_ID = "niti_mpi"
ROOT = Path(__file__).resolve().parents[1]
PRIORITY = {"census_name": 0, "manual": 1, "lgd_name": 2}
STATE_2011 = {"Telangana": ["28"], "Ladakh": ["01"], "Jammu & Kashmir": ["01"], "Delhi": ["07"],
              "Dadra & Nagar Haveli & Daman & Diu": ["25", "26"]}
# 2011 name -> report name, where neither the name nor the fact-sheet link finds it
NAME = {("Sikkim", "East District"): "Gangtok", ("Sikkim", "West District"): "Gyalshing",
        ("Sikkim", "North  District"): "Mangan", ("Sikkim", "North District"): "Mangan", ("Sikkim", "South District"): "Namchi"}


def norm(s):
    return re.sub(r"[^a-z]", "", s.lower())


def alts(name):
    return {norm(x) for x in re.split(r"[()]", name) if x.strip()} | {norm(re.sub(r"\(.*?\)", "", name))}


def num(v):
    return None if v == "" else float(v)


def main():
    rows = list(csv.DictReader(open(ROOT / "raw/niti_mpi/district_mpi_2023.csv", encoding="utf-8")))
    states = {r["state_code"]: r["name"] for r in csv.DictReader(open(ROOT / "places/states.csv", encoding="utf-8"))}
    by_state_name = {norm(v.replace("&", "and")): k for k, v in states.items()}
    for r in rows:
        r["codes"] = STATE_2011.get(r["state"]) or [by_state_name[norm(r["state"].replace("&", "and"))]]
    districts = list(csv.DictReader(open(ROOT / "places/districts.csv", encoding="utf-8")))
    files = list(csv.DictReader(open(ROOT / "raw/nfhs/nfhs5_district_files.csv", encoding="utf-8")))
    best = {}
    for f in files:
        if f["link_method"] not in PRIORITY:
            continue
        key = (PRIORITY[f["link_method"]], -float(f["lgd_pop_share"] or 1))
        if f["pc11_district"] not in best or key < best[f["pc11_district"]][0]:
            best[f["pc11_district"]] = (key, f["file"])
    by_file = {r["nfhs_file"]: r for r in rows if r["nfhs_file"]}
    links = {}
    for d in districts:
        sc = d["state_code"]; n = norm(d["name"])
        cands = [r for r in rows if sc in r["codes"] and (n in alts(r["district"]))]
        manual = NAME.get((states[sc], d["name"]))
        if manual:
            cands = [r for r in rows if sc in r["codes"] and r["district"] == manual]
        if len(cands) == 1:
            links[d["district_id"]] = (cands[0], "name")
        elif d["district_id"] in best and best[d["district_id"]][1] in by_file:
            links[d["district_id"]] = (by_file[best[d["district_id"]][1]], "nfhs_sheet")
    out = []
    for pid, (r, how) in links.items():
        for ind, col in (("mpi_h", "h"), ("mpi_a", "a"), ("mpi", "mpi")):
            v = num(r[f"{col}_2019_21"])
            if v is not None:
                out.append((pid, ind, "2020", v))
            v = num(r[f"{col}_2015_16"])
            if v is not None and r["comparable_2015_16"] == "1":
                out.append((pid, ind, "2016", v))
    out.sort(key=lambda x: (x[1], x[0], x[2]))
    path = ROOT / "tidy" / SOURCE_ID / "district.csv"
    path.parent.mkdir(parents=True, exist_ok=True)
    with open(path, "w", newline="", encoding="utf-8") as f:
        w = csv.writer(f, lineterminator="\n")
        w.writerow(["place_id", "indicator_id", "year", "value", "source_id"])
        for p, i, y, v in out:
            w.writerow([p, i, y, int(v) if v.is_integer() else v, SOURCE_ID])
    with open(ROOT / "raw/niti_mpi/link_2011.csv", "w", newline="", encoding="utf-8") as f:
        w = csv.writer(f, lineterminator="\n"); w.writerow(["district_id", "name_2011", "niti_state", "niti_district", "link"])
        names = {d["district_id"]: d["name"] for d in districts}
        for pid in sorted(links):
            r, how = links[pid]; w.writerow([pid, names[pid], r["state"], r["district"], how])
    missing = [f'{d["district_id"]} {d["name"]}' for d in districts if d["district_id"] not in links]
    print(f"Linked {len(links)} of {len(districts)} 2011 districts ({sum(1 for _, h in links.values() if h == 'name')} by name)")
    if missing:
        print("Not linked:", ", ".join(missing))
    print(f"Wrote {len(out):,} rows to {path.relative_to(ROOT.parent)}")


if __name__ == "__main__":
    main()
