// Rankings shared by the Rankings tab and the place profiles.
// Each indicator is ranked on its latest year, the same year for every place, so ranks are comparable.
// Districts are ranked across India and within their state; blocks within their state and within their district.
// Rank 1 is the best placed. Ties share a rank (rank = places strictly better + 1).
import { S, THEMES, IND, fmt, unitSfx, type Ind } from './core';

export type Cell = { id: string; v: number };
export type Board = { y: string; all: Cell[]; dir: number };
export type Standing = { rank: number | null; n: number; me: Cell | undefined; best: Cell; worst: Cell; avg: number };

/** Sectors that can be ranked, in the site's order. */
export const RANK_SECTORS = THEMES.filter(t => t !== 'Population' && t !== 'Growth').concat(['Growth']);
export const stOf = (p: string) => p.slice(0, 2);
export const distOf = (p: string) => p.slice(0, 6);

const memo = new Map<string, Board | null>();
/** Every place with a value in the indicator's latest year. scope 'd' = districts of India; otherwise a state code = blocks of that state. */
export function board(id: string, scope: string = 'd'): Board | null {
  const key = id + '|' + scope; if (memo.has(key)) return memo.get(key)!;
  const I = IND(id); let b: Board | null = null;
  const m = scope === 'd' ? S.dd?.[id] : S.sub[scope]?.[id];
  if (I && I.dir && m && (scope === 'd' || I.level === 'ds')) {
    let y = ''; for (const p in m) for (const k in m[p]) if (m[p][k] != null && k > y) y = k;
    const all: Cell[] = [];
    for (const p in m) { if (scope === 'd' && !S.meta.districts[p]) continue; const v = m[p][y]; if (v != null && !Number.isNaN(v)) all.push({ id: p, v }); }
    if (all.length >= 5) b = { y, all, dir: I.dir };
  }
  // block data for a state may load later, so only remember a miss for districts
  if (b || scope === 'd') memo.set(key, b);
  return b;
}

/** Rank (1 = best), count, best, worst and average among the cells. Cells must already be the peer group. */
export function standing(cells: Cell[], dir: number, pid: string): Standing | null {
  if (!cells.length) return null;
  const good = (c: Cell) => c.v * dir; const me = cells.find(c => c.id === pid);
  let best = cells[0], worst = cells[0], sum = 0;
  for (const c of cells) { if (good(c) > good(best)) best = c; if (good(c) < good(worst)) worst = c; sum += c.v; }
  return { rank: me ? cells.filter(c => good(c) > good(me)).length + 1 : null, n: cells.length, me, best, worst, avg: sum / cells.length };
}

/** Rank of every cell (1 = best), keyed by place id. */
export function rankMap(cells: Cell[], dir: number) {
  const g = cells.map(c => c.v * dir).sort((a, z) => z - a); const out = new Map<string, number>();
  for (const c of cells) { const x = c.v * dir; let lo = 0, hi = g.length; while (lo < hi) { const md = (lo + hi) >> 1; if (g[md] > x) lo = md + 1; else hi = md; } out.set(c.id, lo + 1); }
  return out;
}

/** Ranked indicators of a sector. scope as in board(). */
export const sectorInds = (t: string, scope: string = 'd'): Ind[] => S.meta.indicators.filter(i => i.theme === t && i.dir && board(i.id, scope));
export const rankSectors = (scope: string = 'd') => RANK_SECTORS.filter(t => sectorInds(t, scope).length);

const scoreMemo = new Map<string, Cell[]>();
/**
 * Sector score, 0 to 100: the average, across the sector's indicators, of the share of peers this place does better than
 * (peers = India's districts, or the state's blocks). A place is scored when it has data for at least half the indicators.
 */
export function sectorScores(t: string, scope: string = 'd'): Cell[] {
  const key = t + '|' + scope; if (scoreMemo.has(key)) return scoreMemo.get(key)!;
  const inds = sectorInds(t, scope); const sum = new Map<string, number>(), cnt = new Map<string, number>();
  for (const i of inds) {
    const b = board(i.id, scope)!; const g = b.all.map(c => c.v * b.dir).sort((a, z) => a - z); const n = b.all.length;
    for (const c of b.all) { // places strictly worse than c, by binary search
      const x = c.v * b.dir; let lo = 0, hi = n; while (lo < hi) { const md = (lo + hi) >> 1; if (g[md] < x) lo = md + 1; else hi = md; }
      sum.set(c.id, (sum.get(c.id) || 0) + 100 * lo / (n - 1)); cnt.set(c.id, (cnt.get(c.id) || 0) + 1);
    }
  }
  const need = Math.max(1, Math.ceil(inds.length / 2));
  const out = [...sum].filter(([p]) => (cnt.get(p) || 0) >= need).map(([p, s]) => ({ id: p, v: s / cnt.get(p)! }));
  if (inds.length) scoreMemo.set(key, out);
  return out;
}

/** What is ranked: one indicator, or a sector score ('sec:<sector>'). */
export type Metric = { key: string; label: string; unit: string; dir: number; y: string; cells: Cell[]; sources: string[]; sector: string; ind?: Ind };
export function metric(key: string, scope: string = 'd'): Metric | null {
  if (key.startsWith('sec:')) {
    const t = key.slice(4); const inds = sectorInds(t, scope); if (!inds.length) return null;
    return { key, label: `${t} score`, unit: 'score', dir: 1, y: '', cells: sectorScores(t, scope), sources: [...new Set(inds.map(i => i.source))], sector: t };
  }
  const b = board(key, scope); if (!b) return null; const I = IND(key);
  return { key, label: I.label, unit: I.unit, dir: b.dir, y: b.y, cells: b.all, sources: [I.source], sector: I.theme, ind: I };
}

export const valTxt = (v: number | null | undefined, unit: string) => v == null ? '—' : unit === 'score' ? fmt(v) + ' / 100' : fmt(v, unit) + unitSfx(unit);
/** Size of a difference in the metric's unit: "4.2 percentage points", "₹1,200", "3.1 points". */
export function gapTxt(d: number, unit: string) {
  const a = Math.abs(d);
  if (unit === '%' || unit === '% of villages') return `${fmt(a)} percentage points`;
  if (unit === 'score') return `${fmt(a)} points`;
  if (unit === 'Rs') return fmt(a, 'Rs');
  return `${fmt(a, unit)}${unit && unit !== 'people' && unit !== 'index' ? ' ' + unit : ''}`;
}
/** "better" when place a is better placed than place b on this metric. */
export const cmp = (a: number, b: number, dir: number) => (a - b) * dir > 0 ? 'better' : (a - b) * dir < 0 ? 'worse' : 'same';
