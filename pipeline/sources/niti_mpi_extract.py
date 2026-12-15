"""NITI Aayog National MPI: A Progress Review 2023 -> raw/niti_mpi/district_mpi_2023.csv

Usage:
    python pipeline/sources/niti_mpi_extract.py

Reads raw/niti_mpi/niti_mpi_2023_text.txt.gz, the text layer of the official report
(https://www.niti.gov.in/sites/default/files/2023-08/India-National-Multidimentional-Poverty-Index-2023.pdf),
and writes one row per district (707) with the headcount ratio (H, %), intensity (A, %) and MPI (H x A)
for NFHS-4 (2015-16) and NFHS-5 (2019-21), as printed in each state's "Overview of Districts" table.

How the tables are read, and how each step is checked:
- Large states print the table column by column: MPI, intensity, headcount for 2015-16, then the same for
  2019-21. Every row is checked: H x A must equal the printed MPI to within rounding (0.0011).
- Rows come out of the PDF in reverse alphabetical order of district. This is checked per state: the
  headcount must rise with an independent NFHS-5 deprivation proxy (no clean cooking fuel, no improved
  sanitation, women with under 10 years of schooling, child stunting). Every state passes with a rank
  correlation of 0.53 or more in reverse order, and fails in forward order.
- Small states and union territories print one line per district, read as is.
- A district's 2015-16 figures are marked comparable only if NITI shows its change over time (the
  district's name, or its change in headcount, appears in the state's "Changes over time" chart). This
  gives 575 districts, the number the report gives as comparable.
"""
import collections
import csv
import difflib
import gzip
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
TXT = ROOT / "raw/niti_mpi/niti_mpi_2023_text.txt.gz"
OUT = ROOT / "raw/niti_mpi/district_mpi_2023.csv"
L = gzip.open(TXT, "rt", encoding="utf-8").read().split("\n")

CODE = {'Andhra Pradesh': 'AP', 'Arunachal Pradesh': 'AR', 'Assam': 'AS', 'Bihar': 'BR', 'Chhattisgarh': 'CT', 'Goa': 'GA',
        'Gujarat': 'GJ', 'Haryana': 'HR', 'Himachal Pradesh': 'HP', 'Jharkhand': 'JH', 'Karnataka': 'KA', 'Kerala': 'KL',
        'Madhya Pradesh': 'MP', 'Maharashtra': 'MH', 'Manipur': 'MN', 'Meghalaya': 'ML', 'Mizoram': 'MZ', 'Nagaland': 'NL',
        'Odisha': 'OR', 'Punjab': 'PB', 'Rajasthan': 'RJ', 'Sikkim': 'SK', 'Tamil Nadu': 'TN', 'Telangana': 'TG', 'Tripura': 'TR',
        'Uttar Pradesh': 'UP', 'Uttarakhand': 'UT', 'West Bengal': 'WB', 'Andaman & Nicobar Islands': 'AN', 'Chandigarh': 'CH',
        'Dadra & Nagar Haveli & Daman & Diu': 'DD', 'Delhi': 'DL', 'Jammu & Kashmir': 'JK', 'Ladakh': 'LH', 'Lakshadweep': 'LD',
        'Puducherry': 'PY'}
BAD = re.compile(r'MPI|NFHS|District|Headcount|Intensity|Health|Nutrition|Mortality|Schooling|Attendance|Fuel|Sanitation|Water|'
                 r'Electricity|Housing|Assets|Account|Overview|snapshot|Percentage|population|Changes|colour|legend|Comparative|'
                 r'Score|^\W*$|Standard of|–|of Living')

