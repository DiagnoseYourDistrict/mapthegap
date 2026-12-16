// Framework engine. Every framework is a rule file in src/frameworks/*.json; this module turns
// those rules into scores for a place. Nothing here is specific to one framework's wording, so
// experts can change targets, branches or indicators in the JSON without touching code.
import { S, IND, levelOf, latest, signal, pool, seriesOf, type Signal } from './core';
import REFS from '../frameworks/refs.json';

export type Ref = { text: string; url: string };
export const ref = (id: string): Ref => (REFS as Record<string, Ref>)[id] || { text: id, url: '' };
export const has = (ind: string) => !!S.meta.indicators.find(i => i.id === ind);
/** Indicator exists and has a value for this place (blocks only carry block-level indicators). */
export const avail = (ind: string, pid: string) => has(ind) && (levelOf(pid) === 'd' || IND(ind).level === 'ds') && !!latest(ind, pid);

const median = (a: number[]) => { if (!a.length) return NaN; const s = [...a].sort((x, y) => x - y); const k = s.length; return k % 2 ? s[(k - 1) / 2] : (s[k / 2 - 1] + s[k / 2]) / 2; };
export { median };

/** All values among peers (districts in India, or blocks in the state) for the year the place is measured. */
export function peerValues(ind: string, pid: string) {
  const l = latest(ind, pid); if (!l) return [];
  return pool(ind, levelOf(pid), l.y, pid.slice(0, 2));
}
export function indiaMedian(ind: string, pid: string) { return median(peerValues(ind, pid)); }

// ---------- distance to target (SDG India Index) ----------
export type TargetScore = { v: number; y: string; target: number; score: number; min: number; max: number; band: string };
export function targetScore(ind: string, pid: string, target: number): TargetScore | null {
  const l = latest(ind, pid); if (!l) return null;
  const I = IND(ind); const P = peerValues(ind, pid); if (P.length < 5) return null;
  const min = Math.min(...P), max = Math.max(...P);
  let s: number;
  if (I.dir >= 0) s = target === min ? 100 : 100 * (l.v - min) / (target - min);
  else s = max === target ? 100 : 100 * (max - l.v) / (max - target);
  s = Math.max(0, Math.min(100, s));
  return { v: l.v, y: l.y, target, score: s, min, max, band: sdgBand(s) };
}
export const sdgBand = (s: number) => (s >= 100 ? 'Achiever' : s >= 65 ? 'Front Runner' : s >= 50 ? 'Performer' : 'Aspirant');
export const sdgCls = (s: number) => (s >= 100 ? 'g' : s >= 65 ? 'g2' : s >= 50 ? 'w' : 'b');

// ---------- distance to frontier (Aspirational Districts) ----------
export function frontierScore(ind: string, pid: string, cap?: number) {
  const l = latest(ind, pid); if (!l) return null;
  const c = (v: number) => (cap != null ? Math.min(v, cap) : v);
  const I = IND(ind); const P = peerValues(ind, pid).map(c); if (P.length < 5 || !I.dir) return null;
  const min = Math.min(...P), max = Math.max(...P); if (max === min) return null;
  const v = c(l.v); const s = I.dir > 0 ? (v - min) / (max - min) : (max - v) / (max - min);
  return { v: l.v, y: l.y, score: 100 * s, best: I.dir > 0 ? max : min };
}

