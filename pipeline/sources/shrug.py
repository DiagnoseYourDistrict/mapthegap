"""Rebuild the census, economic census, village and SECC indicators from the original SHRUG files.

SHRUG (Development Data Lab, version 2.2) publishes Population Census, Economic Census,
Village Directory, Mission Antyodaya and SECC data for every village and town ("shrid").
This script sums the shrid files up to Census 2011 districts and sub-districts (blocks), so
that every number on the site can be traced back to the published files.

Usage:
    python pipeline/sources/shrug.py download CACHE_DIR   # fetch the zip files (about 2 GB)
    python pipeline/sources/shrug.py build CACHE_DIR      # write the tidy files

`download` writes pipeline/raw/shrug/files.csv with the size and SHA-256 of every zip, and
`build` checks the zips against that list before it reads them.

Writes pipeline/tidy/<source_id>/district.csv and block_<state>.csv for pca, ec, vd, ma, secc
and pm25.

Methods (the same as the first hand-built version of the site, now scripted):
- Ratios are computed from summed counts, never by averaging village ratios.
- "% of villages" indicators count each rural shrid once (unweighted share).
- Economic Census rates per 1,000 people use the census population of the same area,
  interpolated linearly between censuses (and back to 1990), with geometric growth after 2011.
- SHRUG placeholder units (district 000, sub-districts 99998 and 99999) are left out.
"""
import csv
import hashlib
import io
import json
import subprocess
import sys
import zipfile
from pathlib import Path

import pandas as pd

ROOT = Path(__file__).resolve().parents[1]
LIST_URL = "https://www.devdatalab.org/shrug_download/data"
MODULES = [
    "shrug-pc-keys-csv", "shrug-pca91-csv", "shrug-pca01-csv", "shrug-pca11-csv",
    "shrug-ec90-csv", "shrug-ec98-csv", "shrug-ec05-csv", "shrug-ec13-csv",
    "shrug-vd11-csv", "shrug-antyodaya-csv", "shrug-secc-cons-rural-csv", "shrug-pm25-csv",
]
FILES = ROOT / "raw" / "shrug" / "files.csv"


# ---------------------------------------------------------------- download

