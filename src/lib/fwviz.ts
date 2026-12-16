// Charts for the framework views. Plain SVG/HTML strings so they render fast and print well.
// Status colours always come with a text label; every chart has a table or CSV behind it.
import * as d3 from 'd3';
import { IND, fmt, fmtU, esc, latest, ylab, nameOf, S, levelOf } from './core';
import { showTip, hideTip } from './charts';

/** Hover tooltips for any element with data-tip (HTML) inside root. */
export function bindTips(root: HTMLElement) {
  root.addEventListener('mousemove', e => {
    const t = (e.target as HTMLElement).closest<HTMLElement>('[data-tip]');
    if (t && root.contains(t)) showTip(e as MouseEvent, t.dataset.tip!); else hideTip();
  });
  root.addEventListener('mouseleave', hideTip);
}
const tip = (html: string) => `data-tip="${esc(html)}"`;

export type ScoreRow = { label: string; sub?: string; score: number | null; cls: string; right: string; tipHtml?: string; badge?: string; prev?: number | null; prevLabel?: string };
/** Lollipop rows on a 0-100 scale with reference lines (for example at 50 and 65). With prev, a hollow ring marks the earlier score and an arrow shows the move. */
export function scoreBars(rows: ScoreRow[], marks: { at: number; label: string }[] = []) {
  return `<div class="sbars">${rows.map(r => `<div class="sbar" ${r.tipHtml ? tip(r.tipHtml) : ''}>
    <div class="sl"><b>${esc(r.label)}</b>${r.sub ? `<span class="note">${esc(r.sub)}</span>` : ''}</div>
    <div class="st">${marks.map(m => `<i class="mk" style="left:${m.at}%" title="${esc(m.label)}"></i>`).join('')}${r.score == null ? '<span class="note" style="padding-left:6px">no data</span>' : r.prev != null ? move(r.prev, r.score, r.cls, r.prevLabel) : `<span class="sf ${r.cls}" style="width:${Math.max(1.5, Math.min(100, r.score))}%"></span>`}</div>
    <div class="sv">${r.right}${r.badge ? ' ' + r.badge : ''}</div></div>`).join('')}
    ${marks.length ? `<div class="sbar axis"><div></div><div class="st">${marks.map(m => `<span style="left:${m.at}%">${esc(m.label)}</span>`).join('')}</div><div></div></div>` : ''}</div>`;
}

function move(a: number, b: number, cls: string, lab = 'Earlier') {
  const lo = Math.max(0, Math.min(a, b)), hi = Math.min(100, Math.max(a, b));
  return `<span class="mv ${b >= a ? 'up' : 'down'}" style="left:${lo}%;width:${hi - lo}%"></span><span class="pv" style="left:${Math.min(100, Math.max(0, a))}%" title="${esc(lab)}: ${fmt(a)}"></span><span class="dot ${cls}" style="left:${Math.min(100, Math.max(0, b))}%"></span>`;
}

/** Radar chart on a 0-100 scale; one polygon per series (at most 3), legend underneath. */
export function radar(axes: string[], series: { name: string; color: string; vals: (number | null)[]; dashed?: boolean }[], size = 360, min = 0) {
  const c = size / 2, R = c - 70, n = axes.length;
  const ang = (i: number) => -Math.PI / 2 + (2 * Math.PI * i) / n;
  const sc = (v: number) => Math.max(0, (v - min) / (100 - min));
  const pt = (i: number, v: number) => [c + Math.cos(ang(i)) * R * sc(v), c + Math.sin(ang(i)) * R * sc(v)];
  let g = [20, 40, 60, 75, 90, 100].filter(t => t > min).map(t => `<polygon points="${axes.map((_, i) => pt(i, t).join(',')).join(' ')}" fill="none" stroke="var(--line)" stroke-width="${t === 60 || t === 90 ? 1.2 : 0.7}"/>`).join('');
  g += [40, 60, 75, 90].map(t => `<text x="${c + 3}" y="${c - R * sc(t) + 3}" font-size="9" fill="var(--muted)">${t}</text>`).join('');
  g += axes.map((a, i) => { const [x, y] = pt(i, 100); const [lx, ly] = pt(i, 118); const anchor = Math.abs(lx - c) < 8 ? 'middle' : lx > c ? 'start' : 'end';
    return `<line x1="${c}" y1="${c}" x2="${x}" y2="${y}" stroke="var(--line)"/><text x="${lx}" y="${ly + 4}" text-anchor="${anchor}" font-size="11" fill="var(--ink)">${esc(a)}</text>`; }).join('');
  for (const s of series) {
    const p = s.vals.map((v, i) => (v == null ? null : pt(i, v)));
    const poly = p.map((q, i) => (q || pt(i, min)).join(',')).join(' ');
    g += `<polygon points="${poly}" fill="${s.dashed ? 'none' : s.color}" fill-opacity="0.12" stroke="${s.color}" stroke-width="2" ${s.dashed ? 'stroke-dasharray="5 4"' : ''}/>`;
    g += p.map((q, i) => q ? `<circle cx="${q[0]}" cy="${q[1]}" r="4" fill="${s.color}" stroke="var(--surface)" stroke-width="2"><title>${esc(s.name)}, ${esc(axes[i])}: ${fmt(s.vals[i]!)}</title></circle>` : '').join('');
  }
  const leg = series.map(s => `<span><i style="background:${s.color}${s.dashed ? ';opacity:.6' : ''}"></i>${esc(s.name)}</span>`).join('');
  return `<svg viewBox="-60 0 ${size + 120} ${size}" style="max-width:${size + 160}px;width:100%" role="img" aria-label="Radar chart">${g}</svg><div class="legend">${leg}</div>`;
}