// ---------- similar places (Action 10) ----------
// Standardised (z-score) Euclidean distance on structural features that a programme cannot
// change quickly. Districts are matched against all districts in India, blocks against blocks
// in the same state.
export const SIM_FEATURES = [
  { ind: 'pop', label: 'Population (log), 2011', log: true },
  { ind: 'urban', label: 'Urban share, 2011' },
  { ind: 'sc', label: 'Scheduled Castes share, 2011' },
  { ind: 'st', label: 'Scheduled Tribes share, 2011' },
  { ind: 'forest', label: 'Forest share of village land, 2011' },
  { ind: 'nl_viirs', label: 'Night-time light per km² (log), latest', log: true },
];
const simCache = new Map<string, { id: string; d: number }[]>();
function featureTable(pid: string) {
  const L = levelOf(pid);
  const src = L === 'd' ? S.dd : S.sub[pid.slice(0, 2)] || {};
  const ids = new Set<string>();
  for (const f of SIM_FEATURES) for (const p in src[f.ind] || {}) ids.add(p);
  const rows = new Map<string, (number | null)[]>();
  for (const p of ids) {
    rows.set(p, SIM_FEATURES.map(f => {
      const s = (src[f.ind] || {})[p]; if (!s) return null;
      const ys = Object.keys(s).sort(); const v = s[ys[ys.length - 1]];
      return v == null ? null : f.log ? Math.log1p(Math.max(0, v)) : v;
    }));
  }
  const stats = SIM_FEATURES.map((_, k) => {
    const a = [...rows.values()].map(r => r[k]).filter((v): v is number => v != null);
    const m = a.reduce((x, y) => x + y, 0) / (a.length || 1);
    const sd = Math.sqrt(a.reduce((x, y) => x + (y - m) ** 2, 0) / (a.length || 1)) || 1;
    return { m, sd };
  });
  return { rows, stats };
}
export function similar(pid: string, k = 10) {
  const key = pid + ':' + k; if (simCache.has(key)) return simCache.get(key)!;
  const { rows, stats } = featureTable(pid); const me = rows.get(pid);
  if (!me) { simCache.set(key, []); return []; }
  const out: { id: string; d: number }[] = [];
  for (const [p, r] of rows) {
    if (p === pid || !S.places.has(p)) continue;
    let s = 0, n = 0;
    r.forEach((v, j) => { if (v != null && me[j] != null) { s += ((v - me[j]!) / stats[j].sd) ** 2; n++; } });
    if (n >= 4) out.push({ id: p, d: Math.sqrt(s * SIM_FEATURES.length / n) });
  }
  out.sort((a, b) => a.d - b.d);
  const res = out.slice(0, k); simCache.set(key, res); return res;
}

