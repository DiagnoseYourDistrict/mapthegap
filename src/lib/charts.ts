// Map and chart drawing shared by the pages (D3).
import * as d3 from 'd3';
import { IND, css, fmt, fmtU, ylab, esc, type Series } from './core';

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
  g += xtShow.map(t => `<text x="${x(t)}" y="${h - 8}" text-anchor="middle">${ylab(t, ind)}</text>`).join('');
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
