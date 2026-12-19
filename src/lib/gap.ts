// "Diagnose a gap": outcome (Y) against possible drivers (X) across districts or blocks.
// The engine ranks every driver by how closely it moves with the outcome and by how far behind
// the selected place is on it, then draws one large interactive scatter and a grid of small ones.
import * as d3 from 'd3';
import { transition } from 'd3-transition';
// d3-transition adds .transition() to selections; keep a reference so the bundler keeps it.
void transition;
import { S, IND, esc, fmt, fmtU, ylab, nameOf, levelOf, stateName, setQ, Q, track, ensureSub, type Ind } from './core';
import { showTip, hideTip } from './charts';
import { has, ref, similar } from './engine';
import { citeBar } from './share';
import GAP from '../frameworks/gap.json';

export type Scope = 'india' | 'state' | 'blocks';
export type Mode = 'level' | 'change';
type Sector = typeof GAP.sectors[number];
export type Pt = { id: string; x: number; y: number };
export type Fit = { n: number; r: number; rho: number; slope: number; icpt: number; sdRes: number; mx: number; my: number };
export type Verdict = 'r' | 'a' | 'g' | 'n' | 'o' | 'c' | 'm' | 'x';
export const V_LABEL: Record<Verdict, string> = { r: 'Likely constraint', a: 'Worth checking', g: 'Not the gap here', n: 'Weak link', o: 'Moves the other way', c: 'Context', m: 'No figure here', x: 'Too little data' };
const V_CHIP: Record<Verdict, string> = { r: 'b', a: 'w', g: 'g', n: 'n', o: 'n', c: 'x', m: 'x', x: 'x' };
const V_ORDER: Verdict[] = ['r', 'a', 'g', 'o', 'n', 'm', 'c', 'x'];

export const SECTORS = GAP.sectors as Sector[];
/** Drivers a programme cannot change: shown as context, never as a constraint. */
const CONTEXT = new Set(GAP.context as string[]);
const yearsOf = (ind: string) => IND(ind).years || [];
const ylabel = (ind: string, y: string) => ylab(y, ind);
const lab = (id: string) => (has(id) ? IND(id).label : id);
/** Lower-case only the first letter, so 'Rs', 'PM2.5' and acronyms stay as written. */
const lc = (t: string) => (/^[A-Z][a-z]/.test(t) ? t[0].toLowerCase() + t.slice(1) : t);

// ---------- data ----------
/** The place that stands for pid at this scope: a block's district when comparing districts. */
export const focusId = (pid: string, scope: Scope) => (scope === 'blocks' ? pid : levelOf(pid) === 'd' ? pid : pid.slice(0, 6));
const st2 = (pid: string) => pid.slice(0, 2);
/** The selected place's dot. For a district compared across blocks, the average of its own blocks. */
export function focusPt(pts: Pt[], pid: string, scope: Scope): (Pt & { avg?: number }) | null {
  const fid = focusId(pid, scope); const me = pts.find(p => p.id === fid); if (me) return me;
  if (scope === 'blocks' && levelOf(pid) === 'd') {
    const own = pts.filter(p => p.id.startsWith(pid + '-')); if (!own.length) return null;
    return { id: pid, x: d3.mean(own, p => p.x)!, y: d3.mean(own, p => p.y)!, avg: own.length };
  }
  return null;
}

function table(ind: string, scope: Scope, pid: string): Record<string, Record<string, number>> {
  if (scope === 'blocks') return (S.sub[st2(pid)] || {})[ind] || {};
  const all = S.dd[ind] || {};
  if (scope === 'india') return all;
  const out: Record<string, Record<string, number>> = {};
  for (const p in all) if (p.startsWith(st2(pid) + '-')) out[p] = all[p];
  return out;
}
/** Latest year with data for at least 20 places in view (or the latest year at all). */
export function defYear(ind: string, scope: Scope, pid: string) {
  const t = table(ind, scope, pid); const cnt: Record<string, number> = {};
  for (const p in t) for (const y in t[p]) cnt[y] = (cnt[y] || 0) + 1;
  const ys = Object.keys(cnt).sort();
  return [...ys].reverse().find(y => cnt[y] >= 20) || ys[ys.length - 1] || '';
}
export function points(xi: string, yi: string, scope: Scope, pid: string, xy: string, yy: string, mode: Mode = 'level'): Pt[] {
  const X = table(xi, scope, pid), Y = table(yi, scope, pid); const out: Pt[] = [];
  if (mode === 'change') {
    const [x0, x1] = rounds(xi), [y0, y1] = rounds(yi);
    for (const p in X) { const a = X[p], b = Y[p]; if (!b || a[x0] == null || a[x1] == null || b[y0] == null || b[y1] == null) continue; out.push({ id: p, x: a[x1] - a[x0], y: b[y1] - b[y0] }); }
    return out;
  }
  for (const p in X) { const a = X[p][xy], b = Y[p]?.[yy]; if (a != null && b != null) out.push({ id: p, x: a, y: b }); }
  return out;
}
/** The two latest rounds of an indicator. */
export const rounds = (ind: string) => { const y = yearsOf(ind); return [y[y.length - 2], y[y.length - 1]]; };
export const canChange = (ind: string) => yearsOf(ind).length >= 2;
/** In change mode a driver must cover the same two rounds as the outcome, so both changes span the same period. */
const sameRounds = (a: string, b: string) => canChange(a) && canChange(b) && rounds(a).join() === rounds(b).join();

