# Crosswalk: today's districts and sub-districts to Census 2011 units

MapTheGap's data is published on Census 2011 boundaries (640 districts, about 5,969 sub-districts).
India now has about 790 districts. This crosswalk lets people search by today's names and see the
2011 unit that holds the data.

## Source

Local Government Directory (LGD), Ministry of Panchayati Raj:
"All Districts of India" and "All Sub-Districts of India" (Xls reports), kept in `pipeline/raw/lgd/`.
Each LGD unit carries its Census 2011 code, or 0 if it was created after 2011.

## Method

1. **Sub-districts.** An LGD sub-district with a Census 2011 code links to that 2011 sub-district
   (share 1.0). A sub-district created after 2011 (code 0) links to the 2011 district that holds
   most of its LGD district, with no share.
2. **Districts.** For each LGD district, add up the 2011 population (Census 2011 Primary Census
   Abstract) of its sub-districts that have a Census 2011 code, by the 2011 district they were in.
   Each 2011 district gets a row with `pop_share`: the share of today's district's 2011 population
   that lived in it. The search and the profile page use the largest share.
3. New sub-districts are not counted in the shares; the `note` says how many were left out.
4. Districts where no sub-district has a Census 2011 code are listed when the script runs and
   are not linked (8 in the 2026-12-15 files: Old Delhi; Changthang, Drass and Sham in Ladakh;
   Gomati, Khowai, Sepahijala and Unakoti in Tripura). They need the village-level LGD file.

## Not yet covered

- **Development blocks and gram panchayats.** These need the LGD village-to-block and
  village-to-panchayat mappings, or the LGD codes in the Panchayat Advancement Index files.
  They come with Action 6 (PAI data), which is the only source used at panchayat level.
- **Village-level population weights.** Shares use whole 2011 sub-districts. Where a 2011
  sub-district was split, the village-level LGD file would give exact shares.

## Rebuild

```
pip install openpyxl
python pipeline/crosswalk/build_crosswalk.py
python pipeline/build_site.py
```
