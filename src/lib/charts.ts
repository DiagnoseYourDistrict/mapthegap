// Map and chart drawing shared by the pages (D3).
import * as d3 from 'd3';
import { IND, S, css, fmt, fmtU, ylab, esc, latest, levelOf, peerMedian, seriesOf, signal, type Series } from './core';

// ---------- tooltip ----------
let tipEl: HTMLElement | null = null;
export function showTip(e: MouseEvent, html: string) {
  tipEl ||= document.getElementById('tip');
  if (!tipEl) return;
  tipEl.innerHTML = html; tipEl.hidden = false;
  tipEl.style.left = Math.min(e.clientX + 12, innerWidth - 270) + 'px'; tipEl.style.top = e.clientY + 12 + 'px';
}
export function hideTip() { (tipEl ||= document.getElementById('tip')) && (tipEl!.hidden = true); }

// ---------- colour ----------
export function colorScale(ind: string, vals: number[]) {
  const I = IND(ind);
  if (!vals.length) return () => css('--qn');
  const q = d3.scaleQuantile<number>().domain(vals).range([0, 1, 2, 3, 4]);
  const cols = ['--q0', '--q1', '--q2', '--q3', '--q4'].map(css);
  return (v: number | null | undefined) => v == null ? css('--qn')
    : I.dir === 0 ? d3.interpolateRgb(css('--q2'), css('--q4'))(q(v) / 4) : cols[I.dir > 0 ? q(v) : 4 - q(v)];
}
export function legendHTML(ind: string, vals: number[]) {
  const I = IND(ind);
  if (!vals.length) return '<span>No data for this indicator at this level.</span>';
  const q = d3.scaleQuantile<number>().domain(vals).range([0, 1, 2, 3, 4]).quantiles();
  const edges = [d3.min(vals)!, ...q, d3.max(vals)!];
  return (I.dir === 0 ? '' : `<span>${I.dir > 0 ? 'Lower is worse' : 'Higher is worse'}:</span>`)
    + edges.slice(0, 5).map((e, k) => `<span><i style="background:${I.dir === 0 ? d3.interpolateRgb(css('--q2'), css('--q4'))(k / 4) : css('--q' + (I.dir > 0 ? k : 4 - k))}"></i>${fmt(e, I.unit)}–${fmt(edges[k + 1], I.unit)}</span>`).join('')
    + `<span><i style="background:var(--qn)"></i>No data</span>`;
}

// ---------- choropleth ----------
export type MapOpts = {
  svg: SVGSVGElement; features: any[]; fitTo: any; ghost?: any[]; borders?: any[];
  ind: string; value: (id: string) => { v: number; y: string } | null; name: (f: any) => string;
  selected?: string | null; onClick?: (id: string, f: any) => void; width?: number; height?: number;
};
export function drawChoropleth(o: MapOpts) {
  const W = o.width || 600, H = o.height || 600;
  const svg = d3.select(o.svg); svg.selectAll('*').remove(); hideTip();
  const g = svg.append('g');
  const proj = d3.geoMercator().fitExtent([[10, 10], [W - 10, H - 10]], o.fitTo), path = d3.geoPath(proj);
  const I = IND(o.ind);
  const val = (f: any) => o.value(f.properties.id)?.v ?? null;
  const vals = o.features.map(val).filter((v): v is number => v != null);
  const col = colorScale(o.ind, vals);
  g.selectAll('path.ghost').data(o.ghost || []).join('path').attr('class', 'ghost').attr('d', path as any);
  g.selectAll('path.unit').data(o.features).join('path')
    .attr('class', (d: any) => 'unit' + (o.selected === d.properties.id ? ' sel' : ''))
    .attr('d', path as any).attr('fill', (d: any) => col(val(d)))
    .on('mousemove', (e: MouseEvent, d: any) => {
      const l = o.value(d.properties.id);
      showTip(e, `<b>${esc(o.name(d))}</b><br>${esc(I.label)}: ${l ? fmtU(l.v, I.unit) + ' (' + ylab(l.y, o.ind) + ')' : 'no data'}`);
    })
    .on('mouseleave', hideTip)
    .on('click', (_e: MouseEvent, d: any) => o.onClick?.(d.properties.id, d));
  if (o.borders) g.append('g').selectAll('path').data(o.borders).join('path').attr('class', 'sborder').attr('d', path as any);
  g.selectAll('path.sel').raise();
  return { vals };
}
export function markSelected(svgEl: SVGSVGElement, id: string | null) {
  d3.select(svgEl).selectAll<SVGPathElement, any>('path.unit').classed('sel', d => d.properties.id === id);
  d3.select(svgEl).selectAll('path.sel').raise();
}