function rankArr(a: number[]) {
  const idx = a.map((v, i) => [v, i]).sort((p, q) => p[0] - q[0]); const r = new Array(a.length);
  for (let i = 0; i < idx.length;) { let j = i; while (j + 1 < idx.length && idx[j + 1][0] === idx[i][0]) j++; for (let k = i; k <= j; k++) r[idx[k][1]] = (i + j) / 2; i = j + 1; }
  return r as number[];
}
function pearson(xs: number[], ys: number[]) {
  const n = xs.length; const mx = d3.mean(xs)!, my = d3.mean(ys)!;
  let sxy = 0, sxx = 0, syy = 0;
  for (let i = 0; i < n; i++) { sxy += (xs[i] - mx) * (ys[i] - my); sxx += (xs[i] - mx) ** 2; syy += (ys[i] - my) ** 2; }
  return { r: sxx && syy ? sxy / Math.sqrt(sxx * syy) : 0, slope: sxx ? sxy / sxx : 0, mx, my };
}
export function fit(pts: Pt[]): Fit | null {
  if (pts.length < 12) return null;
  const xs = pts.map(p => p.x), ys = pts.map(p => p.y);
  const { r, slope, mx, my } = pearson(xs, ys); const icpt = my - slope * mx;
  const rho = pearson(rankArr(xs), rankArr(ys)).r;
  const sdRes = Math.sqrt(d3.sum(pts, p => (p.y - (icpt + slope * p.x)) ** 2) / Math.max(1, pts.length - 2));
  return { n: pts.length, r, rho, slope, icpt, sdRes, mx, my };
}
/** +1 when higher is better (or neutral), -1 when lower is better. */
const dirOf = (ind: string) => (IND(ind).dir < 0 ? -1 : 1);
/** r turned so that positive means "better driver goes with better outcome". */
export const orient = (r: number, xi: string, yi: string) => r * dirOf(xi) * dirOf(yi);

export type Screen = { x: string; f: Fit | null; ro: number; share: number | null; v: number | null; xy: string; verdict: Verdict; pts: Pt[] };
/** Test one driver against the outcome for this place. */
export function screen(xi: string, yi: string, scope: Scope, pid: string, yy: string, mode: Mode): Screen {
  const xy = mode === 'change' ? rounds(xi)[1] : defYear(xi, scope, pid);
  const pts = points(xi, yi, scope, pid, xy, yy, mode); const f = fit(pts);
  const ro = f ? orient(f.r, xi, yi) : 0;
  const me = focusPt(pts, pid, scope);
  let share: number | null = null;
  const I = IND(xi);
  if (me && I.dir && !CONTEXT.has(xi) && pts.length > 5) { const better = pts.filter(p => (I.dir > 0 ? p.x > me.x : p.x < me.x)).length; share = better / (pts.length - 1); }
  let verdict: Verdict;
  if (!f || f.n < 20) verdict = 'x';
  else if (!I.dir || CONTEXT.has(xi)) verdict = 'c';
  else if (ro <= -0.3) verdict = 'o';
  else if (ro < 0.15) verdict = 'n';
  else if (share == null) verdict = 'm';
  else if (ro >= 0.3 && share >= 0.6) verdict = 'r';
  else if (ro >= 0.3 && share < 0.4) verdict = 'g';
  else if (share >= 0.5) verdict = 'a';
  else verdict = ro >= 0.3 ? 'a' : 'n';
  return { x: xi, f, ro, share, v: me ? me.x : null, xy, verdict, pts };
}
const vScore = (s: Screen) => V_ORDER.indexOf(s.verdict) * 10 - Math.abs(s.ro);

// ---------- state ----------
type St = { sec: string; y: string; x: string; scope: Scope; mode: Mode; yy: string; xy: string; labels: string[]; color: boolean; fit: boolean };
function readState(pid: string): St {
  const q = Q();
  const sec = SECTORS.find(s => s.id === q.get('v'))?.id || SECTORS[0].id;
  const scope = (['india', 'state', 'blocks'].includes(q.get('gs') || '') ? q.get('gs') : levelOf(pid) === 's' ? 'blocks' : 'india') as Scope;
  return { sec, y: q.get('gy') || '', x: q.get('gx') || '', scope, mode: q.get('gm') === 'change' ? 'change' : 'level', yy: q.get('gyy') || '', xy: q.get('gxy') || '',
    labels: (q.get('gl') || '').split(',').filter(Boolean), color: q.get('gc') === '1', fit: q.get('gf') !== '0' };
}
export const clearGapQ = () => setQ({ gy: null, gx: null, gs: null, gm: null, gyy: null, gxy: null, gl: null, gc: null, gf: null });
const saveOpts = (st: St) => setQ({ gl: st.labels.join(',') || null, gc: st.color ? '1' : null, gf: st.fit ? null : '0' });

const usable = (ind: string, scope: Scope) => has(ind) && (scope !== 'blocks' || IND(ind).level === 'ds');

// ---------- small multiples ----------
function mini(s: Screen, yi: string, pid: string, scope: Scope, active: boolean) {
  const w = 230, h = 150, m = { l: 6, r: 6, t: 6, b: 6 };
  const fid = focusId(pid, scope);
  if (!s.f) return `<button class="gx-card x" disabled><div class="gx-h"><b>${esc(lab(s.x))}</b><span class="chip x">${V_LABEL.x}</span></div><p class="note">Fewer than 20 places have both figures here.</p></button>`;
  const x = d3.scaleLinear().domain(d3.extent(s.pts, p => p.x) as [number, number]).range([m.l, w - m.r]);
  const y = d3.scaleLinear().domain(d3.extent(s.pts, p => p.y) as [number, number]).range([h - m.b, m.t]);
  const fl = s.f; const [x0, x1] = x.domain();
  let g = `<rect x="0" y="0" width="${w}" height="${h}" rx="6" fill="var(--soft)"/>`;
  g += s.pts.map(p => p.id === fid ? '' : `<circle cx="${x(p.x).toFixed(1)}" cy="${y(p.y).toFixed(1)}" r="1.8" fill="var(--muted)" fill-opacity=".35"/>`).join('');
  g += `<line x1="${x(x0)}" x2="${x(x1)}" y1="${y(fl.icpt + fl.slope * x0)}" y2="${y(fl.icpt + fl.slope * x1)}" stroke="var(--ink)" stroke-width="1.5" stroke-opacity=".6"/>`;
  const me = focusPt(s.pts, pid, scope);
  if (me) g += `<circle cx="${x(me.x)}" cy="${y(me.y)}" r="5.5" fill="var(--saffron)" stroke="var(--surface)" stroke-width="2"/>`;
  const shareTxt = s.share == null ? (IND(s.x).dir && !CONTEXT.has(s.x) ? 'no figure for this place' : 'context, not a lever') : `${Math.round(s.share * 100)}% of places do better`;
  return `<button class="gx-card ${V_CHIP[s.verdict]}" data-x="${s.x}" aria-pressed="${active}">
    <div class="gx-h"><b>${esc(lab(s.x))}</b><span class="chip ${V_CHIP[s.verdict]}">${V_LABEL[s.verdict]}</span></div>
    <svg viewBox="0 0 ${w} ${h}" aria-hidden="true">${g}</svg>
    <div class="gx-f"><span title="Correlation, turned so + means better driver goes with better outcome">r ${s.ro >= 0 ? '+' : '−'}${Math.abs(s.ro).toFixed(2)}</span><span>${esc(shareTxt)}</span></div></button>`;
}

