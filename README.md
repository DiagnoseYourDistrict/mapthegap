# District Insights: Decisions with data

District Insights (districtinsights.org) is a free, open district diagnostic tool for India. It helps government officials, NGOs and corporate CSR teams see where a district stands, what is holding it back, and where an intervention is most likely to make a difference, before they commit money or effort.

## Pages

Every view has its own link, so any chart can be shared.

| Page | Address | What it does |
|---|---|---|
| Home | `/` | Search a district or block, "Start here" cards for district officers, state officials, NGOs and CSR teams, India map, featured stories |
| Place profile | `/district/20-364/`, `/block/20-346-02495/` | Five chapters: who lives here, how people live, what changed since 1991, what is holding it back, what could work |
| Panchayats | `/panchayats/?d=378` | Panchayat Advancement Index for every gram panchayat: nine themes, score distribution, blocks, full GP table |
| Explore | `/explore/?ind=h73&year=2020&state=20` | Map, scatter (`view=scatter&x=flit&y=h73`) or ranking table (`view=table`). The ranking shows change over time and can rank districts against all India or only their own state (`peers=state`), ordered by best, greatest need, greatest need where progress lags, most or least improved (`sort=` best, worst, lag, improved or least) |
| Compare | `/compare/?places=10-230,20-364&sector=Health` | Up to six places, with suggested peers |
| Trends | `/trends/?places=20-364&ind=flit,nfjobs` | Up to four indicators over 30 years |
| Diagnose a gap | `/frameworks/?place=09-180&fw=gap&v=Education&gy=flit&gx=cons` | Pick an outcome, then test every possible driver: one large scatter of all districts (or a state's districts or blocks) with the place highlighted, a fitted line and how far the place sits above or below it, plus a grid of small scatters that sorts drivers into likely constraint, worth checking, not the gap here and weak link. Levels or change between survey rounds; click dots to label them. Rules and the list of data still to add (NAS, ASER, UDISE+) are in `src/frameworks/gap.json` |
| Frameworks | `/frameworks/?place=20-364&fw=binding` | Eight frameworks computed from rule files: binding constraints (4 sector trees), SDG targets and Aspirational Districts, NITI MPI, Panchayat Advancement Index, theory of change, life cycle, structural change, peer gaps; 10 similar places for every district and block |
| Solutions | `/solutions/?place=20-364` | 28 evidence-backed interventions, each with its government scheme, published Indian evaluations, an evidence rating and CSR Schedule VII tags, matched to a place's red flags |
| Report | `/report/?place=22-409&sectors=Education,Health` | District Diagnostic Report: pick a district, block or gram panchayat, sectors and indicators, then download a PDF (asks for sign-up once) |
| Data and methods | `/data/` | Every source, year, level and licence; CSV downloads |

Every chart and table has a "cite this" line, a CSV download and a copy-link button. Downloading, copying a link or citation, or using the site for 5 minutes asks the visitor to sign up once (stored in the browser; submissions go to the project's Google Form).

## Where the data comes from

Population Census (1991, 2001, 2011), Economic Census (1990 to 2013), NFHS-5 district fact sheets for 636 districts with NFHS-4 where shown (MoHFW / IIPS), the Panchayat Advancement Index 2022-23 and 2023-24 for every gram panchayat (Ministry of Panchayati Raj), Socio-Economic and Caste Census 2012, Mission Antyodaya 2020, the Census 2011 Village Directory and DMSP/VIIRS night lights. Long-run series are harmonised to 2011 boundaries using [SHRUG 2.2](https://www.devdatalab.org/shrug_download/) from the Development Data Lab. Today's district and sub-district names come from the [Local Government Directory](https://lgdirectory.gov.in). The panchayat level will use only the Panchayat Advancement Index.

See [`pipeline/sources.csv`](pipeline/sources.csv) for URLs, licences, download dates and checksums, and [`pipeline/README.md`](pipeline/README.md) for how the data is built.

District Insights shows where to look, not why.

## Working on the site

Requires Node 22.23 or later and Python 3.11 or later.

```
npm ci
python3 pipeline/build_site.py   # tidy files -> public/data
npm run dev                      # http://localhost:4321
npm run build                    # static site in dist/
```

The site is built with [Astro](https://astro.build) in static mode, with D3 for maps and charts. Framework rules are JSON files in `src/frameworks/` (the rulebook `docs/FRAMEWORKS.md` is generated from them by `python3 pipeline/frameworks_doc.py`). Code is in `src/`: `pages/` (one file per page), `components/PlaceProfile.astro`, `lib/` (data, charts, search, sharing, frameworks), `layouts/Base.astro` (header, footer, sign-up panel, analytics).

## Publishing

`.github/workflows/site.yml` checks the data and builds the site on every pull request, and on every push to `main` it rebuilds and publishes to GitHub Pages. In the repository's **Settings → Pages**, set **Source** to **GitHub Actions** (once).

## Licence

© 2026 District Insights. All rights reserved for the site design, code, name and logo. Data files (`public/data/*.json` and `pipeline/` data): CC BY-NC-SA 4.0, following SHRUG. See LICENSE.

## Disclaimer

Data compiled from publicly available sources. Provided as is, without warranty. District Insights and its owners are not responsible for its accuracy or for decisions based on it. Verify figures with the original source before use.