export type MRow = { label: string; weight: number; rate: number | null; cls: string; dim: string; tipHtml: string };
/** Marimekko: width = weight, height = deprivation rate, so area = weighted contribution. */
export function marimekko(rows: MRow[], w = 760, h = 260) {
  const m = { l: 40, r: 8, t: 10, b: 64 }; const iw = w - m.l - m.r, ih = h - m.t - m.b;
  const tot = rows.reduce((a, r) => a + r.weight, 0); const y = d3.scaleLinear().domain([0, 100]).range([ih, 0]);
  let x = 0; let g = [0, 25, 50, 75, 100].map(t => `<line x1="${m.l}" x2="${w - m.r}" y1="${m.t + y(t)}" y2="${m.t + y(t)}" stroke="var(--line)"/><text x="${m.l - 6}" y="${m.t + y(t) + 4}" text-anchor="end" font-size="10" fill="var(--muted)">${t}%</text>`).join('');
  let lastDim = '';
  for (const r of rows) {
    const bw = iw * r.weight / tot; const x0 = m.l + x;
    if (r.dim !== lastDim) { g += `<line x1="${x0}" x2="${x0}" y1="${m.t}" y2="${m.t + ih + 48}" stroke="var(--muted)" stroke-dasharray="2 3"/><text x="${x0 + 4}" y="${m.t + ih + 58}" font-size="11" font-weight="700" fill="var(--ink)">${esc(r.dim)}</text>`; lastDim = r.dim; }
    if (r.rate == null) g += `<rect x="${x0 + 1}" y="${m.t}" width="${Math.max(0, bw - 2)}" height="${ih}" fill="url(#hatch)" ${tip(r.tipHtml)}/>`;
    else g += `<rect x="${x0 + 1}" y="${m.t + y(r.rate)}" width="${Math.max(0, bw - 2)}" height="${ih - y(r.rate)}" rx="3" class="mm ${r.cls}" ${tip(r.tipHtml)}/>`;
    if (bw > 26) g += `<text x="${x0 + bw / 2}" y="${m.t + ih + 14}" text-anchor="middle" font-size="10" fill="var(--muted)">${esc(r.label.length > Math.floor(bw / 6) ? r.label.slice(0, Math.max(3, Math.floor(bw / 6) - 1)) + '…' : r.label)}</text>`;
    x += bw;
  }
  return `<svg viewBox="0 0 ${w} ${h}" role="img" aria-label="Deprivation by indicator, width is weight"><defs><pattern id="hatch" width="6" height="6" patternTransform="rotate(45)" patternUnits="userSpaceOnUse"><line x1="0" y1="0" x2="0" y2="6" stroke="var(--line)" stroke-width="2"/></pattern></defs>${g}</svg>`;
}