// ---------- line chart (small multiple) ----------
export type Line = { key: string; name: string; color: string; s: Series; dashed?: boolean };
export function lineChart(ind: string, lines: Line[], opts: { w?: number; h?: number } = {}) {
  const I = IND(ind); const w = opts.w || 520, h = opts.h || 220, m = { l: 48, r: 12, t: 10, b: 26 };
  const pts = lines.flatMap(x => Object.entries(x.s).map(([y, v]) => [+y, v] as [number, number]));
  if (!pts.length) return '';
  const xs = d3.extent(pts, d => d[0]) as [number, number]; const ys = d3.extent(pts, d => d[1]) as [number, number];
  const pad = (ys[1] - ys[0]) * 0.1 || 1;
  const x = d3.scaleLinear().domain(xs[0] === xs[1] ? [xs[0] - 1, xs[1] + 1] : xs).range([m.l, w - m.r]);
  const y = d3.scaleLinear().domain([Math.max(0, ys[0] - pad), ys[1] + pad]).nice().range([h - m.b, m.t]);
  const xt = [...new Set(pts.map(d => d[0]))].sort((a, b) => a - b);
  const stp = Math.ceil(xt.length / 7);
  const xtShow = xt.length > 8 ? xt.filter((_, i) => i === xt.length - 1 || (i % stp === 0 && xt.length - 1 - i >= stp / 2 + 1)) : xt;
  let g = y.ticks(4).map(t => `<line x1="${m.l}" x2="${w - m.r}" y1="${y(t)}" y2="${y(t)}" stroke="var(--line)"/><text x="${m.l - 6}" y="${y(t) + 4}" text-anchor="end">${fmt(t, I.unit)}</text>`).join('');
  // keep the first and last labels inside the plot (survey rounds such as 2019-21 are wide)
  g += xtShow.map((t, i) => `<text x="${x(t)}" y="${h - 8}" text-anchor="${xtShow.length > 1 && i === 0 && x(t) - m.l < 20 ? 'start' : xtShow.length > 1 && i === xtShow.length - 1 ? 'end' : 'middle'}">${ylab(t, ind)}</text>`).join('');
  for (const ln of lines) {
    const d = Object.entries(ln.s).map(([yy, v]) => [+yy, v] as [number, number]).sort((a, b) => a[0] - b[0]);
    if (!d.length) continue;
    g += `<path d="${d3.line().x(q => x(q[0])).y(q => y(q[1]))(d)}" fill="none" stroke="${ln.color}" stroke-width="${ln.dashed ? 1.6 : 2.2}" ${ln.dashed ? 'stroke-dasharray="5 4"' : ''}/>`
      + d.map(q => `<circle cx="${x(q[0])}" cy="${y(q[1])}" r="${ln.dashed ? 2 : d.length > 12 ? 2 : 3.5}" fill="${ln.color}"><title>${esc(ln.name)}, ${ylab(q[0], ind)}: ${fmtU(q[1], I.unit)}</title></circle>`).join('');
  }
  return `<svg viewBox="0 0 ${w} ${h}" role="img" aria-label="${esc(I.label)} over time">${g}</svg>`;
}
/** Rows for a CSV of the lines in a chart. */
export function lineRows(ind: string, lines: Line[]) {
  const I = IND(ind);
  const rows: (string | number)[][] = [['place', 'indicator_id', 'indicator', 'unit', 'year', 'year_label', 'value', 'source']];
  for (const ln of lines) for (const [y, v] of Object.entries(ln.s).sort()) rows.push([ln.name, ind, I.label, I.unit, y, ylab(y, ind), v, I.source]);
  return rows;
}

// ---------- comparison charts ----------
export type Place = { pid: string; name: string; color: string };
const tipAttr = (html: string) => `data-tip="${esc(html)}"`;

/** Percentile among peers, 0 = worst, 100 = best. Null for context indicators or thin pools. */
export function betterThan(ind: string, pid: string) {
  const s = signal(ind, pid); return s ? { pct: 100 * (1 - s.share), rank: s.rank, n: s.n } : null;
}

/**
 * Profile ladder: one row per indicator, one line per place, x = how many peers it beats.
 * Lines zig-zag down the page, so a place that is strong in one sector and weak in another
 * shows it at a glance, and two places with crossing lines differ where the lines cross.
 */
