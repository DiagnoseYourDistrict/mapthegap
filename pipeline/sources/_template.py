"""Template for a new source script. Copy to <source_id>.py and fill in.

Usage:
    python pipeline/sources/<source_id>.py path/to/raw/file

It must write pipeline/tidy/<source_id>/district.csv (and block_<state>.csv for block data)
with the columns place_id, indicator_id, year, value, source_id. place_id is the Census 2011 id
used by the site: "SS-DDD" for a district, "SS-DDD-BBBBB" for a sub-district (block).
"""
import csv
import sys
from pathlib import Path

SOURCE_ID = "changeme"
ROOT = Path(__file__).resolve().parents[1]


def read_raw(path):
    """Yield (place_id, indicator_id, year, value) from the raw file."""
    raise NotImplementedError


def main(raw):
    rows = sorted(read_raw(Path(raw)), key=lambda r: (r[1], r[0], r[2]))
    out = ROOT / "tidy" / SOURCE_ID / "district.csv"
    out.parent.mkdir(parents=True, exist_ok=True)
    with open(out, "w", newline="", encoding="utf-8") as f:
        w = csv.writer(f, lineterminator="\n")
        w.writerow(["place_id", "indicator_id", "year", "value", "source_id"])
        for p, i, y, v in rows:
            w.writerow([p, i, y, v, SOURCE_ID])
    print(f"Wrote {len(rows):,} rows to {out.relative_to(ROOT.parent)}")


if __name__ == "__main__":
    main(sys.argv[1])
