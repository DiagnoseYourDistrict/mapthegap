"""Download every gram panchayat's PAI scores from pai.gov.in.

Usage:
    pip install requests beautifulsoup4 lxml
    python pipeline/sources/pai_download.py [OUTDIR]     # default: pipeline/raw/pai

Uses the portal's public page "Overall and theme-wise PAI score of gram panchayats" (TW-GP.aspx):
s=1 is PAI 1.0 (2022-23), s=2 is PAI 2.0 (2023-24). It asks for one district at a time (district list
from the portal's own LGD district handler) and follows the "Next 100" pages, 8 districts in parallel.
Writes pai_gp_<year>.csv.gz and failed.json (districts that failed after 5 tries). Takes about an hour.
"""
import base64, csv, re, sys, time, json
from concurrent.futures import ThreadPoolExecutor
import requests
from bs4 import BeautifulSoup
from urllib.parse import unquote

BASE = "https://pai.gov.in"
P = "ctl00$ctl00$CPHRootMidContent$CPHMidContent$StateDistrictBlockGP$"
OUT = sys.argv[1] if len(sys.argv) > 1 else str(__import__("pathlib").Path(__file__).resolve().parents[1] / "raw" / "pai")
STATES = [35,28,12,18,10,22,30,24,6,2,1,20,29,32,37,31,23,27,14,17,15,13,21,34,3,8,11,33,36,38,16,5,9,19]

def form_fields(soup):
    f = {}
    for i in soup.select("form input"):
        n = i.get("name")
        if not n or i.get("type") in ("submit", "button", "image", "checkbox"):
            continue
        f[n] = i.get("value", "")
    for s in soup.select("form select"):
        o = s.find("option", selected=True) or s.find("option")
        f[s["name"]] = o["value"] if o else ""
    return f

def dec(s):
    try: return base64.b64decode(unquote(s)).decode()
    except Exception: return ""

def parse(soup, sid, year):
    g = soup.find(id="GVdataT")
    out = []
    if not g: return out
    for tr in g.find_all("tr")[1:]:
        td = tr.find_all("td")
        if len(td) < 11: continue
        a = td[0].find("a")
        m = re.search(r"d_id=([^&]+)&(?:amp;)?b_id=([^&]+)&.*gp_id=([^'&]+)", a.get("onclick", "")) if a else None
        name = re.sub(r"-\[\d+\]$", "", a.get_text(strip=True)) if a else ""
        b = td[0].find_all("b")
        vals = []
        for c in td[1:11]:
            t = c.get_text("\n", strip=True).split("\n")
            vals.append(t[0] if t else "")
        out.append([year, sid, dec(m.group(1)) if m else "", dec(m.group(2)) if m else "", dec(m.group(3)) if m else "",
                    name, b[1].get_text(strip=True) if len(b) > 1 else "", b[0].get_text(strip=True) if b else ""] + vals)
    return out

def district(args):
    s, sid, did = args
    url = f"{BASE}/PS/Public/TW-GP.aspx?s={s}"
    year = {"1": "2022-23", "2": "2023-24"}[s]
    for attempt in range(5):
        try:
            sess = requests.Session()
            soup = BeautifulSoup(sess.get(url, timeout=60).text, "lxml")
            f = form_fields(soup)
            f.update({P+"ddl_Survey": s, P+"hdn_FYID": s, P+"ddl_State": str(sid), P+"hdn_StateID": str(sid),
                      P+"ddl_District": str(did), P+"hdn_DistrictID": str(did), P+"ddl_Block": "0", P+"hdn_BlockID": "0",
                      P+"btnSubmit": "Search"})
            rows = []
            while True:
                soup = BeautifulSoup(sess.post(url, data=f, timeout=120).text, "lxml")
                got = parse(soup, sid, year)
                rows += got
                nx = soup.find(id="btnNext")
                if not got or not nx or nx.has_attr("disabled"): break
                f = form_fields(soup); f[nx["name"]] = nx["value"]
            return rows
        except Exception as e:
            time.sleep(5 * (attempt + 1)); err = e
    print("FAILED", s, sid, did, err, flush=True)
    return None

def main():
    jobs = []
    for s in ("2", "1"):
        for sid in STATES:
            r = requests.get(f"{BASE}/Handlers/Y_Lgd_Districts.ashx?SID={sid}&YID={s}", timeout=60).json()
            jobs += [(s, sid, d[0]) for d in r["rows"]]
    print(len(jobs), "district jobs", flush=True)
    files = {s: __import__("gzip").open(f"{OUT}/pai_gp_{ {'1':'2022-23','2':'2023-24'}[s] }.csv.gz", "wt", newline="", encoding="utf-8") for s in ("1", "2")}
    writers = {s: csv.writer(f) for s, f in files.items()}
    hdr = ["year","state_lgd","district_lgd","block_lgd","gp_lgd","gp_name","district_name","block_name","pai",
           "t1_poverty_livelihoods","t2_health","t3_child_friendly","t4_water","t5_clean_green","t6_infrastructure",
           "t7_socially_just","t8_good_governance","t9_women_friendly"]
    for w in writers.values(): w.writerow(hdr)
    failed = []
    done = 0
    with ThreadPoolExecutor(8) as ex:
        for job, rows in zip(jobs, ex.map(district, jobs)):
            done += 1
            if rows is None: failed.append(job); continue
            writers[job[0]].writerows(rows)
            if done % 50 == 0: print(done, "of", len(jobs), flush=True)
    for f in files.values(): f.close()
    json.dump(failed, open(f"{OUT}/failed.json", "w"))
    print("done; failed:", failed)

if __name__ == "__main__":
    main()