export function profileLadder(places: Place[], inds: string[]) {
  const rows = inds.filter(id => IND(id)?.dir).map(id => ({ id, I: IND(id), p: places.map(pl => betterThan(id, pl.pid)) })).filter(r => r.p.some(Boolean));
  if (!rows.length || !places.length) return { svg: '', rows };
  const W = 960, m = { l: 310, r: 30, t: 30, b: 30 }, rowH = 26, headH = 22;
  let yCur = m.t; let lastTheme = ''; const ys: number[] = []; const heads: [string, number][] = [];
  for (const r of rows) { if (r.I.theme !== lastTheme) { heads.push([r.I.theme, yCur]); yCur += headH; lastTheme = r.I.theme; } ys.push(yCur + rowH / 2); yCur += rowH; }
  const H = yCur + m.b;
  const x = d3.scaleLinear().domain([0, 100]).range([m.l, W - m.r]);
  let g = `<rect x="${x(0)}" y="${m.t}" width="${x(20) - x(0)}" height="${H - m.t - m.b}" fill="var(--bad-soft)"/><rect x="${x(80)}" y="${m.t}" width="${x(100) - x(80)}" height="${H - m.t - m.b}" fill="var(--good-soft)"/>`;
  g += [0, 20, 40, 60, 80, 100].map(t => `<line x1="${x(t)}" x2="${x(t)}" y1="${m.t}" y2="${H - m.b}" stroke="var(--line)" ${t === 50 ? '' : ''}/><text class="ax" x="${x(t)}" y="${H - m.b + 16}" text-anchor="middle">${t}</text>`).join('');
  g += `<line x1="${x(50)}" x2="${x(50)}" y1="${m.t}" y2="${H - m.b}" stroke="var(--muted)" stroke-dasharray="3 4"/>`;
  g += `<text class="ax" x="${x(10)}" y="${m.t - 10}" text-anchor="middle">Worst fifth</text><text class="ax" x="${x(50)}" y="${m.t - 10}" text-anchor="middle">Middle</text><text class="ax" x="${x(90)}" y="${m.t - 10}" text-anchor="middle">Best fifth</text>`;
  g += heads.map(([t, y]) => `<text class="th" x="12" y="${y + 15}">${esc(t.toUpperCase())}</text><line x1="12" x2="${W - m.r}" y1="${y + 20}" y2="${y + 20}" stroke="var(--line)"/>`).join('');
  g += rows.map((r, k) => `<text class="rl" x="${m.l - 12}" y="${ys[k] + 4}" text-anchor="end">${esc(r.I.label.length > 40 ? r.I.label.slice(0, 39) + '…' : r.I.label)}<title>${esc(r.I.label)}</title></text>`).join('');
  places.forEach((pl, j) => {
    const pts = rows.map((r, k) => (r.p[j] ? [x(r.p[j]!.pct), ys[k]] as [number, number] : null));
    // break the line at a theme header or a missing value
    let d = ''; let pen = false; let th = '';
    rows.forEach((r, k) => { const q = pts[k]; if (!q || r.I.theme !== th) pen = false; th = r.I.theme; if (q) { d += (pen ? 'L' : 'M') + q[0].toFixed(1) + ',' + q[1].toFixed(1); pen = true; } });
    g += `<path d="${d}" fill="none" stroke="${pl.color}" stroke-width="2" stroke-linejoin="round" opacity=".9"/>`;
  });
  places.forEach((pl, j) => rows.forEach((r, k) => {
    const p = r.p[j]; if (!p) return; const l = latest(r.id, pl.pid)!;
    const html = `<b>${esc(pl.name)}</b><br>${esc(r.I.label)}: ${fmtU(l.v, r.I.unit)} (${ylab(l.y, r.id)})<br>Better than ${Math.round(p.pct)}% of ${levelOf(pl.pid) === 'd' ? 'districts in India' : 'blocks in the state'} · rank ${p.rank} of ${p.n}`;
    g += `<g ${tipAttr(html)}><circle cx="${x(p.pct)}" cy="${ys[k]}" r="11" fill="transparent"/><circle cx="${x(p.pct)}" cy="${ys[k]}" r="5" fill="${pl.color}" stroke="var(--surface)" stroke-width="2"/></g>`;
  }));
  g += `<text class="ax" x="${(x(0) + x(100)) / 2}" y="${H - 4}" text-anchor="middle">Share of peers this place does better than (%), latest year</text>`;
  return { svg: `<svg class="ladder" viewBox="0 0 ${W} ${H}" role="img" aria-label="Profile of the compared places across indicators">${g}</svg>`, rows };
}