# --- corrections for names that the PDF text layer drops or splits ---------------------------------------
EXTRA = {'Himachal Pradesh': ['Bilaspur'], 'Maharashtra': ['Ahmednagar'], 'West Bengal': ['North 24 Parganas', 'South 24 Parganas']}
DROP21 = {'Telangana': ['Warangal'], 'West Bengal': ['Barddhaman'], 'Madhya Pradesh': ['Narmadapuram']}  # 2015-16 only, or a chart label
FIX = {
    'Punjab': ['Amritsar', 'Barnala', 'Bathinda', 'Faridkot', 'Fatehgarh Sahib', 'Fazilka', 'Ferozepur', 'Gurdaspur', 'Hoshiarpur',
               'Jalandhar', 'Kapurthala', 'Ludhiana', 'Mansa', 'Moga', 'Muktsar (Sri Muktsar Sahib)', 'Pathankot', 'Patiala',
               'Rupnagar', 'Sahibzada Ajit Singh Nagar (S.A.S Nagar)', 'Sangrur', 'Shahid Bhagat Singh Nagar', 'Tarn Taran'],
    'Bihar': ['Araria', 'Arwal', 'Aurangabad', 'Banka', 'Begusarai', 'Bhagalpur', 'Bhojpur', 'Buxar', 'Darbhanga', 'Gaya', 'Gopalganj',
              'Jamui', 'Jehanabad', 'Kaimur (Bhabua)', 'Katihar', 'Khagaria', 'Kishanganj', 'Lakhisarai', 'Madhepura', 'Madhubani',
              'Munger', 'Muzaffarpur', 'Nalanda', 'Nawada', 'Pashchim Champaran', 'Patna', 'Purbi Champaran', 'Purnia', 'Rohtas',
              'Saharsa', 'Samastipur', 'Saran', 'Sheikhpura', 'Sheohar', 'Sitamarhi', 'Siwan', 'Supaul', 'Vaishali'],
}
# districts created after NFHS-4 (no 2015-16 row), where the 2015-16 column has fewer rows
NEW15 = {'Arunachal Pradesh': ['Kra Daadi', 'Longding', 'Namsai', 'Siang'],
         'Meghalaya': ['East Jaintia Hills', 'North Garo Hills', 'South West Garo Hills', 'South West Khasi Hills'],
         'Madhya Pradesh': ['Agar Malwa'], 'Uttar Pradesh': ['Amethi', 'Hapur', 'Sambhal', 'Shamli']}
ROWNAMES = {'Andaman & Nicobar Islands': ['Nicobars', 'North & Middle Andaman', 'South Andamans'],
            'Dadra & Nagar Haveli & Daman & Diu': ['Dadra & Nagar Haveli', 'Daman', 'Diu']}
COMPARABLE_EXTRA = {('Tripura', 'Dhalai')}  # its change (-4.34) is printed after the next heading
# Delhi's table, as printed (Shahdara and South East have no 2015-16 figures). No change chart: none comparable.
DELHI = [('Central', '3.84% 43.30% 0.017 3.88% 42.30% 0.016'), ('East', '4.06% 41.99% 0.017 2.79% 43.64% 0.012'),
         ('New Delhi', '4.16% 42.99% 0.018 4.83% 39.61% 0.019'), ('North', '2.41% 41.65% 0.010 6.26% 41.64% 0.026'),
         ('North East', '7.35% 42.70% 0.031 3.69% 41.39% 0.015'), ('North West', '6.84% 46.38% 0.032 2.05% 40.50% 0.008'),
         ('Shahdara', '1.52% 41.84% 0.006'), ('South', '4.69% 41.64% 0.020 1.29% 51.36% 0.007'), ('South East', '2.69% 39.10% 0.011'),
         ('South West', '2.17% 45.16% 0.010 3.45% 43.71% 0.015'), ('West', '2.29% 44.66% 0.010 4.68% 42.43% 0.020')]
# Kerala's columns, in the printed (reverse alphabetical) order; intensity is "–" where the headcount is 0
KERALA = dict(
    M15=[0.014, 0.001, 0.004, 0.004, 0.002, 0.004, 0.001, 0.000, 0.003, 0.005, 0.002, 0.006, 0.000, 0.003],
    A15=[40.94, 37.12, 37.40, 42.48, 37.04, 36.64, 37.31, None, 42.76, 52.30, 36.04, 37.53, 38.10, 37.34],
    H15=[3.48, 0.33, 1.08, 0.83, 0.62, 1.11, 0.26, 0.00, 0.72, 0.94, 0.44, 1.65, 0.10, 0.71],
    M21=[0.011, 0.000, 0.002, 0.001, 0.005, 0.003, 0.002, 0.001, 0.000, 0.006, 0.000, 0.004, 0.000, 0.000],
    A21=[39.33, 35.71, 37.51, 35.16, 36.76, 34.70, 35.66, 38.61, 40.48, 37.88, 35.71, 39.29, None, 34.52],
    H21=[2.82, 0.03, 0.52, 0.42, 1.34, 0.85, 0.68, 0.14, 0.04, 1.70, 0.03, 1.11, 0.00, 0.10])
KERALA_NAMES = ['Alappuzha', 'Ernakulam', 'Idukki', 'Kannur', 'Kasaragod', 'Kollam', 'Kottayam', 'Kozhikode', 'Malappuram',
                'Palakkad', 'Pathanamthitta', 'Thiruvananthapuram', 'Thrissur', 'Wayanad']
