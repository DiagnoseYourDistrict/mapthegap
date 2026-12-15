"""Download the NFHS-5 district fact sheets and extract every indicator into one table.

Usage:
    python pipeline/sources/nfhs_extract.py WORKDIR

Reads raw/nfhs/nfhs5_district_files.csv (one row per fact sheet: URL and SHA-256), downloads each PDF
into WORKDIR (skipping files already there with the right checksum), converts it with `pdftotext -layout`
(poppler-utils) and writes raw/nfhs/nfhs5_district_factsheet_values.csv.gz with one row per district and
indicator: file, district, state, survey_years, ind_no, label, nfhs5, nfhs4.

The fact sheets are published by the Ministry of Health and Family Welfare and IIPS. They are fetched from
the DHS Program's mirror (dhsprogram.com, publication OF43) because rchiips.org's certificate does not match
its name; the files are the same publication.
"""
import csv
import gzip
import hashlib
import re
import subprocess
import sys
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
FILES = ROOT / "raw" / "nfhs" / "nfhs5_district_files.csv"
OUT = ROOT / "raw" / "nfhs" / "nfhs5_district_factsheet_values.csv.gz"

VAL = r"(\(?[\d,]+\.?\d*\)?|\*|na|NA)"
ROW = re.compile(r"^\s*(\d{1,3})\.\s+(.*?)\s{2,}" + VAL + r"(?:\s{2,}" + VAL + r")?\s*$")
START = re.compile(r"^\s*(\d{1,3})\.\s+(\S.*)$")
CONT = re.compile(r"^\s{2,}(.*?)\s{2,}" + VAL + r"(?:\s{2,}" + VAL + r")?\s*$")


def sha(p):
    return hashlib.sha256(p.read_bytes()).hexdigest()


def parse(txt):
    """Yield (ind_no, label, nfhs5, nfhs4) from the key-indicator tables of one fact sheet."""
    seen, pending, in_tbl = set(), None, False
    for line in txt.splitlines():
        if "Key Indicators" in line:
            in_tbl = True
            continue
        if not in_tbl:
            continue
        if line.startswith("Note:"):
            in_tbl, pending = False, None
            continue
        m = ROW.match(line)
        if m:
            n = int(m.group(1))
            if n not in seen:
                seen.add(n)
                yield n, m.group(2).strip(), m.group(3), m.group(4) or ""
            pending = None
            continue
        m = START.match(line)
        if m and int(m.group(1)) not in seen:
            pending = (int(m.group(1)), m.group(2).strip())
            continue
        if pending:
            m = CONT.match(line)
            if m:
                n, lab = pending
                seen.add(n)
                yield n, (lab + " " + m.group(1)).strip(), m.group(2), m.group(3) or ""
                pending = None


def main(work):
    work = Path(work)
    work.mkdir(parents=True, exist_ok=True)
    rows = []
    for f in csv.DictReader(open(FILES, encoding="utf-8")):
        pdf = work / (f["file"] + ".pdf")
        if not pdf.exists() or sha(pdf) != f["sha256"]:
            urllib.request.urlretrieve(f["url"], pdf)
            if sha(pdf) != f["sha256"]:
                print(f"WARNING: {f['file']} has changed since it was listed (checksum differs)", file=sys.stderr)
        txt = subprocess.run(["pdftotext", "-layout", str(pdf), "-"], capture_output=True, text=True, check=True).stdout
        m = re.search(r"^\s*(.+?), (.+?) - Key Indicators", txt, re.M)
        dist, st = (m.group(1).strip(), m.group(2).strip()) if m else ("", "")
        y = re.search(r"Indicators\s+\((20\d\d-\d\d)\)", txt)
        for n, lab, v5, v4 in parse(txt):
            rows.append([f["file"], dist, st, y.group(1) if y else "", n, lab, v5, v4])
    with gzip.open(OUT, "wt", newline="", encoding="utf-8") as g:
        w = csv.writer(g, lineterminator="\n")
        w.writerow(["file", "district", "state", "survey_years", "ind_no", "label", "nfhs5", "nfhs4"])
        w.writerows(rows)
    print(f"Wrote {len(rows):,} values from {len({r[0] for r in rows})} fact sheets to {OUT.relative_to(ROOT.parent)}")


if __name__ == "__main__":
    main(sys.argv[1])