// ---------- the three tests (binding constraints) ----------
/** Share of the similar places that do better than this place (each on its own latest year). */
export function peerShare(ind: string, pid: string, peers: string[]) {
  const me = latest(ind, pid); const I = IND(ind); if (!me || !I.dir) return null;
  const vals = peers.map(p => latest(ind, p)?.v).filter((v): v is number => v != null);
  if (vals.length < 5) return null;
  const better = vals.filter(v => (I.dir > 0 ? v > me.v : v < me.v)).length;
  return { share: better / vals.length, better, n: vals.length, med: median(vals) };
}
/** Change between the two latest rounds, oriented so that positive is better, and the peers' median change. */
export function trend(ind: string, pid: string) {
  const s = seriesOf(ind, pid); const I = IND(ind); if (!s || !I.dir) return null;
  const ys = Object.keys(s).sort(); if (ys.length < 2) return null;
  const y0 = ys[ys.length - 2], y1 = ys[ys.length - 1];
  const ch = (s[y1] - s[y0]) * I.dir;
  const src = levelOf(pid) === 'd' ? S.dd[ind] || {} : (S.sub[pid.slice(0, 2)] || {})[ind] || {};
  const all: number[] = [];
  for (const p in src) { const q = src[p]; if (q[y0] != null && q[y1] != null) all.push((q[y1] - q[y0]) * I.dir); }
  if (all.length < 5) return null;
  const med = median(all);
  return { y0, y1, v0: s[y0], v1: s[y1], change: ch, med, behind: ch < med };
}
const rhoCache = new Map<string, number | null>();
function ranks(a: number[]) {
  const idx = a.map((v, i) => [v, i]).sort((x, y) => x[0] - y[0]); const r = new Array(a.length);
  for (let i = 0; i < idx.length;) { let j = i; while (j + 1 < idx.length && idx[j + 1][0] === idx[i][0]) j++; for (let k = i; k <= j; k++) r[idx[k][1]] = (i + j) / 2; i = j + 1; }
  return r as number[];
}
/** Spearman rank correlation across all districts, both indicators oriented so that higher is better. */
export function comove(ind: string, outcome: string) {
  const key = ind + '|' + outcome; if (rhoCache.has(key)) return rhoCache.get(key)!;
  if (ind === outcome || !has(ind) || !has(outcome)) { rhoCache.set(key, null); return null; }
  const A = S.dd[ind] || {}, B = S.dd[outcome] || {}; const I = IND(ind), O = IND(outcome);
  const xs: number[] = [], ys: number[] = [];
  const last = (s: Record<string, number>) => { const k = Object.keys(s).sort(); return s[k[k.length - 1]]; };
  for (const p in A) if (B[p]) { const x = last(A[p]), y = last(B[p]); if (x != null && y != null) { xs.push(x * (I.dir || 1)); ys.push(y * (O.dir || 1)); } }
  if (xs.length < 30) { rhoCache.set(key, null); return null; }
  const rx = ranks(xs), ry = ranks(ys); const n = xs.length;
  const mx = rx.reduce((a, b) => a + b, 0) / n, my = ry.reduce((a, b) => a + b, 0) / n;
  let sxy = 0, sxx = 0, syy = 0;
  for (let i = 0; i < n; i++) { sxy += (rx[i] - mx) * (ry[i] - my); sxx += (rx[i] - mx) ** 2; syy += (ry[i] - my) ** 2; }
  const r = sxy / Math.sqrt(sxx * syy); rhoCache.set(key, r); return r;
}
export const coLabel = (r: number | null) => (r == null ? 'n/a' : r >= 0.4 ? 'strong' : r >= 0.2 ? 'some' : 'weak');

export type St = 'r' | 'a' | 'n' | 'g' | 'x';
export const ST_LABEL: Record<St, string> = { r: 'Likely binding', a: 'Watch', n: 'No clear signal', g: 'Not binding here', x: 'No data' };
export const ST_CLS: Record<St, string> = { r: 'b', a: 'w', n: 'n', g: 'g', x: 'x' };
export type IndTest = { ind: string; st: St; v?: number; y?: string; ps: ReturnType<typeof peerShare>; nat: Signal | null; tr: ReturnType<typeof trend>; rho: number | null; why: string };

export function testIndicator(ind: string, pid: string, peers: string[], outcome: string): IndTest {
  if (!avail(ind, pid) || !IND(ind).dir) return { ind, st: 'x', ps: null, nat: null, tr: null, rho: null, why: 'No value for this place.' };
  const l = latest(ind, pid)!; const ps = peerShare(ind, pid, peers); const nat = signal(ind, pid); const tr = trend(ind, pid); const rho = comove(ind, outcome);
  const gap = (ps && ps.share >= 0.7) || (nat && nat.share >= 0.8);
  const behind = !!tr?.behind; const strong = rho != null && rho >= 0.4;
  let st: St = 'n';
  if (gap && (behind || strong)) st = 'r';
  else if (gap || (behind && ps && ps.share >= 0.5)) st = 'a';
  else if (ps && ps.share <= 0.4 && !behind) st = 'g';
  const bits: string[] = [];
  if (ps) bits.push(`${ps.better} of ${ps.n} similar places do better`);
  if (nat) bits.push(`${Math.round(nat.share * 100)}% of all peers do better`);
  if (tr) bits.push(tr.behind ? 'improving less than the median place' : 'keeping pace or better');
  if (rho != null) bits.push(`moves with the outcome: ${coLabel(rho)} (ρ = ${rho.toFixed(2)})`);
  return { ind, st, v: l.v, y: l.y, ps, nat, tr, rho, why: bits.join('; ') };
}
const W: Record<St, number> = { r: 3, a: 2, n: 1, g: 0, x: -1 };
export function combine(sts: St[]): St {
  const d = sts.filter(s => s !== 'x'); if (!d.length) return 'x';
  const m = d.reduce((a, s) => a + W[s], 0) / d.length;
  return m >= 2.3 ? 'r' : m >= 1.5 ? 'a' : m >= 0.7 ? 'n' : 'g';
}
export const worst = (sts: St[]): St => { const d = sts.filter(s => s !== 'x'); if (!d.length) return 'x'; return d.reduce((a, s) => (W[s] > W[a] ? s : a)); };