/**
 * One indicator, several places. With a history: lines over time against the peer median.
 * With one year only: a strip of every peer (grey) with the compared places on top.
 */
export function compareSmall(ind: string, places: Place[]) {
  const I = IND(ind);
  const ser = places.map(p => ({ p, s: seriesOf(ind, p.pid) || {} }));
  const multi = ser.some(x => Object.keys(x.s).length > 1);
  const ref = places.find(p => seriesOf(ind, p.pid));
  if (multi && ref) {
    const peer = levelOf(ref.pid) === 'd' ? 'Median district in India' : `Median block in ${S.meta.states[ref.pid.slice(0, 2)]}`;
    const lines: Line[] = [...ser.filter(x => Object.keys(x.s).length).map(x => ({ key: x.p.pid, name: x.p.name, color: x.p.color, s: x.s })),
      { key: 'peer', name: peer, color: css('--muted'), s: peerMedian(ind, ref.pid), dashed: true }];
    return { kind: 'line' as const, html: lineChart(ind, lines, { w: 360, h: 180 }), lines, peer };
  }
  // strip
  const w = 360, h = 74, m = { l: 12, r: 12 };
  const pts = places.map(p => ({ p, l: latest(ind, p.pid) })).filter(q => q.l) as { p: Place; l: { y: string; v: number } }[];
  if (!pts.length) return { kind: 'none' as const, html: '' };
  const yr = pts[0].l.y; const pool: number[] = [];
  const src = levelOf(pts[0].p.pid) === 'd' ? S.dd[ind] || {} : (S.sub[pts[0].p.pid.slice(0, 2)] || {})[ind] || {};
  for (const k in src) { const v = src[k][yr]; if (v != null) pool.push(v); }
  const ext = d3.extent([...pool, ...pts.map(q => q.l.v)]) as [number, number];
  let x = d3.scaleLinear().domain(ext[0] === ext[1] ? [ext[0] - 1, ext[1] + 1] : ext).range([m.l, w - m.r]);
  if (I.dir < 0) x = x.range([w - m.r, m.l]); // better always to the right
  const jit = (i: number) => 30 + ((i * 7919) % 15) - 7;
  let g = `<line x1="${m.l}" x2="${w - m.r}" y1="30" y2="30" stroke="var(--line)"/>`;
  g += pool.map((v, i) => `<circle cx="${x(v).toFixed(1)}" cy="${jit(i)}" r="1.8" fill="var(--qn)"/>`).join('');
  const md = pool.length >= 5 ? d3.median(pool)! : null;
  if (md != null) g += `<line x1="${x(md)}" x2="${x(md)}" y1="12" y2="48" stroke="var(--ink)" stroke-width="1.5" stroke-dasharray="3 2"/><text class="ax" x="${x(md)}" y="9" text-anchor="middle">median ${fmt(md, I.unit)}</text>`;
  // nudge overlapping places onto two lanes
  const placed: number[] = [];
  pts.sort((a, b) => x(a.l.v) - x(b.l.v)).forEach(q => {
    const cx = x(q.l.v); const lane = placed.some(px => Math.abs(px - cx) < 11) ? 1 : 0; if (!lane) placed.push(cx);
    g += `<g ${tipAttr(`<b>${esc(q.p.name)}</b><br>${esc(I.label)}: ${fmtU(q.l.v, I.unit)} (${ylab(q.l.y, ind)})`)}><circle cx="${cx}" cy="${30 + lane * 12}" r="11" fill="transparent"/><circle cx="${cx}" cy="${30 + lane * 12}" r="6" fill="${q.p.color}" stroke="var(--surface)" stroke-width="2"/></g>`;
  });
  const [lo, hi] = I.dir < 0 ? [ext[1], ext[0]] : ext;
  g += `<text class="ax" x="${m.l}" y="${h - 4}">${fmt(lo, I.unit)}${I.dir ? ' · worse' : ''}</text><text class="ax" x="${w - m.r}" y="${h - 4}" text-anchor="end">${I.dir ? 'better · ' : ''}${fmt(hi, I.unit)}</text>`;
  return { kind: 'strip' as const, html: `<svg viewBox="0 0 ${w} ${h}" role="img" aria-label="${esc(I.label)}: compared places among all ${levelOf(pts[0].p.pid) === 'd' ? 'districts' : 'blocks'}">${g}</svg>`, n: pool.length };
}
