// Shared data access and ranking logic for every page.
// The rules are the same as the first District Insights release: districts are ranked across India,
// blocks within their state, each on the latest year available for that place.

export const B = import.meta.env.BASE_URL.replace(/\/?$/, '/');
export const url = (p: string) => B + p.replace(/^\//, '');

export type Ind = {
  id: string; label: string; theme: string; unit: string; dir: number; source: string; source_id: string;
  level: 'd' | 'ds'; note: string; years: string[]; group?: string;
};
export type Series = Record<string, number>;
export type Data = Record<string, Record<string, Series>>;
export type Meta = {
  indicators: Ind[]; states: Record<string, string>;
  districts: Record<string, { n: string; s: string; pdf?: string }>;
  nfhs_new_districts: string[]; year_labels: Record<string, Record<string, string>>;
};
export type Source = Record<string, string>;
export type Crosswalk = { built: string; rows: [string, string, string, string, string, number | null, string][] };

export const THEMES = ['Education', 'Health', 'Nutrition', 'Panchayats', 'Jobs and livelihoods', 'Industry and enterprise', 'Agriculture and livestock', 'Infrastructure', 'Growth', 'Population'];
export const SHORT: Record<string, string> = {
  'Jobs and livelihoods': 'Jobs', 'Industry and enterprise': 'Industry', 'Agriculture and livestock': 'Agriculture',
};
export const shortTheme = (t: string) => SHORT[t] || t;

export const S: {
  meta: Meta; dd: Data; places: Map<string, { n: string; p: string }>; sub: Record<string, Data>;
  geoS?: any; geoD?: any; subGeo: Record<string, any>; sources: Source[];
} = { meta: null as any, dd: null as any, places: new Map(), sub: {}, subGeo: {}, sources: [] };

const cache = new Map<string, Promise<any>>();
export function getJSON<T = any>(file: string): Promise<T> {
  if (!cache.has(file)) cache.set(file, fetch(url('data/' + file)).then(r => { if (!r.ok) throw new Error(file + ' ' + r.status); return r.json(); }));
  return cache.get(file)!;
}

export async function loadCore() {
  if (S.meta) return S;
  const [m, dd, pl] = await Promise.all([getJSON<Meta>('meta.json'), getJSON<Data>('data_d.json'), getJSON<[string, string, string][]>('places.json')]);
  S.meta = m; S.dd = dd;
  for (const [id, n, p] of pl) S.places.set(id, { n, p });
  return S;
}
export async function loadGeo() {
  if (!S.geoD) { const [gs, gd] = await Promise.all([getJSON('geo_states.json'), getJSON('geo_districts.json')]); S.geoS = gs; S.geoD = gd; }
  return S;
}
export async function ensureSub(code: string) { if (!S.sub[code]) S.sub[code] = await getJSON<Data>(`data_s_${code}.json`); return S.sub[code]; }
export async function ensureSubGeo(code: string) { if (!S.subGeo[code]) S.subGeo[code] = await getJSON(`geo_subdist_${code}.json`); return S.subGeo[code]; }
/** Load the data needed to rank a place (block data for its state if it is a block). */
export async function ensureFor(pid: string) { await loadCore(); if (levelOf(pid) === 's') await ensureSub(pid.slice(0, 2)); }

export const IND = (id: string) => S.meta.indicators.find(i => i.id === id)!;
export const levelOf = (id: string): 'd' | 's' => (id.split('-').length === 3 ? 's' : 'd');
export const kindOf = (id: string) => (levelOf(id) === 'd' ? 'District' : 'Block');
export const stateName = (id: string) => S.meta.states[id.slice(0, 2)];
export const nameOf = (pid: string) => S.places.get(pid)?.n || pid;
export const parentOf = (pid: string) => S.places.get(pid)?.p || '';
export const placeUrl = (pid: string, q = '') => url((levelOf(pid) === 'd' ? 'district/' : 'block/') + pid + '/') + q;
export const isPlace = (pid: string | null | undefined) => !!pid && S.places.has(pid);

export function esc(s: unknown) {
  return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
}
export function fmt(v: number | null | undefined, u?: string) {
  if (v == null || Number.isNaN(v)) return '—';
  if (u === 'people') return Math.round(v).toLocaleString('en-IN');
  if (u === 'Rs') return '₹' + Math.round(v).toLocaleString('en-IN');
  if (u === 'index' && Math.abs(v) < 1) return v.toFixed(3);
  return Math.abs(v) >= 1000 ? Math.round(v).toLocaleString('en-IN') : Math.abs(v) >= 100 ? v.toFixed(0) : v.toFixed(1);
}
export const unitSfx = (u: string) => (u === '%' || u === '% of villages' ? '%' : '');
export const fmtU = (v: number | null | undefined, u: string) => (v == null ? '—' : fmt(v, u) + unitSfx(u));
export const ylab = (y: string | number, id?: string) => {
  const ys = String(y);
  const I = id ? S.meta?.indicators.find(i => i.id === id) : null;
  return (I && S.meta.year_labels[I.source_id]?.[ys]) || ys;
};

export function seriesOf(ind: string, pid: string): Series | null {
  const src = levelOf(pid) === 'd' ? S.dd : S.sub[pid.slice(0, 2)] || {};
  return (src[ind] || {})[pid] || null;
}
/** Value for a year, or the latest year when year is empty. */
export function valueAt(ind: string, pid: string, year?: string | null) {
  const s = seriesOf(ind, pid); if (!s) return null;
  const ys = Object.keys(s).sort();
  if (year) return s[year] != null ? { y: year, v: s[year], first: null } : null;
  const y = ys[ys.length - 1];
  return { y, v: s[y], first: ys.length > 1 ? { y: ys[0], v: s[ys[0]] } : null };
}
export const latest = (ind: string, pid: string) => valueAt(ind, pid, null);

/** Who a district is ranked against: every district in India, or only the districts of its own state. Blocks are always ranked within their state. */
export type Peers = 'india' | 'state';
/** Values among peers: all districts in India (or in the same state), or blocks in the same state. */
export function pool(ind: string, L: 'd' | 's', yr: string, code: string, peers: Peers = 'india') {
  const out: number[] = [];
  const m = L === 'd' ? S.dd[ind] || {} : (S.sub[code] || {})[ind] || {};
  const own = L === 'd' && peers === 'state';
  for (const p in m) { if (own && !p.startsWith(code + '-')) continue; const v = m[p][yr]; if (v != null) out.push(v); }
  return out;
}
export type Signal = { share: number; rank: number; n: number };
export function signal(ind: string, pid: string, year?: string | null, peers: Peers = 'india'): Signal | null {
  const I = IND(ind); const l = valueAt(ind, pid, year); if (!l || !I.dir) return null;
  const P = pool(ind, levelOf(pid), l.y, pid.slice(0, 2), peers); if (P.length < 5) return null;
  const better = P.filter(x => (I.dir > 0 ? x > l.v : x < l.v)).length;
  return { share: better / (P.length - 1), rank: better + 1, n: P.length };
}
export type Band = 'b' | 'w' | 'g' | 'n' | 'x';
export function band(s: Signal | null): Band { if (!s) return 'x'; if (s.share >= 0.8) return 'b'; if (s.share >= 0.6) return 'w'; if (s.share <= 0.2) return 'g'; return 'n'; }
export const BAND_LABEL: Record<Band, string> = { b: 'Worst fifth', w: 'Below most', g: 'Best fifth', n: 'Middle', x: 'Context' };
export function chip(s: Signal | null) { const b = band(s); return `<span class="chip ${b === 'x' ? 'n' : b}">${BAND_LABEL[b]}</span>`; }
export const peerLabel = (pid: string, peers: Peers = 'india') =>
  levelOf(pid) === 'd' ? (peers === 'state' ? 'districts in ' + stateName(pid) : 'districts in India') : 'blocks in ' + stateName(pid);

/** Indicators that apply to a place (blocks only have block-level indicators). */
export const indsFor = (pid: string, theme?: string) =>
  S.meta.indicators.filter(i => (levelOf(pid) === 'd' || i.level === 'ds') && (!theme || i.theme === theme));

export type DiagRow = { i: Ind; sg: Signal; l: { y: string; v: number } };
export function diagnose(pid: string) {
  const rows: DiagRow[] = [];
  for (const i of indsFor(pid)) { if (!i.dir) continue; const sg = signal(i.id, pid); if (sg) rows.push({ i, sg, l: latest(i.id, pid)! }); }
  const gaps = rows.filter(r => r.sg.share >= 0.6).sort((a, b) => b.sg.share - a.sg.share);
  const strengths = rows.filter(r => r.sg.share <= 0.2).sort((a, b) => a.sg.share - b.sg.share);
  return { rows, gaps, strengths };
}

/** Median across peers for each year (India's districts, or a state's blocks). */
export function peerMedian(ind: string, pid: string): Series {
  const m = levelOf(pid) === 'd' ? S.dd[ind] || {} : (S.sub[pid.slice(0, 2)] || {})[ind] || {};
  const by: Record<string, number[]> = {};
  for (const p in m) for (const y in m[p]) (by[y] ||= []).push(m[p][y]);
  const out: Series = {};
  for (const y in by) { const a = by[y].sort((x, z) => x - z); const k = a.length; if (k >= 5) out[y] = k % 2 ? a[(k - 1) / 2] : (a[k / 2 - 1] + a[k / 2]) / 2; }
  return out;
}

// Central government programmes linked to each indicator (for orientation; check state schemes and the district plan too)
export const SCH: Record<string, string[]> = {
  h73: ['Mission Poshan 2.0 (POSHAN Abhiyaan)', 'Anganwadi services (ICDS)', 'PM POSHAN school meals'],
  h74: ['Mission Poshan 2.0 (POSHAN Abhiyaan)', 'Anganwadi services (ICDS)'],
  h76: ['Mission Poshan 2.0 (POSHAN Abhiyaan)', 'Anganwadi services (ICDS)', 'PM POSHAN school meals'],
  h81: ['Anaemia Mukt Bharat', 'Mission Poshan 2.0 (POSHAN Abhiyaan)'], h84: ['Anaemia Mukt Bharat', 'Mission Poshan 2.0 (POSHAN Abhiyaan)'],
  h72: ['Mission Poshan 2.0 (POSHAN Abhiyaan)', 'Infant and young child feeding counselling (NHM)'],
  h49: ['Mission Indradhanush', 'Universal Immunisation Programme (U-WIN)'],
  h42: ['Janani Suraksha Yojana', 'Janani Shishu Suraksha Karyakram'],
  h33: ['PM Surakshit Matritva Abhiyan', 'Janani Suraksha Yojana'],
  h12: ['Ayushman Bharat PM-JAY'],
  h16: ['Prohibition of Child Marriage Act, 2006', 'Beti Bachao Beti Padhao'],
  h18: ['Rashtriya Kishor Swasthya Karyakram', 'Beti Bachao Beti Padhao'],
  lit: ['Samagra Shiksha', 'ULLAS adult literacy programme'], flit: ['ULLAS adult literacy programme', 'Beti Bachao Beti Padhao', 'Samagra Shiksha'],
  h15: ['Samagra Shiksha', 'Beti Bachao Beti Padhao'], h1: ['Samagra Shiksha', 'Beti Bachao Beti Padhao'],
  v_hs: ['Samagra Shiksha (school upgrading)', 'PM SHRI schools'], oos: ['Samagra Shiksha (out-of-school children)', 'PM POSHAN school meals'],
  wpr: ['MGNREGA', 'DAY-NRLM'], fwpr: ["DAY-NRLM (women's self-help groups)", 'MGNREGA', 'Lakhpati Didi'],
  farmw: ['DAY-NRLM', 'PMEGP', 'PM Kaushal Vikas Yojana', 'DDU-GKY'], agl: ['MGNREGA', 'DDU-GKY', 'PM Kaushal Vikas Yojana'],
  nonfarmhh: ['DAY-NRLM', 'PMEGP', 'PM Mudra Yojana'],
  pov: ['MGNREGA', 'DAY-NRLM', 'PM Garib Kalyan Anna Yojana'], cons: ['MGNREGA', 'DAY-NRLM'],
  nfjobs: ['PMEGP', 'PM Mudra Yojana', 'One District One Product'], mfgjobs: ['PMEGP', 'One District One Product', 'PM Vishwakarma'],
  mfgshare: ['One District One Product', 'PMEGP'], hired: ['PM Mudra Yojana', 'Udyam registration for MSMEs'],
  femjobs: ['Stand-Up India', 'DAY-NRLM'], firms: ['PM Mudra Yojana', 'PMEGP', 'Startup India'],
  irrig: ['PM Krishi Sinchayee Yojana'], irr11: ['PM Krishi Sinchayee Yojana'], v_vet: ['Livestock Health and Disease Control (mobile veterinary units)'], v_soil: ['Soil Health Card scheme'],
  v_road: ['PM Gram Sadak Yojana'], v_power: ['Revamped Distribution Sector Scheme', 'Saubhagya'], v_piped: ['Jal Jeevan Mission'],
  v_bank: ['PM Jan Dhan Yojana', 'Banking correspondents'], v_bband: ['BharatNet'], v_transport: ['PM Gram Sadak Yojana', 'State rural bus services'],
  kutcha: ['PM Awas Yojana - Gramin'], h7: ['Saubhagya', 'Revamped Distribution Sector Scheme'], h9: ['Swachh Bharat Mission (Grameen)'], h10: ['PM Ujjwala Yojana'],
  csr: ['Beti Bachao Beti Padhao', 'PCPNDT Act enforcement'],
  psch: ['Samagra Shiksha'], ssch: ['Samagra Shiksha (school upgrading)', 'PM SHRI schools'],
};

// ---------- analytics ----------
declare global { interface Window { gtag?: (...a: any[]) => void; dataLayer?: any[] } }
export function track(name: string, params: Record<string, unknown> = {}) { try { window.gtag?.('event', name, params); } catch { /* ignore */ } }

// ---------- URL state ----------
export const Q = () => new URLSearchParams(location.search);
/** Update the address bar so the current view can be shared. null or '' removes a key. */
export function setQ(obj: Record<string, string | number | null | undefined>) {
  const q = Q();
  for (const k in obj) { const v = obj[k]; if (v == null || v === '') q.delete(k); else q.set(k, String(v)); }
  const s = q.toString();
  history.replaceState(null, '', location.pathname + (s ? '?' + s.replace(/%2C/g, ',').replace(/%3A/g, ':') : '') + location.hash);
}
export const $ = <T extends Element = HTMLElement>(s: string, root: ParentNode = document) => root.querySelector(s) as T;
export const css = (v: string) => getComputedStyle(document.documentElement).getPropertyValue(v).trim();