# NITI district -> NFHS-5 fact sheet, where the names differ
NFHS_FILE = {('Andhra Pradesh', 'SPSR Nellore'): 'AP_Sri_Potti_Sriramulu_Nellore', ('Chhattisgarh', 'Korea'): 'CT_Koriya',
             ('Punjab', 'Shahid Bhagat Singh Nagar'): 'PB_SBS_Nagar', ('Odisha', 'Sonepur'): 'OR_Subarnapur',
             ('Uttar Pradesh', 'Kasganj'): 'UP_Kanshiram_Nagar', ('Sikkim', 'Gangtok'): 'SK_East_District',
             ('Sikkim', 'Gyalshing'): 'SK_West_District', ('Sikkim', 'Mangan'): 'SK_North_District',
             ('Sikkim', 'Namchi'): 'SK_South_District'}
NO_NFHS_FILE = {('Chhattisgarh', 'Baloda Bazar'), ('Chhattisgarh', 'Balrampur'), ('Chhattisgarh', 'Kondagaon'), ('Gujarat', 'Arvalli'),
                ('Gujarat', 'Chhotaudepur'), ('Telangana', 'Warangal Rural'), ('Telangana', 'Kumuram Bheem Asifabad'),
                ('Telangana', 'Medchal-Malkajgiri'), ('West Bengal', 'Paschim Bardhaman'), ('Madhya Pradesh', 'Vidisha'),
                ('Manipur', 'Thoubal'), ('Punjab', 'Gurdaspur'), ('Delhi', 'Shahdara'), ('Chandigarh', 'Chandigarh'),
                ('Lakshadweep', 'Lakshadweep')}


def norm(s):
    return re.sub(r'[^a-z]', '', s.lower().replace('_', ' '))


def alts(name):
    return {norm(x) for x in re.split(r'[()]', name) if x.strip()} | {norm(re.sub(r'\(.*?\)', '', name))}


def pct(x):
    return float(x.rstrip('%'))


def rank(xs):
    o = sorted(range(len(xs)), key=lambda i: xs[i]); r = [0] * len(xs)
    for k, i in enumerate(o):
        r[i] = k
    return r


def spearman(a, b):
    if len(a) < 3:
        return float('nan')
    ra, rb = rank(a), rank(b); n = len(a); ma = sum(ra) / n; mb = sum(rb) / n
    num = sum((x - ma) * (y - mb) for x, y in zip(ra, rb))
    den = (sum((x - ma) ** 2 for x in ra) * sum((y - mb) ** 2 for y in rb)) ** .5
    return num / den if den else float('nan')


# --- NFHS-5 fact sheets: names and an independent deprivation proxy, to check row order -----------------
FILES = list(csv.DictReader(open(ROOT / 'raw/nfhs/nfhs5_district_files.csv', encoding='utf-8')))
PROXY_KEYS = {'fuel': 'Households using clean fuel', 'san': 'Population living in households that use an improved sanitat',
              'sch': 'Women with 10 or more years of schooling', 'stunt': 'Children under 5 years who are stunted'}
_vals = collections.defaultdict(dict)
for r in csv.DictReader(gzip.open(ROOT / 'raw/nfhs/nfhs5_district_factsheet_values.csv.gz', 'rt', encoding='utf-8')):
    for k, lab in PROXY_KEYS.items():
        if r['label'].startswith(lab):
            try:
                _vals[r['file']][k] = float(r['nfhs5'].strip('()').replace(',', ''))
            except ValueError:
                pass


def proxy(f):
    v = _vals.get(f, {})
    if not all(k in v for k in ('fuel', 'san', 'sch')):
        return None
    return (100 - v['fuel']) + (100 - v['san']) + (100 - v['sch']) + v.get('stunt', 35)


def nfhs_file(state, name):
    if (state, name) in NFHS_FILE:
        return NFHS_FILE[(state, name)]
    if (state, name) in NO_NFHS_FILE:
        return ''
    cands = [f['file'] for f in FILES if f['file'].split('_')[0] == CODE[state]]
    a = alts(name)
    for f in cands:
        if norm(f.split('_', 1)[1]) in a or norm(re.sub(r'\(.*?\)', '', f.split('_', 1)[1])) in a:
            return f
    best = difflib.get_close_matches(norm(re.sub(r'\(.*?\)', '', name)), [norm(f.split('_', 1)[1]) for f in cands], 1, 0.6)
    f = next((f for f in cands if best and norm(f.split('_', 1)[1]) == best[0]), '')
    if not f:
        raise SystemExit(f'No NFHS sheet for {state} / {name}: add it to NFHS_FILE or NO_NFHS_FILE')
    return f


# --- locate each state's charts and table ----------------------------------------------------------------
HEADS = [(i, l.split(':')[0].replace('(CONTD.)', '').strip(), l) for i, l in enumerate(L)
         if re.search(r': (Headcount Ratio|Changes over time for Headcount Ratio|Overview of Districts)\s*$', l)]