// ---------- large scatter ----------
/** Last drawn position of every dot, so the next chart can glide from it. */
let prevPos = new Map<string, [number, number]>();
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
function bigScatter(el: HTMLElement, o: { pts: Pt[]; f: Fit | null; xi: string; yi: string; pid: string; scope: Scope; mode: Mode; xy: string; yy: string; labels: string[]; color: boolean; showFit: boolean; onLabel: (id: string) => void }) {
  const W = Math.max(320, Math.min(820, el.clientWidth || 760)), H = Math.round(Math.min(520, Math.max(320, W * 0.62)));
  const m = { l: 58, r: 18, t: 22, b: 52 };
  const X = IND(o.xi), Y = IND(o.yi); const fid = focusId(o.pid, o.scope); const ch = o.mode === 'change';
  const svg = d3.select(el).append('svg').attr('viewBox', `0 0 ${W} ${H}`).attr('class', 'gx-big').attr('role', 'img')
    .attr('aria-label', `${Y.label} against ${X.label}`);
  const defs = svg.append('defs');
  const lg0 = defs.append('linearGradient').attr('id', 'gxfitg').attr('gradientUnits', 'userSpaceOnUse').attr('x1', m.l).attr('x2', W - m.r).attr('y1', 0).attr('y2', 0);
  lg0.append('stop').attr('offset', '0').attr('stop-color', '#4ade80'); lg0.append('stop').attr('offset', '.5').attr('stop-color', '#a78bfa'); lg0.append('stop').attr('offset', '1').attr('stop-color', '#f472b6');
  const rg = defs.append('radialGradient').attr('id', 'gxmeg'); rg.append('stop').attr('offset', '0').attr('stop-color', '#fde68a'); rg.append('stop').attr('offset', '1').attr('stop-color', '#f59e0b');
  const T = reduced() ? 0 : 750;
  const pad = (e: [number, number]) => { const d = (e[1] - e[0]) || 1; return [e[0] - d * 0.04, e[1] + d * 0.04] as [number, number]; };
  const x = d3.scaleLinear().domain(pad(d3.extent(o.pts, p => p.x) as [number, number])).nice().range([m.l, W - m.r]);
  const y = d3.scaleLinear().domain(pad(d3.extent(o.pts, p => p.y) as [number, number])).nice().range([H - m.b, m.t]);
  const fx = (v: number) => (ch ? (v > 0 ? '+' : '') : '') + fmt(v, X.unit), fy = (v: number) => (ch ? (v > 0 ? '+' : '') : '') + fmt(v, Y.unit);
  const tf = (sc: d3.ScaleLinear<number, number>) => { const f = sc.tickFormat(6, ch ? '+,~r' : ',~r'); return (v: number) => f(v); };
  const tx = tf(x), ty = tf(y);
  // grid
  const gr = svg.append('g');
  x.ticks(6).forEach(t => { gr.append('line').attr('x1', x(t)).attr('x2', x(t)).attr('y1', m.t).attr('y2', H - m.b).attr('stroke', 'var(--line)'); gr.append('text').attr('x', x(t)).attr('y', H - m.b + 16).attr('text-anchor', 'middle').attr('class', 'gx-tick').text(tx(t)); });
  y.ticks(6).forEach(t => { gr.append('line').attr('x1', m.l).attr('x2', W - m.r).attr('y1', y(t)).attr('y2', y(t)).attr('stroke', 'var(--line)'); gr.append('text').attr('x', m.l - 8).attr('y', y(t) + 4).attr('text-anchor', 'end').attr('class', 'gx-tick').text(ty(t)); });
  const xl = ch ? `Change in ${X.label}, ${ylabel(o.xi, rounds(o.xi)[0])} to ${ylabel(o.xi, rounds(o.xi)[1])}` : `${X.label} (${ylabel(o.xi, o.xy)})`;
  const yl = ch ? `Change in ${Y.label}` : `${Y.label} (${ylabel(o.yi, o.yy)})`;
  svg.append('text').attr('x', (m.l + W - m.r) / 2).attr('y', H - 10).attr('text-anchor', 'middle').attr('class', 'gx-axl').text(xl + (X.dir < 0 ? '  ← better' : X.dir > 0 ? '  better →' : ''));
  svg.append('text').attr('transform', `translate(14,${(m.t + H - m.b) / 2}) rotate(-90)`).attr('text-anchor', 'middle').attr('class', 'gx-axl').text(yl + (Y.dir < 0 ? '  ↓ better' : Y.dir > 0 ? '  better ↑' : ''));
  // medians and quadrant labels
  const mx = d3.median(o.pts, p => p.x)!, my = d3.median(o.pts, p => p.y)!;
  if (X.dir && Y.dir) {
    const goodR = X.dir > 0, goodT = Y.dir > 0;
    const rect = (r: boolean, t: boolean, cls: string) => svg.append('rect').attr('x', r ? x(mx) : m.l).attr('y', t ? m.t : y(my)).attr('width', r ? W - m.r - x(mx) : x(mx) - m.l).attr('height', t ? y(my) - m.t : H - m.b - y(my)).attr('class', cls);
    rect(goodR, goodT, 'gx-qgood'); rect(!goodR, !goodT, 'gx-qbad');
  }
  svg.append('line').attr('x1', x(mx)).attr('x2', x(mx)).attr('y1', m.t).attr('y2', H - m.b).attr('class', 'gx-med');
  svg.append('line').attr('x1', m.l).attr('x2', W - m.r).attr('y1', y(my)).attr('y2', y(my)).attr('class', 'gx-med');
  if (X.dir && Y.dir && W >= 560) {
    const q = (right: boolean, top: boolean) => { const gx = right === X.dir > 0 ? 'Better' : 'Worse'; const gy = top === Y.dir > 0 ? 'better' : 'worse'; return `${gx} driver, ${gy} outcome`; };
    const ql = [[true, true], [false, true], [true, false], [false, false]] as [boolean, boolean][];
    ql.forEach(([r, t]) => svg.append('text').attr('x', r ? W - m.r - 6 : m.l + 6).attr('y', t ? m.t + 12 : H - m.b - 8).attr('text-anchor', r ? 'end' : 'start').attr('class', 'gx-quad').text(q(r, t)));
  }
  // fit line
  if (o.f && o.showFit) {
    const [a, b] = x.domain(); const cy = (v: number) => o.f!.icpt + o.f!.slope * v;
    svg.append('path').attr('d', `M${x(a)},${y(cy(a) + o.f.sdRes)}L${x(b)},${y(cy(b) + o.f.sdRes)}L${x(b)},${y(cy(b) - o.f.sdRes)}L${x(a)},${y(cy(a) - o.f.sdRes)}Z`).attr('class', 'gx-band').attr('clip-path', 'url(#gxclip)');
    svg.append('clipPath').attr('id', 'gxclip').append('rect').attr('x', m.l).attr('y', m.t).attr('width', W - m.l - m.r).attr('height', H - m.t - m.b);
    svg.append('g').attr('clip-path', 'url(#gxclip)').append('line').attr('x1', x(a)).attr('x2', x(b)).attr('y1', y(cy(a))).attr('y2', y(cy(b))).attr('class', 'gx-fit').attr('stroke', 'url(#gxfitg)').attr('pathLength', 1);
  }
  // dots
  // colour by state (districts) or by district (blocks)
  const groupOf = (id: string) => (o.scope === 'blocks' ? id.slice(0, 6) : id.slice(0, 2));
  const groups = [...new Set(o.pts.map(p => groupOf(p.id)))].sort();
  const pal = d3.quantize(t => d3.interpolateSinebow(t * 0.92), Math.max(groups.length, 2));
  const colorOf = (id: string) => pal[groups.indexOf(groupOf(id))];
  const inState = (id: string) => o.scope === 'india' && id.startsWith(st2(o.pid) + '-');
  const peers = new Set(o.scope === 'blocks' && levelOf(o.pid) === 'd' ? [] : similar(fid).map(s => s.id));
  const inDist = (id: string) => o.scope === 'blocks' && levelOf(o.pid) === 'd' && id.startsWith(o.pid + '-');
  const sorted = [...o.pts].sort((a, b) => Number(inState(a.id) || peers.has(a.id) || inDist(a.id)) - Number(inState(b.id) || peers.has(b.id) || inDist(b.id)));
  const tipFor = (p: Pt) => {
    const pred = o.f ? o.f.icpt + o.f.slope * p.x : null;
    return `<b>${esc(nameOf(p.id))}</b>${levelOf(p.id) === 'd' ? ` <span class="note">${esc(stateName(p.id))}</span>` : ''}<br>${esc(X.label)}: ${fx(p.x)}${ch ? '' : X.unit === '%' ? '%' : ''}<br>${esc(Y.label)}: ${fy(p.y)}${ch ? '' : Y.unit === '%' ? '%' : ''}${pred != null ? `<br><span class="note">Line predicts ${fy(pred)}; ${p.y - pred >= 0 ? 'above' : 'below'} by ${fmt(Math.abs(p.y - pred))}</span>` : ''}<br><i class="note">Click to ${o.labels.includes(p.id) ? 'remove the label' : 'label this place'}</i>`;
  };
  const cx0 = (m.l + W - m.r) / 2, cy0 = (m.t + H - m.b) / 2;
  const dots = svg.append('g').selectAll('circle').data(sorted.filter(p => p.id !== fid)).join('circle')
    .attr('cx', p => prevPos.get(p.id)?.[0] ?? cx0).attr('cy', p => prevPos.get(p.id)?.[1] ?? cy0)
    .attr('r', p => (peers.has(p.id) || inDist(p.id) ? 4.5 : 3.2))
    .attr('class', p => 'gx-dot' + (o.color ? ' byc' : peers.has(p.id) ? ' peer' : inState(p.id) || inDist(p.id) ? ' st' : ''))
    .attr('fill', p => (o.color ? colorOf(p.id) : null))
    .on('mousemove', (e, p) => showTip(e as MouseEvent, tipFor(p))).on('mouseleave', hideTip)
    .on('click', (_, p) => { hideTip(); o.onLabel(p.id); });
  dots.transition().duration(T).delay((_, i) => (prevPos.size ? 0 : Math.min(400, i * 0.6))).ease(d3.easeCubicInOut).attr('cx', p => x(p.x)).attr('cy', p => y(p.y));
  const next = new Map<string, [number, number]>(); o.pts.forEach(p => next.set(p.id, [x(p.x), y(p.y)]));
  // pinned labels
  const lg = svg.append('g').attr('class', 'gx-pinl');
  for (const id of o.labels) { const p = o.pts.find(q => q.id === id); if (!p || p.id === fid) continue;
    lg.append('circle').attr('cx', x(p.x)).attr('cy', y(p.y)).attr('r', 5).attr('class', 'gx-pin');
    const right = x(p.x) > W * 0.75;
    lg.append('text').attr('x', x(p.x) + (right ? -8 : 8)).attr('y', y(p.y) - 7).attr('text-anchor', right ? 'end' : 'start').attr('class', 'gx-lab sm').text(nameOf(p.id)); }
  const me = focusPt(o.pts, o.pid, o.scope);
  if (me) {
    const g = svg.append('g').attr('class', 'gx-me');
    g.append('circle').attr('cx', x(me.x)).attr('cy', y(me.y)).attr('r', 14).attr('class', 'gx-pulse');
    g.append('circle').attr('cx', x(me.x)).attr('cy', y(me.y)).attr('r', 26).attr('class', 'gx-halo');
    g.append('circle').attr('cx', x(me.x)).attr('cy', y(me.y)).attr('r', 9).attr('class', 'gx-medot').attr('fill', 'url(#gxmeg)')
      .on('mousemove', e => showTip(e as MouseEvent, tipFor(me))).on('mouseleave', hideTip);
    if (o.f) { const pr = o.f.icpt + o.f.slope * me.x; g.append('line').attr('x1', x(me.x)).attr('x2', x(me.x)).attr('y1', y(pr)).attr('y2', y(me.y)).attr('class', 'gx-res'); }
    const right = x(me.x) > W * 0.7;
    g.append('text').attr('x', x(me.x) + (right ? -14 : 14)).attr('y', y(me.y) - 10).attr('text-anchor', right ? 'end' : 'start').attr('class', 'gx-lab').text(nameOf(me.id) + (me.avg ? ` (average of ${me.avg} blocks)` : ''));
  }
  svg.selectAll('.gx-me,.gx-pinl').style('opacity', 0).transition().delay(T * 0.7).duration(T ? 350 : 0).style('opacity', 1);
  prevPos = next;
}