/** Where a place sits: every peer as a small dot, similar places ringed, the place as a large dot. */
export function dotStrip(ind: string, pid: string, peers: string[], opts: { w?: number; target?: number } = {}) {
  const I = IND(ind); const me = latest(ind, pid); if (!me) return '';
  const src = levelOf(pid) === 'd' ? S.dd[ind] || {} : (S.sub[pid.slice(0, 2)] || {})[ind] || {};
  const all: number[] = []; for (const p in src) { const v = src[p][me.y]; if (v != null) all.push(v); }
  const pv = peers.map(p => ({ p, v: latest(ind, p)?.v })).filter(q => q.v != null) as { p: string; v: number }[];
  const w = opts.w || 520, h = 62, m = { l: 10, r: 10 };
  const ext = d3.extent([...all, me.v, ...pv.map(q => q.v), ...(opts.target != null ? [opts.target] : [])]) as [number, number];
  const x = d3.scaleLinear().domain(ext[0] === ext[1] ? [ext[0] - 1, ext[1] + 1] : ext).range([m.l, w - m.r]);
  const jit = (i: number) => 22 + ((i * 7919) % 13) - 6;
  let g = `<line x1="${m.l}" x2="${w - m.r}" y1="22" y2="22" stroke="var(--line)"/>`;
  g += all.map((v, i) => `<circle cx="${x(v)}" cy="${jit(i)}" r="2" fill="var(--qn)"/>`).join('');
  if (opts.target != null) g += `<line x1="${x(opts.target)}" x2="${x(opts.target)}" y1="6" y2="38" stroke="var(--good)" stroke-width="2"/><text x="${x(opts.target)}" y="54" text-anchor="middle" font-size="10" fill="var(--good)">target ${fmt(opts.target, I.unit)}</text>`;
  g += pv.map(q => `<circle cx="${x(q.v)}" cy="22" r="5" fill="none" stroke="var(--c2)" stroke-width="2"><title>${esc(nameOf(q.p))}: ${fmtU(q.v, I.unit)}</title></circle>`).join('');
  g += `<circle cx="${x(me.v)}" cy="22" r="7" fill="var(--accent)" stroke="var(--surface)" stroke-width="2"><title>${esc(nameOf(pid))}: ${fmtU(me.v, I.unit)}</title></circle>`;
  g += `<text x="${m.l}" y="54" font-size="10" fill="var(--muted)">${fmt(ext[0], I.unit)}</text><text x="${w - m.r}" y="54" text-anchor="end" font-size="10" fill="var(--muted)">${fmt(ext[1], I.unit)}</text>`;
  return `<svg viewBox="0 0 ${w} ${h}" role="img" aria-label="${esc(I.label)}: this place among peers">${g}</svg>
    <div class="legend"><span><i style="background:var(--accent)"></i>${esc(nameOf(pid))}</span><span><i style="background:none;border:2px solid var(--c2)"></i>Similar places</span><span><i style="background:var(--qn)"></i>All ${levelOf(pid) === 'd' ? 'districts' : 'blocks in the state'} (${ylab(me.y, ind)})</span></div>`;
}

/** Small scatter of an indicator against the outcome across all districts, the place highlighted. */
export function scatterMini(ind: string, outcome: string, pid: string, w = 300, h = 200) {
  const A = S.dd[ind] || {}, B = S.dd[outcome] || {}; const I = IND(ind), O = IND(outcome);
  const last = (s: Record<string, number>) => { const k = Object.keys(s).sort(); return s[k[k.length - 1]]; };
  const pts: [number, number, string][] = [];
  for (const p in A) if (B[p]) { const a = last(A[p]), b = last(B[p]); if (a != null && b != null) pts.push([a, b, p]); }
  if (pts.length < 30) return '';
  const m = { l: 40, r: 8, t: 8, b: 30 };
  const x = d3.scaleLinear().domain(d3.extent(pts, d => d[0]) as [number, number]).nice().range([m.l, w - m.r]);
  const y = d3.scaleLinear().domain(d3.extent(pts, d => d[1]) as [number, number]).nice().range([h - m.b, m.t]);
  const dpid = levelOf(pid) === 'd' ? pid : pid.slice(0, 6);
  let g = x.ticks(4).map(t => `<text x="${x(t)}" y="${h - 16}" text-anchor="middle" font-size="9" fill="var(--muted)">${fmt(t, I.unit)}</text>`).join('')
    + y.ticks(4).map(t => `<line x1="${m.l}" x2="${w - m.r}" y1="${y(t)}" y2="${y(t)}" stroke="var(--line)"/><text x="${m.l - 4}" y="${y(t) + 3}" text-anchor="end" font-size="9" fill="var(--muted)">${fmt(t, O.unit)}</text>`).join('');
  g += pts.map(d => `<circle cx="${x(d[0])}" cy="${y(d[1])}" r="2" fill="var(--q3)" fill-opacity=".5"/>`).join('');
  const me = pts.find(d => d[2] === dpid);
  if (me) g += `<circle cx="${x(me[0])}" cy="${y(me[1])}" r="6" fill="var(--accent)" stroke="var(--surface)" stroke-width="2"><title>${esc(nameOf(dpid))}</title></circle>`;
  g += `<text x="${(m.l + w - m.r) / 2}" y="${h - 2}" text-anchor="middle" font-size="10" fill="var(--ink)">${esc(I.label.slice(0, 48))}</text>`;
  return `<svg viewBox="0 0 ${w} ${h}" role="img" aria-label="${esc(I.label)} against ${esc(O.label)}, all districts"><title>Each dot is a district. Vertical: ${esc(O.label)}</title>${g}</svg><p class="note">Each dot is a district (latest year). Up: ${esc(O.label)}.</p>`;
}