SNAPS = [i for i, l in enumerate(L) if l.startswith('A snapshot of multidimensional poverty in') or l.startswith('DATA TABLES')] + [len(L)]


def region(s, kind):
    ii = [i for i, st, l in HEADS if st == s and kind in l]
    if not ii:
        return []
    i = ii[0]; j = min([k for k, _, _ in HEADS if k > i] + [i + 400])
    return L[i + 1:j]


def changes(s):
    return [float(t) for l in region(s, 'Changes over time') for t in l.split() if re.fullmatch(r'-?\d+\.\d\d', t)]


def change_names(s):
    return {norm(x) for l in region(s, 'Changes over time') for x in re.split(r'[()]', l) if x.strip() and not re.search(r'\d', x)}


def is_comparable(s, name, h15, h21, ch, cn):
    if (s, name) in COMPARABLE_EXTRA:
        return True
    d = round(h21 - h15, 2)
    return bool(alts(name) & cn) or any(abs(d - c) <= 0.011 for c in ch)


def columnar(s):
    idx = [i for i, st, _ in HEADS if st == s]
    start = max(idx[:-1]) if len(idx) > 1 else idx[0]
    end = min(x for x in SNAPS if x > idx[-1])
    toks = []
    for l in L[start + 1:end]:
        for t in l.split():
            if re.fullmatch(r'0\.\d{3}', t):
                toks.append(('m', float(t)))
            elif re.fullmatch(r'\d+\.\d\d%', t):
                toks.append(('p', float(t[:-1])))
    runs = []; prev = None
    for k, v in toks:
        if k != prev:
            runs.append([k, []]); prev = k
        runs[-1][1].append(v)
    blocks = []
    for i in range(len(runs) - 1):
        (k1, v1), (k2, v2) = runs[i], runs[i + 1]
        if k1 == 'm' and k2 == 'p' and len(v2) >= 2 * len(v1):
            n = len(v1); blocks.append([(v2[n + j], v2[j], v1[j]) for j in range(n)])
    if len(blocks) < 2:
        return None
    ovs = [i for i in range(start, end) if 'Overview of Districts' in L[i]]
    raw = [L[i].strip() for i in range(ovs[0] if ovs else start, end) if not re.search(r'\d', L[i]) and not BAD.search(L[i])]
    names = []
    for n in raw:
        if n.startswith('(') and names:
            names[-1] += ' ' + n
        else:
            names.append(n)
    return blocks[-2], blocks[-1], names


def check(s, n, h, a, m):
    if a is not None and abs(h * a / 1e4 - m) > 0.0011:
        raise SystemExit(f'{s} / {n}: H x A = {h * a / 1e4:.4f} but MPI is printed as {m}')


