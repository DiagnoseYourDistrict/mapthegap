# Raw downloads

Original files as downloaded from the publisher. Small files are committed so that anyone can
check them against the checksum in `../sources.csv`. Large downloads (for example SHRUG modules)
are not committed; the script that reads them says where to download them.

- `lgd/` Local Government Directory reports, downloaded from
  https://lgdirectory.gov.in/downloadDirectory.do (Xls report). The file name carries the download date.
- `niti_mpi/` NITI Aayog, National Multidimensional Poverty Index: A Progress Review 2023. `niti_mpi_2023_text.txt.gz` is the
  text layer of the official PDF (https://www.niti.gov.in/sites/default/files/2023-08/India-National-Multidimentional-Poverty-Index-2023.pdf);
  `district_mpi_2023.csv` is the 707 district rows read from it by `sources/niti_mpi_extract.py`, and `link_2011.csv` shows
  which report district each 2011 district takes (written by `sources/niti_mpi.py`).