// ---------- sentences ----------
function hypothesis(rows: Screen[], yi: string, pid: string, scope: Scope) {
  const name = esc(nameOf(focusId(pid, scope)));
  const red = rows.filter(r => r.verdict === 'r'), amb = rows.filter(r => r.verdict === 'a'), grn = rows.filter(r => r.verdict === 'g');
  const li = (r: Screen) => `<b>${esc(lc(lab(r.x)))}</b> <span class="note">(link ${r.ro.toFixed(2)}; ${Math.round(r.share! * 100)}% of places do better)</span>`;
  let s = '';
  if (!rows.some(r => r.share != null)) return `<p><span class="hyp-k">Pattern only.</span> ${name} has no figure for this outcome${scope === 'blocks' ? ' among blocks' : ''} in this view, so the drivers can be compared across places but not tested for ${name}. Try levels instead of change, or another outcome.</p>`;
  const big = rows.filter(r => r.f).sort((p, q) => q.pts.length - p.pts.length)[0];
  const me = big ? focusPt(big.pts, pid, scope) : null; const Y = IND(yi);
  let ahead = false;
  if (me && Y.dir) {
    const better = big.pts.filter(p => p.id !== me.id && (Y.dir > 0 ? p.y > me.y : p.y < me.y)).length / (big.pts.length - 1);
    ahead = better < 0.4;
    s += `<p class="gx-pos"><span class="chip ${better >= 0.8 ? 'b' : better >= 0.6 ? 'w' : better <= 0.2 ? 'g' : 'n'}">${better >= 0.6 ? 'Behind' : better <= 0.4 ? 'Ahead' : 'Middle'}</span> On ${esc(lc(lab(yi)))}, ${Math.round(better * 100)}% of places in view do better than ${name}.${ahead ? ' There may be little to explain here; the drivers below show what keeps it ahead and where it could slip.' : ''}</p>`;
  }
  if (red.length) s += `<p><span class="hyp-k">Working hypothesis.</span> Across ${scope === 'blocks' ? 'blocks in ' + esc(stateName(pid)) : scope === 'state' ? 'districts in ' + esc(stateName(pid)) : 'India\'s districts'}, ${esc(lc(lab(yi)))} is best explained by ${red.slice(0, 3).map(li).join(', ')}, and ${name} is behind on ${red.length > 1 ? 'these' : 'it'}. Start the inquiry there.</p>`;
  else if (amb.length) s += `<p><span class="hyp-k">No clear constraint.</span> None of the drivers both moves strongly with the outcome and leaves ${name} far behind. Worth checking: ${amb.slice(0, 3).map(li).join(', ')}.</p>`;
  else if (ahead) s += `<p><span class="hyp-k">No driver flags a constraint.</span> ${name} is not held back by any driver in this data.</p>`;
  else s += `<p><span class="hyp-k">No driver here explains the gap.</span> The cause is likely something this data does not measure yet: teaching quality, staff in post, spending, or local practice. See the data to add below.</p>`;
  if (grn.length) s += `<p class="note">Probably not the problem: ${grn.slice(0, 3).map(r => esc(lc(lab(r.x)))).join(', ')}. These move with the outcome, but ${name} is already ahead of most places on them.</p>`;
  return s;
}
function residualNote(pts: Pt[], f: Fit | null, xi: string, yi: string, pid: string, scope: Scope, mode: Mode) {
  if (!f) return '';
  const me = focusPt(pts, pid, scope);
  if (!me) return `<div class="notice">${esc(nameOf(focusId(pid, scope)))} has no figure for both indicators${mode === 'change' ? ' in both survey rounds (its boundaries may have changed since 2015-16)' : ''}, so the chart shows the pattern across other places only.</div>`;
  const X = IND(xi), Y = IND(yi); const pred = f.icpt + f.slope * me.x; const res = me.y - pred; const z = res / (f.sdRes || 1);
  const good = (Y.dir || 1) * res > 0; const name = esc(nameOf(me.id));
  const xb = X.dir ? pts.filter(p => (X.dir > 0 ? p.x > me.x : p.x < me.x)).length / (pts.length - 1) : null;
  const ylb = esc(lc(Y.label)); const xlb = esc(lc(X.label));
  const ch = mode === 'change' ? 'the change in ' : '';
  let msg = `Places with ${name}'s level of ${ch}${xlb} would be expected to have ${ch}${ylb} of about <b>${fmt(pred)}${mode === 'level' ? (Y.unit === '%' ? '%' : '') : ''}</b>; ${name} has <b>${fmt(me.y)}${mode === 'level' ? (Y.unit === '%' ? '%' : '') : ''}</b>. `;
  if (Math.abs(z) < 0.5) msg += `That is close to the line: ${xlb} explains ${name}'s position about as well as it explains anyone's.`;
  else if (good) msg += `It does <b>better</b> than its ${xlb} predicts, so something else is helping. Worth learning from.`;
  else msg += `It does <b>worse</b> than its ${xlb} predicts${xb != null && xb < 0.5 ? `, even though it is ahead of ${Math.round((1 - xb) * 100)}% of places on ${xlb}` : ''}. So ${xlb} is not what holds it back: look at the other drivers.`;
  const strength = Math.abs(f.r) >= 0.5 ? 'strong' : Math.abs(f.r) >= 0.3 ? 'moderate' : Math.abs(f.r) >= 0.15 ? 'weak' : 'almost no';
  return `<div class="gx-read"><div class="gx-stat"><span>Correlation</span><b>${f.r >= 0 ? '+' : '−'}${Math.abs(f.r).toFixed(2)}</b><span>${strength} link · ${f.n} places</span></div>
    <div class="gx-stat"><span>Share of variation explained (R²)</span><b>${Math.round(f.r * f.r * 100)}%</b><span>Spearman ρ ${f.rho.toFixed(2)}</span></div>
    <div class="gx-stat ${good ? 'g' : Math.abs(z) < 0.5 ? 'n' : 'b'}"><span>${name} against the line</span><b>${res >= 0 ? '+' : '−'}${fmt(Math.abs(res))}</b><span>${Math.abs(z) < 0.5 ? 'on the line' : good ? 'better than predicted' : 'worse than predicted'}</span></div>
    <p class="gx-msg">${msg}</p></div>`;
}