def main():
    out = []; log = []

    def add(s, n, r21, r15, comp):
        for r in (r21, r15):
            if r:
                check(s, n, *r)
        out.append({'state': s, 'district': n, 'h_2019_21': r21[0], 'a_2019_21': r21[1], 'mpi_2019_21': r21[2],
                    'h_2015_16': r15[0] if r15 else '', 'a_2015_16': r15[1] if r15 and r15[1] is not None else '',
                    'mpi_2015_16': r15[2] if r15 else '', 'comparable_2015_16': int(bool(comp)), 'nfhs_file': nfhs_file(s, n)})

    states = list(dict.fromkeys(st for _, st, _ in HEADS if st != 'India'))
    for s in states:
        if s in ('Kerala', 'Delhi') or s in ('Sikkim', 'Andaman & Nicobar Islands', 'Chandigarh', 'Dadra & Nagar Haveli & Daman & Diu',
                                              'Jammu & Kashmir', 'Ladakh', 'Lakshadweep', 'Puducherry'):
            continue
        b15, b21, names = columnar(s)
        names = FIX.get(s) or sorted(set(names) | set(EXTRA.get(s, [])), key=str.lower)
        n21 = [n for n in names if n not in DROP21.get(s, [])]
        if len(n21) != len(b21):
            raise SystemExit(f'{s}: {len(n21)} names but {len(b21)} rows')
        rows = list(zip(n21, b21[::-1]))
        # order check against the NFHS proxy
        xs, ys = [], []
        for n, t in rows:
            p = proxy(nfhs_file(s, n))
            if p is not None:
                xs.append(t[0]); ys.append(p)
        rho = spearman(xs, ys)
        if len(xs) >= 6 and not rho >= 0.5:
            raise SystemExit(f'{s}: headcount does not follow the NFHS proxy (rho {rho:.2f}); check the row order')
        n15 = [n for n in n21 if n not in NEW15.get(s, [])]
        if len(n15) == len(b15):
            m15 = dict(zip(n15, b15[::-1]))
        else:  # pair each 2015-16 value with the 2019-21 value it precedes in the ranked chart
            S21 = [t[0] for t in b21]; by15 = {t[0]: t for t in b15}
            toks = [float(t[:-1]) for l in region(s, ': Headcount Ratio') for t in l.split() if re.fullmatch(r'\d+\.\d\d%', t)]
            toks = [t for t in toks if t in S21 or t in by15]
            exp = sorted(S21, reverse=True); pairs = collections.defaultdict(list); j = 0; pend = None
            for k, t in enumerate(toks):
                if j >= len(exp):
                    break
                if t == exp[j] and not (pend is None and k + 1 < len(toks) and t in by15 and toks[k + 1] == exp[j]):
                    pairs[exp[j]].append(pend); pend = None; j += 1
                else:
                    pend = t
            m15 = {}; used = collections.Counter()
            for n, t in rows:
                p = pairs.get(t[0], [None]); h15 = p[used[t[0]]] if used[t[0]] < len(p) else None; used[t[0]] += 1
                if h15 is not None and h15 in by15:
                    m15[n] = by15[h15]
        ch, cn = changes(s), change_names(s)
        for n, t in rows:
            r15 = m15.get(n)
            add(s, n, t, r15, r15 and is_comparable(s, n, r15[0], t[0], ch, cn))
        log.append(f'{s}: {len(rows)} districts, order check rho {rho:.2f}')

    for s in ('Sikkim', 'Andaman & Nicobar Islands', 'Chandigarh', 'Dadra & Nagar Haveli & Daman & Diu', 'Jammu & Kashmir', 'Ladakh',
              'Lakshadweep', 'Puducherry'):
        ov = [i for i, l in enumerate(L) if l.startswith(s + ': Overview of Districts')][0]
        seg = [l.strip() for l in L[ov:ov + 80]]
        cut = [k for k, x in enumerate(seg) if x.startswith('A snapshot of')]
        seg = seg[:cut[0]] if cut else seg
        rows = []
        for l in seg:
            m = re.fullmatch(r'(.*?)\s*((?:\d+\.\d\d%|0\.\d{3})(?:\s+(?:\d+\.\d\d%|0\.\d{3})){5})', l)
            if m:
                rows.append((m.group(1).strip(), m.group(2).split()))
        if s in ROWNAMES:
            rows = [(n, v) for n, (_, v) in zip(ROWNAMES[s], rows)]
        ch = [float(t) for l in L[ov - 80:ov + 80] for t in l.split() if re.fullmatch(r'-?\d+\.\d\d', t)]
        cn = change_names(s)
        for n, v in rows:
            r15 = (pct(v[0]), pct(v[1]), float(v[2])); r21 = (pct(v[3]), pct(v[4]), float(v[5]))
            add(s, n, r21, r15, is_comparable(s, n, r15[0], r21[0], ch, cn))
        log.append(f'{s}: {len(rows)} districts (one line each)')
    for n, v in DELHI:
        v = v.split()
        if len(v) == 3:
            add('Delhi', n, (pct(v[0]), pct(v[1]), float(v[2])), None, False)
        else:
            add('Delhi', n, (pct(v[3]), pct(v[4]), float(v[5])), (pct(v[0]), pct(v[1]), float(v[2])), False)
    kn = KERALA_NAMES[::-1]; K = KERALA; ch = changes('Kerala')
    for i, n in enumerate(kn):
        r15 = (K['H15'][i], K['A15'][i], K['M15'][i]); r21 = (K['H21'][i], K['A21'][i], K['M21'][i])
        add('Kerala', n, r21, r15, is_comparable('Kerala', n, r15[0], r21[0], ch, set()))

    if len(out) != 707:
        raise SystemExit(f'Expected 707 districts, got {len(out)}')
    comp = sum(r['comparable_2015_16'] for r in out)
    if comp != 575:
        raise SystemExit(f'Expected 575 comparable districts, got {comp}')
    out.sort(key=lambda r: (r['state'], r['district']))
    with open(OUT, 'w', newline='', encoding='utf-8') as f:
        w = csv.DictWriter(f, fieldnames=list(out[0]), lineterminator='\n')
        w.writeheader(); w.writerows(out)
    print('\n'.join(log))
    print(f'Wrote {len(out)} districts ({comp} comparable with 2015-16) to {OUT.relative_to(ROOT.parent)}')


if __name__ == '__main__':
    main()