def sha256(path):
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for chunk in iter(lambda: f.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()


def download(cache):
    cache.mkdir(parents=True, exist_ok=True)
    listing = json.loads(subprocess.run(["curl", "-sS", "-m", "120", LIST_URL],
                                        check=True, capture_output=True).stdout)
    rows = []
    for m in listing:
        url = m["secondary_download"]
        name = url.split("?")[0].rsplit("/", 1)[-1]
        if name[:-4] not in MODULES:
            continue
        dest = cache / name
        subprocess.run(["curl", "-sS", "-m", "1200", "-o", str(dest), url], check=True)
        rows.append([name, m["table_short_label"], dest.stat().st_size, sha256(dest)])
        print("downloaded", name)
    FILES.parent.mkdir(parents=True, exist_ok=True)
    with open(FILES, "w", newline="", encoding="utf-8") as f:
        w = csv.writer(f, lineterminator="\n")
        w.writerow(["file", "table", "bytes", "sha256"])
        w.writerows(sorted(rows))


def check(cache):
    with open(FILES, encoding="utf-8") as f:
        for r in csv.DictReader(f):
            got = sha256(cache / r["file"])
            if got != r["sha256"]:
                sys.exit(f"{r['file']}: checksum {got[:12]} does not match files.csv")


def read(cache, module, member, cols=None):
    with zipfile.ZipFile(cache / f"{module}.zip") as z:
        with z.open(member) as f:
            return pd.read_csv(io.TextIOWrapper(f, encoding="utf-8"), usecols=cols, low_memory=False)


# ---------------------------------------------------------------- geography

def code(series, width):
    """Zero-padded census code as text; missing codes become "x" so they match no place."""
    return series.map(lambda v: "x" if pd.isna(v) else f"{int(v):0{width}d}")


def geography(cache):
    """Rows of (shrid2, district, block, w): the share w of each shrid that lies in each block.

    About 800 shrids (mostly large towns such as Delhi, Hyderabad or Mumbai) span more than
    one sub-district. SHRUG lists every sub-district such a shrid touches. Its 2011 population
    is split across them so that each sub-district adds up to SHRUG's own published 2011
    sub-district total; the same split is used for every other year and source.
    """
    k = read(cache, "shrug-pc-keys-csv", "shrid_pc11subdist_key.csv")
    s = k.pc11_state_id.pipe(code, 2)
    d = k.pc11_district_id.pipe(code, 3)
    b = k.pc11_subdistrict_id.pipe(code, 5)
    g = pd.DataFrame({"shrid2": k.shrid2, "district": s + "-" + d, "block": s + "-" + d + "-" + b}).drop_duplicates()
    n = g.groupby("shrid2").block.transform("size")
    g["w"] = 1.0
    split = n > 1
    if split.any():
        pop = read(cache, "shrug-pca11-csv", "pc11_pca_clean_shrid.csv", ["shrid2", "pc11_pca_tot_p"])
        pop = pop.set_index("shrid2").pc11_pca_tot_p
        off = unit_files(cache, "shrug-pca11-csv", "pc11_pca_clean_pc11dist.csv", "pc11_pca_clean_pc11subdist.csv")
        official = off["block"].groupby("place").pc11_pca_tot_p.sum()
        whole = g[~split].assign(p=lambda x: x.shrid2.map(pop)).groupby("block").p.sum()
        resid = (official - whole.reindex(official.index).fillna(0)).clip(lower=0)
        sp = g[split].copy()
        sp["p"] = sp.shrid2.map(pop).fillna(0)
        sp["claim"] = sp.groupby("block").p.transform("sum")
        sp["alloc"] = sp.block.map(resid).fillna(0) * sp.p / sp.claim.where(sp.claim > 0)
        sp["alloc"] = sp.alloc.fillna(0)
        tot = sp.groupby("shrid2").alloc.transform("sum")
        cnt = sp.groupby("shrid2").block.transform("size")
        sp["w"] = (sp.alloc / tot.where(tot > 0)).fillna(1 / cnt)
        g.loc[split, "w"] = sp.w
    places = set(pd.read_csv(ROOT / "places/districts.csv", dtype=str).district_id)
    blocks = set(pd.read_csv(ROOT / "places/blocks.csv", dtype=str).block_id)
    g.loc[~g.district.isin(places), "district"] = None
    g.loc[~g.block.isin(blocks), "block"] = None
    return g


def urban_shrids(cache):
    return set(read(cache, "shrug-pc-keys-csv", "pc11u_shrid_key.csv", ["shrid2"]).shrid2)


def sums(df, geo, cols):
    """Weighted sums by district and by block. Returns {level: DataFrame indexed by place}."""
    df = df.merge(geo, on="shrid2", how="inner")
    df[cols] = df[cols].mul(df.w, axis=0)
    return {lvl: df.groupby(lvl)[cols].sum(min_count=1) for lvl in ("district", "block")}


def shares(df, geo, cols):
    """Share (%) of villages where each column is positive, ignoring missing answers."""
    df = df.merge(geo, on="shrid2", how="inner")
    out = {}
    for lvl in ("district", "block"):
        r = {}
        for c in cols:
            ok = df[c].notna()
            num = ((df[c] > 0) * df.w)[ok].groupby(df[lvl][ok]).sum()
            den = df.w[ok].groupby(df[lvl][ok]).sum()
            r[c] = 100 * num / den
        out[lvl] = pd.DataFrame(r)
    return out


# ---------------------------------------------------------------- sources

def pca(cache, geo):
    out = {}
    urb = urban_shrids(cache)
    for y, mod in ((1991, "pca91"), (2001, "pca01"), (2011, "pca11")):
        p = f"pc{str(y)[2:]}_pca_"
        member = f"pc{str(y)[2:]}_pca_clean_shrid.csv"
        names = ["tot_p", "tot_m", "tot_f", "p_06", "m_06", "f_06", "p_sc", "p_st", "p_lit", "f_lit",
                 "mainwork_p", "margwork_p", "mainwork_f", "margwork_f", "main_cl_p", "main_al_p"]
        df = read(cache, f"shrug-{mod}-csv", member, ["shrid2"] + [p + n for n in names])
        df = df.rename(columns={p + n: n for n in names})
        df["work_p"] = df.mainwork_p + df.margwork_p.fillna(0)
        df["work_f"] = df.mainwork_f + df.margwork_f.fillna(0)
        df["urb_p"] = df.tot_p.where(df.shrid2.isin(urb), 0)
        cols = names + ["work_p", "work_f", "urb_p"]
        for lvl, t in sums(df, geo, cols).items():
            r = {
                "pop": t.tot_p,
                "lit": 100 * t.p_lit / (t.tot_p - t.p_06),
                "flit": 100 * t.f_lit / (t.tot_f - t.f_06),
                "wpr": 100 * t.work_p / t.tot_p,
                "fwpr": 100 * t.work_f / t.tot_f,
                "farmw": 100 * (t.main_cl_p + t.main_al_p) / t.mainwork_p,
                "agl": 100 * t.main_al_p / t.mainwork_p,
                "sexr": 1000 * t.tot_f / t.tot_m,
                "csr": 1000 * t.f_06 / t.m_06,
                "sc": 100 * t.p_sc / t.tot_p,
                "st": 100 * t.p_st / t.tot_p,
            }
            if y == 2011:
                r["urban"] = 100 * t.urb_p / t.tot_p
            out.setdefault(lvl, []).append((y, r))
    return out


def population(pca_out, lvl):
    """Census population by place for 1991, 2001, 2011 (None where missing)."""
    return {y: r["pop"] for y, r in pca_out[lvl]}


def pop_at(pops, year):
    """Census population at `year`: linear up to 2011, geometric growth after 2011."""
    a, b = (1991, 2001) if year <= 2001 else (2001, 2011)
    pa, pb = pops[a], pops[b]
    t = (year - a) / (b - a)
    if t <= 1:
        return pa + t * (pb - pa)  # no 1991 census in Jammu and Kashmir: 1990 stays missing there
    return pa * (pb / pa) ** t


def ec(cache, geo, pca_out):
    out = {}
    for y, mod in ((1990, "ec90"), (1998, "ec98"), (2005, "ec05"), (2013, "ec13")):
        p = f"{mod}_"
        names = ["emp_all", "emp_f", "emp_hired", "emp_manuf", "emp_services", "count_all"]
        extra = ["emp_gov", "count_own_f"] if y >= 2005 else []
        df = read(cache, f"shrug-{mod}-csv", f"{mod}_shrid.csv", ["shrid2"] + [p + n for n in names + extra])
        df = df.rename(columns={p + n: n for n in names + extra})
        for lvl, t in sums(df, geo, names + extra).items():
            pop = pop_at(population(pca_out, lvl), y).reindex(t.index)
            r = {
                "femjobs": 100 * t.emp_f / t.emp_all,
                "hired": 100 * t.emp_hired / t.emp_all,
                "mfgshare": 100 * t.emp_manuf / t.emp_all,
                "nfjobs": 1000 * t.emp_all / pop,
                "mfgjobs": 1000 * t.emp_manuf / pop,
                "firms": 1000 * t.count_all / pop,
                "svcjobs": 1000 * t.emp_services / pop,
            }
            if extra:
                r["govjobs"] = 100 * t.emp_gov / t.emp_all
                r["femown"] = 100 * t.count_own_f / t.count_all
            out.setdefault(lvl, []).append((y, r))
    return out


def vd(cache, geo):
    v = "pc11_vd_"
    names = ["t_p", "area", "land_fores", "land_un_irr", "land_src_irr", "p_sch_gov", "p_sch_priv",
             "s_sch_gov", "s_sch_priv", "s_s_sch_gov", "s_s_sch_priv"]
    df = read(cache, "shrug-vd11-csv", "pc11_vd_clean_shrid.csv", ["shrid2"] + [v + n for n in names])
    df = df.rename(columns={v + n: n for n in names})
    out = {}
    for lvl, t in sums(df, geo, names).items():
        r = {
            "psch": 1e4 * (t.p_sch_gov + t.p_sch_priv) / t.t_p,
            "ssch": 1e4 * (t.s_sch_gov + t.s_sch_priv + t.s_s_sch_gov + t.s_s_sch_priv) / t.t_p,
            "forest": 100 * t.land_fores / t.area,
            "irr11": 100 * t.land_src_irr / (t.land_src_irr + t.land_un_irr),
        }
        out[lvl] = [(2011, r)]
    return out


MA_SHARES = {
    "v_hs": "availability_of_high_school",
    "v_vet": "is_veterinary_hospital_available",
    "v_soil": "is_soil_testing_centre_available",
    "v_road": "is_village_connected_to_all_weat",
    "v_power": "availability_of_elect_supply_to_",
    "v_piped": "piped_water_fully_covered",
    "v_bank": "is_bank_available",
    "v_bband": "is_broadband_available",
    "v_transport": "public_transport",
    # added in this rebuild
    "v_mandi": "mandi",
    "v_haat": "weekly_haat",
    "v_store": "availability_of_food_storage_war",
    "v_hire": "availability_of_custom_hiring_ce",
    "v_milk": "availability_of_milk_routes",
    "v_fert": "is_fertilizer_shop_available",
    "v_phc": "phc",
    "v_subc": "sub_centre",
    "v_aw": "is_aanganwadi_centre_available",
    "v_atm": "is_atm_available",
}
MA_SUMS = ["total_population", "total_hhd", "total_hhd_engaged_in_non_farm_ac", "total_hhd_with_kuccha_wall_kucch",
           "no_of_children_not_attending_sch", "net_sown_area_in_hac", "area_irrigated_in_hac",
           "total_no_of_farmers", "no_of_farmers_using_drip_sprinkl", "total_no_farmers_adopted_organic",
           "total_hhd_mobilized_into_shg", "total_shg", "total_shg_accessed_bank_loans"]


def ma(cache, geo):
    df = read(cache, "shrug-antyodaya-csv", "antyodaya_shrid.csv", ["shrid2"] + list(MA_SHARES.values()) + MA_SUMS)
    sh = shares(df, geo, list(MA_SHARES.values()))
    sm = sums(df, geo, MA_SUMS)
    out = {}
    for lvl in ("district", "block"):
        t, s = sm[lvl], sh[lvl]
        r = {k: s[c] for k, c in MA_SHARES.items()}
        r.update({
            "irrig": 100 * t.area_irrigated_in_hac / t.net_sown_area_in_hac,
            "kutcha": 100 * t.total_hhd_with_kuccha_wall_kucch / t.total_hhd,
            "nonfarmhh": 100 * t.total_hhd_engaged_in_non_farm_ac / t.total_hhd,
            "oos": 1000 * t.no_of_children_not_attending_sch / t.total_population,
            "drip": 100 * t.no_of_farmers_using_drip_sprinkl / t.total_no_of_farmers,
            "organic": 100 * t.total_no_farmers_adopted_organic / t.total_no_of_farmers,
            "shghh": 100 * t.total_hhd_mobilized_into_shg / t.total_hhd,
            "shgloan": 100 * t.total_shg_accessed_bank_loans / t.total_shg,
        })
        out[lvl] = [(2020, r)]
    return out


def unit_files(cache, module, dist_member, block_member):
    """Read SHRUG's own district and sub-district tables, indexed by site place id."""
    out = {}
    for lvl, member in (("district", dist_member), ("block", block_member)):
        df = read(cache, module, member)
        pid = df.pc11_state_id.pipe(code, 2) + "-" + df.pc11_district_id.pipe(code, 3)
        if lvl == "block":
            pid = pid + "-" + df.pc11_subdistrict_id.pipe(code, 5)
        out[lvl] = df.assign(place=pid)
    return out


def secc(cache, geo):
    """SHRUG's own district and sub-district estimates (rural areas)."""
    out = {}
    for lvl, df in unit_files(cache, "shrug-secc-cons-rural-csv", "secc_cons_rural_pc11dist.csv",
                              "secc_cons_rural_pc11subdist.csv").items():
        t = df.set_index("place")
        out[lvl] = [(2012, {"cons": t.secc_cons_pc_rural, "pov": 100 * t.secc_pov_rate_rural})]
    return out


def pm25(cache, geo):
    """Mean surface PM2.5 by year, from SHRUG's district and sub-district tables."""
    out = {}
    for lvl, df in unit_files(cache, "shrug-pm25-csv", "pm25_pc11dist.csv", "pm25_pc11subdist.csv").items():
        for y, g in df.groupby("year"):
            out.setdefault(lvl, []).append((int(y), {"pm25": g.set_index("place").pm25_mean}))
    return out


# ---------------------------------------------------------------- output

ROUND = {"pop": 0, "sexr": 0, "csr": 0, "cons": 0}


def write(source_id, result):
    known = {"district": set(pd.read_csv(ROOT / "places/districts.csv", dtype=str).district_id),
             "block": set(pd.read_csv(ROOT / "places/blocks.csv", dtype=str).block_id)}
    files = {}
    for lvl, years in result.items():
        for y, r in years:
            for ind, series in r.items():
                for place, v in series.items():
                    if place not in known[lvl] or pd.isna(v) or v in (float("inf"), float("-inf")):
                        continue
                    nd = ROUND.get(ind, 2)
                    v = round(float(v), nd)
                    txt = str(int(v)) if float(v).is_integer() else repr(v)
                    part = "district" if lvl == "district" else "block_" + place[:2]
                    files.setdefault(part, []).append([place, ind, y, txt, source_id])
    d = ROOT / "tidy" / source_id
    d.mkdir(parents=True, exist_ok=True)
    for old in d.glob("*.csv"):
        old.unlink()
    n = 0
    for part, rows in sorted(files.items()):
        rows.sort(key=lambda r: (r[1], r[0], r[2]))
        with open(d / f"{part}.csv", "w", newline="", encoding="utf-8") as f:
            w = csv.writer(f, lineterminator="\n")
            w.writerow(["place_id", "indicator_id", "year", "value", "source_id"])
            w.writerows(rows)
        n += len(rows)
    print(f"{source_id}: {n:,} rows in {len(files)} files")


def build(cache):
    check(cache)
    geo = geography(cache)
    p = pca(cache, geo)
    write("pca", p)
    write("ec", ec(cache, geo, p))
    write("vd", vd(cache, geo))
    write("ma", ma(cache, geo))
    write("secc", secc(cache, geo))
    write("pm25", pm25(cache, geo))


if __name__ == "__main__":
    cmd, cache = sys.argv[1], Path(sys.argv[2])
    {"download": download, "build": build}[cmd](cache)