// ---------- the view ----------
export async function gapView(body: HTMLElement, pid: string, onPick: (id: string) => void, head: (o: any) => string) {
  const st = readState(pid);
  if (st.scope === 'blocks') await ensureSub(st2(pid));
  const sec = SECTORS.find(s => s.id === st.sec)!;
  const outs = sec.outcomes.filter(i => usable(i, st.scope));
  if (!outs.length) { body.insertAdjacentHTML('beforeend', `<p class="empty">No outcome in this sector is published for blocks. <a href="?place=${pid}&fw=gap&v=${sec.id}&gs=state">Compare districts in ${esc(stateName(pid))}</a>.</p>`); return; }
  const yi = outs.includes(st.y) ? st.y : outs[0];
  const yy = st.mode === 'change' ? rounds(yi)[1] : (st.yy && yearsOf(yi).includes(st.yy) ? st.yy : defYear(yi, st.scope, pid));
  const drvs = [...new Set(sec.drivers)].filter(i => i !== yi && usable(i, st.scope) && (st.mode === 'level' || sameRounds(i, yi)));
  const rows = drvs.map(x => screen(x, yi, st.scope, pid, yy, st.mode)).sort((a, b) => vScore(a) - vScore(b));
  const others = S.meta.indicators.filter(i => i.id !== yi && !drvs.includes(i.id) && usable(i.id, st.scope) && (st.mode === 'level' || sameRounds(i.id, yi)));
  const xi = st.x && (drvs.includes(st.x) || others.some(o => o.id === st.x)) ? st.x : (rows.find(r => r.f && r.verdict !== 'c')?.x || rows.find(r => r.f)?.x || drvs[0]);
  const xy = st.mode === 'change' ? rounds(xi)[1] : (st.xy && yearsOf(xi).includes(st.xy) ? st.xy : defYear(xi, st.scope, pid));
  const pts = points(xi, yi, st.scope, pid, xy, yy, st.mode); const f = fit(pts);
  const save = () => setQ({ v: st.sec, gy: yi, gx: xi, gs: st.scope === (levelOf(pid) === 's' ? 'blocks' : 'india') ? null : st.scope, gm: st.mode === 'change' ? 'change' : null, gyy: st.yy || null, gxy: st.xy || null });
  save();
  const fid = focusId(pid, st.scope);
  const changeOK = canChange(yi);
  const opt = (i: Ind | string, sel: string) => { const I = typeof i === 'string' ? IND(i) : i; return `<option value="${I.id}"${I.id === sel ? ' selected' : ''}>${esc(I.label)}</option>`; };
  const yrSel = (ind: string, cur: string, key: string) => st.mode === 'change' || yearsOf(ind).length < 2 ? `<span class="gx-yr">${esc(st.mode === 'change' ? `${ylabel(ind, rounds(ind)[0])} → ${ylabel(ind, rounds(ind)[1])}` : ylabel(ind, cur))}</span>`
    : `<select class="gx-ysel" data-k="${key}" aria-label="Year">${yearsOf(ind).map(y => `<option value="${y}"${y === cur ? ' selected' : ''}>${esc(ylabel(ind, y))}</option>`).join('')}</select>`;
  const plannedOut = sec.planned.filter(p => p.role === 'outcome'), plannedDrv = sec.planned.filter(p => p.role === 'driver');

  body.insertAdjacentHTML('beforeend', head({ name: GAP.name, idea: GAP.idea, rule: GAP.rule, caveat: GAP.caveat, refs: GAP.refs }) + `
  <div class="gx">
    <div class="gx-steps">
      <div class="gx-step"><span class="gx-n">1</span><div><b>Sector</b><div class="subtabs" role="tablist">${SECTORS.map(s => `<button data-sec="${s.id}" aria-selected="${s.id === sec.id}">${esc(s.name)}</button>`).join('')}</div></div></div>
      <div class="gx-step"><span class="gx-n">2</span><div><b>The outcome you are worried about</b><div class="gx-row"><select id="gx-y" aria-label="Outcome">${outs.map(i => opt(i, yi)).join('')}${plannedOut.map(p => `<option disabled>${esc(p.label)} (data to add)</option>`).join('')}</select>${yrSel(yi, yy, 'gyy')}</div></div></div>
      <div class="gx-step"><span class="gx-n">3</span><div><b>Compare across</b><div class="subtabs">${(['india', 'state', 'blocks'] as Scope[]).map(s => `<button data-scope="${s}" aria-selected="${s === st.scope}"${s === 'blocks' && !usable(yi, 'blocks') ? ' disabled title="This outcome is published for districts only"' : ''}>${s === 'india' ? 'All districts in India' : s === 'state' ? 'Districts in ' + esc(stateName(pid)) : 'Blocks in ' + esc(stateName(pid))}</button>`).join('')}</div></div></div>
      <div class="gx-step"><span class="gx-n">4</span><div><b>Look at</b><div class="subtabs"><button data-mode="level" aria-selected="${st.mode === 'level'}">Levels</button><button data-mode="change" aria-selected="${st.mode === 'change'}"${changeOK ? '' : ' disabled title="Only one survey round for this outcome"'}>Change between survey rounds</button></div></div></div>
    </div>
    ${sec.questions.length ? `<div class="gx-qs"><span class="lbl">Start from a question</span>${sec.questions.filter(q => usable(q.y, st.scope) && usable(q.x, st.scope)).map(q => `<button data-qy="${q.y}" data-qx="${q.x}" aria-pressed="${q.y === yi && q.x === xi}">${esc(q.q)}</button>`).join('')}</div>` : ''}
    <div class="card gx-hyp">${hypothesis(rows, yi, pid, st.scope)}</div>
    <div class="gx-main">
      <div class="card gx-plot">
        <div class="gx-ph"><h3>${esc(lab(yi))} <span class="note">against</span></h3>
          <div class="gx-row"><select id="gx-x" aria-label="Driver"><optgroup label="${esc(sec.name)} drivers">${drvs.map(i => opt(i, xi)).join('')}</optgroup><optgroup label="Any other indicator">${others.map(i => opt(i, xi)).join('')}</optgroup>${plannedDrv.length ? `<optgroup label="Data to add">${plannedDrv.map(p => `<option disabled>${esc(p.label)}</option>`).join('')}</optgroup>` : ''}</select>${yrSel(xi, xy, 'gxy')}<button class="btn ghost" id="gx-swap" title="Swap the axes">⇄ Swap</button></div></div>
        <div class="gx-opts"><label><input type="checkbox" id="gx-col"${st.color ? ' checked' : ''}> Colour by ${st.scope === 'blocks' ? 'district' : 'state'}</label><label><input type="checkbox" id="gx-fit"${st.fit ? ' checked' : ''}> Fitted line</label></div>
        <div id="gx-chart"></div>
        <div class="gx-pins" id="gx-pins"></div>
        <div class="legend"><span><i style="background:var(--saffron)"></i>${esc(nameOf(fid))}</span>${st.scope === 'india' ? `<span><i style="background:var(--c0)"></i>Other districts in ${esc(stateName(pid))}</span>` : ''}${st.scope !== 'blocks' || levelOf(pid) === 's' ? '<span><i style="background:transparent;border:2px solid var(--c1)"></i>10 similar places</span>' : `<span><i style="background:var(--c0)"></i>Blocks of ${esc(nameOf(pid))}</span>`}<span><i style="background:var(--muted);opacity:.5"></i>Other ${st.scope === 'blocks' ? 'blocks' : 'districts'}</span><span><i style="background:var(--ink);height:2px;border-radius:0"></i>Fitted line, shaded ±1 s.d.</span><span><i style="background:transparent;border-top:1px dashed var(--muted);height:0;border-radius:0"></i>Medians</span></div>
        ${f ? residualNote(pts, f, xi, yi, pid, st.scope, st.mode) : `<p class="empty">Fewer than 12 places have both figures${st.scope !== 'india' ? '. Try all districts in India' : ''}.</p>`}
        <div id="gx-cite"></div>
      </div>
    </div>
    <div class="card"><div class="gx-ph"><h3>Every driver tested against ${esc(lc(lab(yi)))}</h3><span class="note">Click a chart to open it above. Sorted: likely constraints first.</span></div>
      <div class="gx-verd">${(['r', 'a', 'g', 'n'] as Verdict[]).map(v => `<span><span class="chip ${V_CHIP[v]}">${V_LABEL[v]}</span> ${v === 'r' ? 'strong link, place is behind' : v === 'a' ? 'some link, place is behind' : v === 'g' ? 'strong link, place is ahead' : 'driver and outcome barely move together'}</span>`).join('')}</div>
      <div class="gx-grid">${rows.map(r => mini(r, yi, pid, st.scope, r.x === xi)).join('')}</div></div>
    ${sec.planned.length ? `<div class="card gx-todo"><h3>Data to add for a sharper ${esc(sec.name.toLowerCase())} diagnosis</h3><p class="note">These are published by government or established surveys but are not in the site yet. Once added, they appear in the menus above and in the driver grid, with no other change.</p>
      <div class="gx-tl">${sec.planned.map(p => `<div><span class="chip ${p.role === 'outcome' ? 'w' : 'n'}">${p.role === 'outcome' ? 'Outcome' : 'Driver'}</span><b>${esc(p.label)}</b><span class="note">${esc(p.source)} · ${esc(p.level)}</span><a href="${esc(p.url)}" target="_blank" rel="noopener">Source ↗</a></div>`).join('')}</div></div>` : ''}
  </div>`);

  const chartEl = body.querySelector<HTMLElement>('#gx-chart')!;
  const go = (patch: Partial<St>) => { Object.assign(st, patch); setQ({ v: st.sec, gy: st.y, gx: st.x, gs: st.scope, gm: st.mode === 'change' ? 'change' : null, gyy: st.yy || null, gxy: st.xy || null }); saveOpts(st); body.innerHTML = ''; gapView(body, pid, onPick, head); };
  const draw = () => {
    chartEl.innerHTML = '';
    if (pts.length >= 12) bigScatter(chartEl, { pts, f, xi, yi, pid, scope: st.scope, mode: st.mode, xy, yy, labels: st.labels, color: st.color, showFit: st.fit, onLabel: id => { st.labels = st.labels.includes(id) ? st.labels.filter(l => l !== id) : [...st.labels, id]; saveOpts(st); draw(); } });
    const pins = body.querySelector<HTMLElement>('#gx-pins')!;
    const shown = st.labels.filter(id => pts.some(p => p.id === id));
    pins.innerHTML = shown.length ? `<span class="lbl">Labelled</span>${shown.map(id => `<span class="gx-pinchip"><b>${esc(nameOf(id))}</b><a href="?place=${id}&fw=gap" data-go="${id}">Diagnose →</a><button data-un="${id}" aria-label="Remove label">✕</button></span>`).join('')}<button class="gx-clear" data-clear>Clear labels</button>`
      : '<span class="note">Click any dot to label it. Hover for its figures.</span>';
    pins.querySelectorAll<HTMLButtonElement>('[data-un]').forEach(b => b.onclick = () => { st.labels = st.labels.filter(l => l !== b.dataset.un); saveOpts(st); draw(); });
    pins.querySelector<HTMLButtonElement>('[data-clear]')?.addEventListener('click', () => { st.labels = []; saveOpts(st); draw(); });
    pins.querySelectorAll<HTMLAnchorElement>('[data-go]').forEach(a => a.onclick = e => { e.preventDefault(); onPick(a.dataset.go!); });
  };
  draw();
  body.querySelector<HTMLInputElement>('#gx-col')!.onchange = e => { st.color = (e.target as HTMLInputElement).checked; saveOpts(st); draw(); };
  body.querySelector<HTMLInputElement>('#gx-fit')!.onchange = e => { st.fit = (e.target as HTMLInputElement).checked; saveOpts(st); draw(); };
  body.querySelectorAll<HTMLButtonElement>('[data-sec]').forEach(b => b.onclick = () => { track('gap_sector', { s: b.dataset.sec }); go({ sec: b.dataset.sec!, y: '', x: '', yy: '', xy: '' }); });
  body.querySelectorAll<HTMLButtonElement>('[data-scope]').forEach(b => b.onclick = () => go({ scope: b.dataset.scope as Scope, y: yi, x: xi }));
  body.querySelectorAll<HTMLButtonElement>('[data-mode]').forEach(b => b.onclick = () => go({ mode: b.dataset.mode as Mode, y: yi, x: xi }));
  body.querySelector<HTMLSelectElement>('#gx-y')!.onchange = e => go({ y: (e.target as HTMLSelectElement).value, x: xi, yy: '' });
  body.querySelector<HTMLSelectElement>('#gx-x')!.onchange = e => { track('gap_driver', { x: (e.target as HTMLSelectElement).value }); go({ y: yi, x: (e.target as HTMLSelectElement).value, xy: '' }); };
  body.querySelectorAll<HTMLSelectElement>('.gx-ysel').forEach(s => s.onchange = () => go({ y: yi, x: xi, [s.dataset.k === 'gyy' ? 'yy' : 'xy']: s.value } as Partial<St>));
  body.querySelectorAll<HTMLButtonElement>('.gx-card[data-x]').forEach(b => b.onclick = () => { go({ y: yi, x: b.dataset.x!, xy: '' }); document.getElementById('gx-chart')?.scrollIntoView({ behavior: 'smooth', block: 'center' }); });
  body.querySelectorAll<HTMLButtonElement>('[data-qy]').forEach(b => b.onclick = () => { track('gap_question', { q: b.textContent }); go({ y: b.dataset.qy!, x: b.dataset.qx!, yy: '', xy: '' }); });
  const sw = body.querySelector<HTMLButtonElement>('#gx-swap')!;
  const swapOK = outs.includes(xi);
  sw.disabled = !swapOK; if (!swapOK) sw.title = 'The driver is not one of this sector\'s outcomes';
  sw.onclick = () => go({ y: xi, x: yi, yy: st.xy, xy: st.yy });
  const X = IND(xi), Y = IND(yi);
  citeBar(body.querySelector<HTMLElement>('#gx-cite')!, {
    title: `${Y.label} against ${X.label}${st.mode === 'change' ? ' (change between rounds)' : ''}, ${st.scope === 'india' ? 'districts in India' : st.scope === 'state' ? 'districts in ' + stateName(pid) : 'blocks in ' + stateName(pid)}`,
    sources: [X.source, Y.source], file: `districtinsights_gap_${yi}_${xi}_${st.scope}`,
    rows: () => [['place_id', 'place', 'state', st.mode === 'change' ? `change_${xi}` : `${xi}_${xy}`, st.mode === 'change' ? `change_${yi}` : `${yi}_${yy}`, 'fitted', 'residual'],
      ...pts.map(p => { const pr = f ? f.icpt + f.slope * p.x : null; return [p.id, nameOf(p.id), stateName(p.id), p.x, p.y, pr == null ? '' : pr.toFixed(2), pr == null ? '' : (p.y - pr).toFixed(2)]; })],
  });
}
export { ref };