/** Peer band of an indicator for simple chains and strips. */
export function bandOf(ind: string, pid: string): St {
  if (!avail(ind, pid)) return 'x'; const s = signal(ind, pid); if (!s) return 'x';
  return s.share >= 0.8 ? 'r' : s.share >= 0.6 ? 'a' : s.share <= 0.4 ? 'g' : 'n';
}

// ---------- whole-framework evaluation (used by the Frameworks, Solutions and Report pages) ----------
import BIND from '../frameworks/binding.json';
import SOL from '../frameworks/solutions.json';
export type TreeNode = { id: string; label: string; q: string; inds?: string[]; gap?: string; children?: TreeNode[] };
export type Tree = { id: string; name: string; after: string; outcome: string; outcome_inds: string[]; root: TreeNode };
export const TREES = BIND.trees as Tree[];
/** Score one binding-constraints tree for a place: a status for every node and a test for every indicator. */
export function evaluateTree(T: Tree, pid: string, peers = similar(pid).map(x => x.id)) {
  const tests = new Map<string, IndTest>();
  const test = (i: string) => { if (!tests.has(i)) tests.set(i, has(i) ? testIndicator(i, pid, peers, T.outcome) : { ind: i, st: 'x', ps: null, nat: null, tr: null, rho: null, why: 'Not in the site yet.' }); return tests.get(i)!; };
  const st = new Map<string, St>();
  const walk = (n: TreeNode): St => { const s = n.children ? worst(n.children.map(walk)) : combine((n.inds || []).map(i => test(i).st)); st.set(n.id, s); return s; };
  walk(T.root);
  const leaves: TreeNode[] = []; const collect = (n: TreeNode) => (n.children ? n.children.forEach(collect) : leaves.push(n)); collect(T.root);
  return { tree: T, st, tests, test, leaves, peers };
}
/** Red and amber branches (and their flagged indicators) across all four trees. */
export function flaggedBranches(pid: string) {
  const out: { tree: Tree; node: TreeNode; st: St; inds: string[] }[] = [];
  for (const T of TREES) {
    const e = evaluateTree(T, pid);
    for (const l of e.leaves) { const s = e.st.get(l.id)!; if (s === 'r' || s === 'a') out.push({ tree: T, node: l, st: s, inds: (l.inds || []).filter(i => ['r', 'a'].includes(e.test(i).st)) }); }
  }
  return out;
}
export type Solution = typeof SOL.items[number];
export const SOLUTIONS = SOL.items as Solution[];
export const STRENGTH = SOL.strength as Record<string, string>;
export const CSR = SOL.csr as Record<string, string>;
const RANK: Record<string, number> = { strong: 0, moderate: 1, mixed: 2, limited: 3 };
/** Solutions that address the given indicators or tree branches, best match and strongest evidence first. */
export function matchSolutions(inds: string[], branches: string[], max = 6) {
  const I = new Set(inds), B = new Set(branches);
  return SOLUTIONS.map(s => ({ s, hit: s.branches.filter(b => B.has(b)).length * 2 + s.inds.filter(i => I.has(i)).length }))
    .filter(x => x.hit > 0).sort((a, b) => b.hit - a.hit || RANK[a.s.strength] - RANK[b.s.strength]).slice(0, max).map(x => x.s);
}
