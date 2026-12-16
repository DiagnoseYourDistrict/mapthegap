# Data pipeline

Everything the site shows is built from the files in this folder. Each step can be checked by
anyone with Python 3.11 or later.

```
pipeline/
  sources.csv          one row per source: publisher, URL, licence, years, download date, checksum
  indicators.csv       the indicator catalogue (id, label, theme, unit, direction, level, source)
  places/              Census 2011 states, districts and blocks (sub-districts)
  tidy/<source_id>/    observations, one file per source and level:
                       place_id, indicator_id, year, value, source_id
  tidy/MANIFEST.csv    row count and SHA-256 of every tidy file (written by build_site.py)
  crosswalk/           today's LGD districts and sub-districts linked to 2011 units
  raw/                 original downloads (small ones committed, large ones ignored)
  sources/             one script per source that writes tidy files
  build_site.py        checks the tidy files and writes public/data/*.json for the site
```

## Rules

- Panchayat level: Panchayat Advancement Index (Ministry of Panchayati Raj) only.
- Every other indicator: data published by the central or a state government.
- Every row of a tidy file names its `source_id`, which must exist in `sources.csv`.
- `build_site.py` stops with an error, and writes nothing, if a tidy file has an unknown place,
  an unknown indicator, a duplicate, a non-number or a source that does not match the catalogue.

## Common tasks

Rebuild the site data after changing a tidy file:

```
python pipeline/build_site.py
```

Check that the committed site data matches the pipeline (this runs on every pull request):

```
python pipeline/build_site.py --check
```

Add a new source:

1. Add a row to `sources.csv` (status `planned` until it is in the site).
2. Add its indicators to `indicators.csv`.
3. Write `sources/<source_id>.py` that reads the raw download and writes
   `tidy/<source_id>/district.csv` (and `block_<state>.csv` for block data).
   Copy `sources/_template.py` to start.
4. Run `python pipeline/build_site.py`, commit the tidy files and `public/data`, and open a pull request.

## Sources with their own scripts

- `sources/nfhs_extract.py` downloads the 695 NFHS-5 district fact sheets listed in `raw/nfhs/nfhs5_district_files.csv`
  (with checksums) and extracts every indicator (needs `pdftotext` from poppler-utils).
  `sources/nfhs.py` maps the sheets to Census 2011 districts and writes `tidy/nfhs/district.csv`.
- `sources/pai_download.py` downloads every gram panchayat's Panchayat Advancement Index scores from pai.gov.in
  into `raw/pai/`. `sources/pai.py` writes `tidy/pai/district.csv` (averages per 2011 district) and the
  panchayat files `public/data/pai/` used by the Panchayats page. Run it before `build_site.py`.
- `sources/shrug.py download CACHE` fetches the SHRUG 2.2 files (about 2 GB, listed with checksums in
  `raw/shrug/files.csv`); `sources/shrug.py build CACHE` rebuilds the Population Census (1991, 2001, 2011),
  Economic Census (1990 to 2013), Village Directory 2011, Mission Antyodaya 2020, SECC 2012 and PM2.5
  indicators for every 2011 district and sub-district. Towns that span several sub-districts are split so
  that 2011 totals match SHRUG's own published totals.

- `sources/niti_mpi_extract.py` reads NITI Aayog's district MPI tables (headcount, intensity, MPI for 2015-16 and
  2019-21, 707 districts) from the text of the 2023 Progress Review, checking every row (H x A = MPI), the row order
  (against NFHS-5 deprivation) and the count of comparable districts (575). `sources/niti_mpi.py` links them to 2011
  districts and writes `tidy/niti_mpi/district.csv`.

## History

The first versions of the site were built by hand. `sources/legacy_import.py` converted the release
of 2026-11-28 into tidy files. In December 2026 the NFHS indicators were rebuilt from the official fact
sheets (`sources/nfhs.py`) and the SHRUG-based indicators from the original SHRUG files (`sources/shrug.py`).
The SHRUG rebuild matches the old values for about 95% of blocks; the main change is for districts with
large cities (Hyderabad, Delhi, Mumbai, Bengaluru and others), where the hand-built version counted a
city that spans several districts in full in each of them. The night-time light series still come from
the hand-built release.
