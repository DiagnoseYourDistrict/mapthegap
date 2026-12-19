// District Diagnostic Report: builds a printable, multi-page report for one place from the
// indicators and sectors a visitor picks. Everything here is plain HTML and inline SVG so the
// browser's "Save as PDF" reproduces it exactly. Figures come only from the site's data files;
// every section ends with the sources it used.
import * as d3 from 'd3';
import {
  S, IND, THEMES, levelOf, nameOf, parentOf, stateName, getJSON, latest, signal, band, BAND_LABEL,
  pool, peerMedian, fmt, fmtU, ylab, esc, url, placeUrl, SCH, type Ind, type Signal, type Band, type Series,
} from './core';
import { FRAMEWORKS } from './frameworks';
import { flaggedBranches, matchSolutions, TREES, STRENGTH, CSR, ST_LABEL, ST_CLS, type St } from './engine';

// Order of sectors in the report: human development first, then panchayats, then the economy.
export const REPORT_SECTORS = ['Education', 'Health', 'Nutrition', 'Panchayats', 'Jobs and livelihoods', 'Industry and enterprise', 'Agriculture and livestock', 'Infrastructure', 'Growth'];
/** Indicators left out unless the reader adds them: sources that are not government publications. */
export const OFF_BY_DEFAULT = new Set(['pm25']);

export type ReportOpts = {
  pid: string;              // district (SS-DDD) or block (SS-DDD-BBBBB), Census 2011 ids
  sectors: string[];        // in REPORT_SECTORS order
  inds: Set<string>;        // indicators to include
  gp?: string;              // optional gram panchayat LGD code (PAI)
  gpName?: string;          // its name, for the cover
  parts: { trends: boolean; frameworks: boolean; solutions: boolean };
};

// Fixed light palette so the PDF looks the same whatever the screen theme.
const C = {
  ink: '#1a1a2e', muted: '#5b6876', line: '#dde5da', soft: '#eef4ec', accent: '#138808', gold: '#e3a72f', navy: '#0f6e0a',
  bad: '#b8382f', badSoft: '#fbe9e7', warn: '#9a6200', warnSoft: '#fbf0dc', good: '#2f7d4f', goodSoft: '#e5f3ea', mid: '#8a97a3',
  state: '#6a4fa3', india: '#5b6876',
};
const BAND_COL: Record<Band, string> = { b: '#d64535', w: '#e8912d', n: '#6b7785', g: '#2a9a62', x: '#b9c3cc' };
/** Gradient pairs (light end, deep end) for each band, and the brand accent. */
const GRAD: Record<string, [string, string]> = { b: ['#ff8a7a', '#c8322a'], w: ['#ffc56b', '#e07a1f'], n: ['#c3cbd3', '#5b6b7a'], g: ['#6fdba2', '#1f8a55'], x: ['#dfe5ea', '#b9c3cc'], a: ['#4cb84a', '#138808'] };
/** One set of shared SVG gradients for the whole report (ids are document-wide). */
const DEFS = `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>${Object.entries(GRAD).map(([k, [a, b]]) =>
  `<linearGradient id="gh-${k}" x1="0" x2="1" y1="0" y2="0"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>`
  + `<linearGradient id="gv-${k}" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="${b}" stop-opacity=".32"/><stop offset="1" stop-color="${a}" stop-opacity="0"/></linearGradient>`).join('')}</defs></svg>`;

// ---------- statistics ----------
type Row = {
  i: Ind; pid: string; viaDistrict: boolean; v: number; y: string; first: { y: string; v: number } | null;
  sg: Signal | null; b: Band; stMed: number | null; inMed: number | null; lo: number; hi: number;
};
const median = (a: number[]) => { if (!a.length) return null; const s = [...a].sort((x, y) => x - y); const k = s.length; return k % 2 ? s[(k - 1) / 2] : (s[k / 2 - 1] + s[k / 2]) / 2; };
const quant = (a: number[], p: number) => { const s = [...a].sort((x, y) => x - y); return d3.quantileSorted(s, p) ?? s[0]; };

/** State peers for the latest year of a place: districts of the state, or blocks of the state. */
function statePool(ind: string, pid: string, yr: string) {
  if (levelOf(pid) === 's') return pool(ind, 's', yr, pid.slice(0, 2));
  const m = S.dd[ind] || {}; const out: number[] = []; const st = pid.slice(0, 2);
  for (const p in m) if (p.startsWith(st + '-') && m[p][yr] != null) out.push(m[p][yr]);
  return out;
}
/** Which unit carries the value: blocks fall back to their district for district-only indicators. */
const unitFor = (i: Ind, pid: string) => (levelOf(pid) === 's' && i.level === 'd' ? pid.split('-').slice(0, 2).join('-') : pid);

function rowFor(i: Ind, pid: string): Row | null {
  const u = unitFor(i, pid); const l = latest(i.id, u); if (!l || l.v == null) return null;
  const sg = i.dir ? signal(i.id, u) : null;
  const P = pool(i.id, 'd', l.y, ''); const SP = statePool(i.id, u, l.y);
  const peers = levelOf(u) === 'd' ? P : SP;
  const lo = peers.length ? quant(peers, 0.05) : l.v; const hi = peers.length ? quant(peers, 0.95) : l.v;
  return { i, pid: u, viaDistrict: u !== pid, v: l.v, y: l.y, first: l.first, sg, b: i.dir ? band(sg) : 'x', stMed: median(SP), inMed: median(P), lo, hi };
}

export function buildRows(o: ReportOpts) {
  const by = new Map<string, Row[]>();
  for (const t of o.sectors) {
    const rows: Row[] = [];
    for (const i of S.meta.indicators) if (i.theme === t && o.inds.has(i.id)) { const r = rowFor(i, o.pid); if (r) rows.push(r); }
    by.set(t, rows);
  }
  return by;
}

// ---------- small charts (inline SVG) ----------
/** Position strip: middle 90% of peers, with state median, India median and this place. */
function strip(r: Row, w = 120) {
  const h = 26, pad = 6;
  const vals = [r.lo, r.hi, r.v, r.stMed ?? r.v, r.inMed ?? r.v];
  let a = Math.min(...vals), b = Math.max(...vals); if (a === b) { a -= 1; b += 1; }
  const x = d3.scaleLinear().domain([a, b]).range([pad, w - pad]);
  const flip = r.i.dir < 0; // draw "worse" on the left for every indicator
  const X = (v: number) => (flip ? w - x(v) : x(v));
  const x0 = Math.min(X(r.lo), X(r.hi)), x1 = Math.max(X(r.lo), X(r.hi));
  const g = r.i.dir ? `<defs><linearGradient id="g${r.i.id}"><stop offset="0" stop-color="${C.badSoft}"/><stop offset=".5" stop-color="${C.soft}"/><stop offset="1" stop-color="${C.goodSoft}"/></linearGradient></defs>` : '';
  return `<svg class="strip" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" aria-hidden="true">${g}
    <rect x="${x0}" y="9" width="${Math.max(2, x1 - x0)}" height="8" rx="4" fill="${r.i.dir ? `url(#g${r.i.id})` : C.soft}" stroke="${C.line}"/>
    ${r.inMed != null ? `<line x1="${X(r.inMed)}" x2="${X(r.inMed)}" y1="5" y2="21" stroke="${C.india}" stroke-width="1.5"/>` : ''}
    ${r.stMed != null ? `<path d="M${X(r.stMed) - 4} 3 h8 l-4 5z" fill="${C.state}"/>` : ''}
    <circle cx="${X(r.v)}" cy="13" r="5.5" fill="${BAND_COL[r.b]}" stroke="#fff" stroke-width="1.5"/></svg>`;
}

function trendChart(ind: string, pid: string, w = 330, h = 170) {
  const I = IND(ind); const u = unitFor(I, pid);
  const s = S.dd[ind] && levelOf(u) === 'd' ? S.dd[ind][u] : (S.sub[u.slice(0, 2)]?.[ind] || {})[u];
  if (!s || Object.keys(s).length < 2) return '';
  const st: Series = {}; const yrs = Object.keys(s);
  for (const y of yrs) { const m = median(statePool(ind, u, y)); if (m != null) st[y] = m; }
  const ind_ = levelOf(u) === 'd' ? peerMedian(ind, u) : {} as Series; const inM: Series = {};
  for (const y of yrs) if (ind_[y] != null) inM[y] = ind_[y];
  const lines = [{ n: nameOf(u), c: C.accent, s, d: false }, { n: stateName(u) + ' median', c: C.state, s: st, d: true }, { n: 'India median', c: C.india, s: inM, d: true }];
  const m = { l: 40, r: 10, t: 24, b: 24 };
  const pts = lines.flatMap(l => Object.entries(l.s).map(([y, v]) => [+y, v] as [number, number]));
  const xs = [...new Set(pts.map(p => p[0]))].sort((a, b) => a - b);
  const x = d3.scalePoint<number>().domain(xs).range([m.l + 14, w - m.r - 14]);
  const ext = d3.extent(pts, p => p[1]) as [number, number]; const pad = (ext[1] - ext[0]) * 0.15 || 1;
  const y = d3.scaleLinear().domain([Math.max(0, ext[0] - pad), ext[1] + pad]).nice(4).range([h - m.b, m.t]);
  let g = y.ticks(4).map(t => `<line x1="${m.l}" x2="${w - m.r}" y1="${y(t)}" y2="${y(t)}" stroke="${C.line}" stroke-dasharray="1 3"/><text x="${m.l - 5}" y="${y(t) + 3.5}" text-anchor="end">${fmt(t, I.unit)}</text>`).join('');
  g += xs.map(t => `<text x="${x(t)}" y="${h - 7}" text-anchor="middle">${ylab(t, ind)}</text>`).join('');
  for (const l of [...lines].reverse()) {
    const d = Object.entries(l.s).map(([yy, v]) => [+yy, v] as [number, number]).sort((a, b) => a[0] - b[0]); if (!d.length) continue;
    const ln = d3.line<[number, number]>().x(q => x(q[0])!).y(q => y(q[1])).curve(d3.curveMonotoneX);
    if (!l.d) g += `<path d="${d3.area<[number, number]>().x(q => x(q[0])!).y0(h - m.b).y1(q => y(q[1])).curve(d3.curveMonotoneX)(d)}" fill="url(#gv-a)"/>`;
    g += `<path d="${ln(d)}" fill="none" stroke="${l.d ? l.c : 'url(#gh-a)'}" stroke-width="${l.d ? 1.4 : 3}" stroke-linecap="round" ${l.d ? 'stroke-dasharray="4 3" stroke-opacity=".8"' : ''}/>`;
    g += d.map(q => l.d ? `<circle cx="${x(q[0])}" cy="${y(q[1])}" r="2" fill="${l.c}"/>` : `<circle cx="${x(q[0])}" cy="${y(q[1])}" r="4" fill="#fff" stroke="${C.accent}" stroke-width="2"/>`).join('');
    if (!l.d) { const q = d[d.length - 1]; const t = fmtU(q[1], I.unit); const tw = t.length * 5.6 + 10;
      g += `<circle cx="${x(q[0])}" cy="${y(q[1])}" r="8" fill="${C.accent}" fill-opacity=".18"/><rect x="${x(q[0]) - tw / 2}" y="${y(q[1]) - 22}" width="${tw}" height="14" rx="7" fill="${C.navy}"/><text x="${x(q[0])}" y="${y(q[1]) - 12}" text-anchor="middle" class="lab" style="fill:#fff">${t}</text>`; }
  }
  return `<figure class="tchart"><figcaption><b>${esc(I.label)}</b><span>${esc(I.unit)}${u !== pid ? ' · district figure' : ''}</span></figcaption>
    <svg viewBox="0 0 ${w} ${h}" role="img" aria-label="${esc(I.label)} over time">${g}</svg>
    <div class="key"><span><i style="background:${C.accent}"></i>${esc(nameOf(u))}</span><span><i class="d" style="border-color:${C.state}"></i>${esc(stateName(u))} median</span>${Object.keys(inM).length ? `<span><i class="d" style="border-color:${C.india}"></i>India median</span>` : ''}</div></figure>`;
}

async function locator(pid: string) {
  try {
    const gd = await getJSON('geo_districts.json'); const st = pid.slice(0, 2); const did = pid.split('-').slice(0, 2).join('-');
    const fs = gd.features.filter((f: any) => f.properties.pc11_state_id === st); if (!fs.length) return '';
    const W = 260, H = 260; const proj = d3.geoMercator().fitExtent([[6, 6], [W - 6, H - 6]], { type: 'FeatureCollection', features: fs } as any); const path = d3.geoPath(proj);
    return `<svg class="loc" viewBox="0 0 ${W} ${H}" role="img" aria-label="Location of ${esc(nameOf(did))} in ${esc(stateName(pid))}">${fs.map((f: any) =>
      `<path d="${path(f)}" fill="${f.properties.id === did ? C.gold : 'rgba(255,255,255,.14)'}" stroke="${f.properties.id === did ? '#fff' : 'rgba(255,255,255,.35)'}" stroke-width="${f.properties.id === did ? 1.4 : .6}"/>`).join('')}</svg>`;
  } catch { return ''; }
}

// ---------- text helpers ----------
const pct = (s: Signal | null) => (s ? Math.round(s.share * 100) : null);
const peerTxt = (r: Row) => (levelOf(r.pid) === 'd' ? 'districts in India' : 'blocks in ' + stateName(r.pid));
function posTxt(r: Row) {
  if (!r.sg) return r.i.dir ? 'Too few peers to rank' : 'Context indicator (no better or worse direction)';
  const p = pct(r.sg)!; return p >= 50 ? `${p}% of ${peerTxt(r)} do better` : `Better than ${100 - p}% of ${peerTxt(r)}`;
}
function change(r: Row) {
  if (!r.first || r.first.y === r.y) return '<span class="ch na">—</span>';
  const d = r.v - r.first.v; const good = r.i.dir === 0 ? null : (d > 0) === (r.i.dir > 0);
  const u = r.i.unit === '%' || r.i.unit === '% of villages' ? ' pts' : '';
  const cls = Math.abs(d) < 1e-9 || good == null ? 'flat' : good ? 'up' : 'down';
  return `<span class="ch ${cls}">${d > 0 ? '▲' : d < 0 ? '▼' : '■'} ${d > 0 ? '+' : ''}${fmt(d, r.i.unit === 'Rs' ? 'Rs' : '')}${u}<small>since ${esc(ylab(r.first.y, r.i.id))}</small></span>`;
}
const chipB = (b: Band) => `<span class="rchip ${b}">${b === 'x' ? 'Context' : BAND_LABEL[b]}</span>`;
const srcIds = (rows: Row[]) => [...new Set(rows.map(r => r.i.source_id))];

// ---------- sections ----------
function sectorSummary(rows: Row[]) {
  const ranked = rows.filter(r => r.sg);
  const n = { b: 0, w: 0, n: 0, g: 0 } as Record<string, number>; for (const r of ranked) n[r.b]++;
  return { ranked, n };
}
function stackBar(n: Record<string, number>, total: number, w = 110) {
  if (!total) return '<span class="muted">No ranked indicators</span>';
  let x = 0; const parts = (['b', 'w', 'n', 'g'] as Band[]).map(b => { const ww = (n[b] / total) * w; const s = ww ? `<rect x="${x}" y="0" width="${ww}" height="12" fill="url(#gh-${b})"/>` : ''; x += ww; return s; }).join('');
  return `<svg viewBox="0 0 ${w} 12" width="${w}" height="12" class="stack" aria-hidden="true">${parts}</svg>`;
}

function headline(t: string, rows: Row[], place: string) {
  const { ranked, n } = sectorSummary(rows);
  if (!ranked.length) return `${place} has ${rows.length} context indicator${rows.length === 1 ? '' : 's'} in ${t.toLowerCase()} but none that can be ranked against peers.`;
  const worst = ranked.filter(r => r.b === 'b').sort((a, b) => b.sg!.share - a.sg!.share);
  const best = ranked.filter(r => r.b === 'g').sort((a, b) => a.sg!.share - b.sg!.share);
  let s = `${n.b} of ${ranked.length} ranked indicators are in the worst fifth of peers and ${n.g} in the best fifth.`;
  if (worst.length) s += ` The largest gap${worst.length > 1 ? 's are' : ' is'} ${worst.slice(0, 2).map(r => r.i.label.toLowerCase() + ' (' + fmtU(r.v, r.i.unit) + ')').join(' and ')}.`;
  else if (n.w) s += ` No indicator is in the worst fifth, but ${n.w} sit below most peers.`;
  if (best.length) s += ` A strength to build on: ${best[0].i.label.toLowerCase()} (${fmtU(best[0].v, best[0].i.unit)}).`;
  return s;
}

function indicatorTable(rows: Row[], blockMode: boolean) {
  const groups = new Map<string, Row[]>();
  for (const r of rows) { const g = r.i.group || 'Other'; (groups.get(g) || groups.set(g, []).get(g)!).push(r); }
  let h = `<table class="itab ind"><colgroup><col style="width:31%"><col style="width:10%"><col style="width:11%"><col style="width:9%"><col style="width:9%"><col style="width:21%"><col style="width:9%"></colgroup><thead><tr><th>Indicator</th><th class="num">Value</th><th class="num">Change</th><th class="num">State median</th><th class="num">India median</th><th>Position among peers <small>(worse ← → better)</small></th><th>Rank</th></tr></thead><tbody>`;
  for (const [g, rs] of groups) {
    h += `<tr class="grp"><td colspan="7">${esc(g)}</td></tr>`;
    for (const r of rs) {
      h += `<tr><td><b>${esc(r.i.label)}</b><small>${esc(ylab(r.y, r.i.id))} · ${esc(r.i.unit)}${blockMode && r.viaDistrict ? ' · district figure' : ''}</small></td>
        <td class="num v">${fmtU(r.v, r.i.unit)}</td><td class="num">${change(r)}</td>
        <td class="num">${fmtU(r.stMed, r.i.unit)}</td><td class="num">${fmtU(r.inMed, r.i.unit)}</td>
        <td>${strip(r)}<small class="pos">${esc(posTxt(r))}</small></td><td>${chipB(r.b)}</td></tr>`;
    }
  }
  return h + '</tbody></table>';
}

function sourcesLine(ids: string[]) {
  const names = ids.map(id => S.sources.find(s => s.source_id === id && s.status === 'in_site') || S.sources.find(s => s.source_id === id)).filter(Boolean)
    .map(s => `${s!.name} (${s!.publisher}, ${s!.years})`);
  return names.length ? `<p class="src"><b>Sources:</b> ${names.map(esc).join('; ')}. Full references in the Data sources section.</p>` : '';
}

const PAI_THEMES = ['Poverty-free and better livelihoods', 'Healthy', 'Child-friendly', 'Water-sufficient', 'Clean and green', 'Self-sufficient infrastructure', 'Socially just and secure', 'Good governance', 'Women-friendly'];
const PAI_GRADES: [number, string, string][] = [[90, 'Achiever', '#138808'], [75, 'Front Runner', '#8fcc8a'], [60, 'Performer', '#d8cfb8'], [40, 'Aspirant', '#e39a6a'], [0, 'Beginner', '#b8452f']];
const pgrade = (v: number) => PAI_GRADES.find(g => v >= g[0])!;

/** Panchayat section: PAI theme bars against state and India, grade mix, best and weakest GPs, and the chosen GP. */
async function paiSection(pid: string, gp?: string) {
  let ix: any; try { ix = await getJSON('pai/index.json'); } catch { return ''; }
  const did = pid.split('-').slice(0, 2).join('-');
  const ds = ix.districts.filter((d: any) => d.pc11 === did); if (!ds.length) return '';
  const ys = Object.keys(ix.years).sort(); const yr = ys[ys.length - 1]; const yi = ys.indexOf(yr);
  let out = '';
  for (const d of ds) {
    const a = d.avg?.[yr]; if (!a) continue;
    const sa = ix.states[d.s]?.avg?.[yr]; const ia = ix.india?.[yr];
    let file: any = null; try { file = await getJSON(`pai/d_${d.lgd}.json`); } catch { /* ignore */ }
    const W = 520, rowH = 22, m = { l: 190, r: 40 }, H = rowH * 9 + 22;
    const x = d3.scaleLinear().domain([0, 100]).range([m.l, W - m.r]);
    let bars = [0, 25, 50, 75, 100].map(t => `<line x1="${x(t)}" x2="${x(t)}" y1="0" y2="${H - 18}" stroke="${C.line}"/><text x="${x(t)}" y="${H - 5}" text-anchor="middle">${t}</text>`).join('');
    PAI_THEMES.forEach((t, k) => {
      const yy = k * rowH + 4; const v = a[k + 1];
      const cy = yy + 8.5; const iv = ia ? ia[k + 1] : null;
      bars += `<text x="${m.l - 8}" y="${yy + 12}" text-anchor="end" class="lab2">${esc(t)}</text><line x1="${x(0)}" x2="${x(100)}" y1="${cy}" y2="${cy}" stroke="${C.line}" stroke-width="1.5"/>`
        + (iv != null ? `<line x1="${x(Math.min(v, iv))}" x2="${x(Math.max(v, iv))}" y1="${cy}" y2="${cy}" stroke="${v >= iv ? C.good : C.bad}" stroke-width="5" stroke-linecap="round" opacity=".4"/><line x1="${x(iv)}" x2="${x(iv)}" y1="${yy}" y2="${yy + 17}" stroke="${C.ink}" stroke-width="1.5"/>` : '')
        + (sa ? `<path d="M${x(sa[k + 1]) - 4} ${yy - 1} h8 l-4 5z" fill="${C.state}"/>` : '')
        + `<circle cx="${x(v)}" cy="${cy}" r="5.5" fill="${pgrade(v)[2]}" stroke="${C.ink}" stroke-width=".7"/>`
        + `<text x="${W - m.r + 6}" y="${yy + 12.5}" class="lab">${fmt(v)}</text>`;
    });
    // grade mix and GP lists
    let gradeHtml = '', gpHtml = '', gpCard = '';
    if (file) {
      const gps = (file.gps as any[]).map(g => ({ code: g[0], n: g[1], b: file.blocks[g[2]] || '', s: g[3 + yi] as number[] | null })).filter(g => g.s && g.s[0] != null);
      const cnt = PAI_GRADES.map(gr => gps.filter(g => pgrade(g.s![0])[1] === gr[1]).length); const tot = gps.length;
      let xx = 0; const gw = 520;
      gradeHtml = `<svg viewBox="0 0 ${gw} 18" class="gmix" aria-hidden="true">${[...PAI_GRADES].reverse().map((gr, k) => { const c = cnt[PAI_GRADES.length - 1 - k]; const ww = tot ? (c / tot) * gw : 0; const s = ww ? `<rect x="${xx}" y="0" width="${ww}" height="18" fill="${gr[2]}"/>` : ''; xx += ww; return s; }).join('')}</svg>
        <div class="key">${[...PAI_GRADES].reverse().map((gr, k) => `<span><i style="background:${gr[2]}"></i>${gr[1]}: ${cnt[PAI_GRADES.length - 1 - k]}</span>`).join('')}</div>`;
      const sorted = [...gps].sort((p, q) => q.s![0] - p.s![0]);
      const li = (g: any) => `<li><b>${esc(g.n)}</b> <span class="muted">${esc(g.b)}</span><span class="num">${fmt(g.s[0])}</span></li>`;
      gpHtml = `<div class="two"><div><h4>Highest-scoring gram panchayats</h4><ol class="gpl">${sorted.slice(0, 5).map(li).join('')}</ol></div><div><h4>Lowest-scoring gram panchayats</h4><ol class="gpl">${sorted.slice(-5).reverse().map(li).join('')}</ol></div></div>`;
      const sel = gp ? gps.find(g => g.code === gp) : null;
      if (sel) {
        gpCard = `<div class="gpcard"><h4>Focus: ${esc(sel.n)} gram panchayat <span class="muted">(${esc(sel.b)} block, LGD ${esc(sel.code)})</span></h4>
          <p>Score <b>${fmt(sel.s![0])}</b>, grade <b>${pgrade(sel.s![0])[1]}</b>, rank ${sorted.indexOf(sel) + 1} of ${sorted.length} in ${esc(d.n)}. District average ${fmt(a[0])}.</p>
          <table class="itab small"><thead><tr><th>Theme</th><th class="num">GP</th><th class="num">District average</th><th class="num">Gap</th></tr></thead><tbody>${PAI_THEMES.map((t, k) => {
            const gv = sel.s![k + 1]; const dv = a[k + 1]; const df = gv - dv;
            return `<tr><td>${esc(t)}</td><td class="num v">${fmt(gv)}</td><td class="num">${fmt(dv)}</td><td class="num"><span class="ch ${df >= 0 ? 'up' : 'down'}">${df >= 0 ? '+' : ''}${fmt(df)}</span></td></tr>`;
          }).join('')}</tbody></table></div>`;
      }
    }
    out += `<div class="paiblock"><h3>${esc(d.n)} (today's district) · ${esc(ix.years[yr])}</h3>
      <div class="tiles4"><div><b>${a[12].toLocaleString('en-IN')}</b><span>gram panchayats scored</span></div><div><b>${fmt(a[0])}</b><span>average PAI score (0-100)${sa ? `; ${esc(ix.states[d.s].n)} ${fmt(sa[0])}` : ''}</span></div>
      <div><b>${fmt(a[10])}%</b><span>score 75+ (Front Runner or Achiever)</span></div><div><b>${fmt(a[11])}%</b><span>score below 60 (Aspirant or Beginner)</span></div></div>
      <figure class="paibars"><figcaption><b>Average score on the nine themes</b><span>Dot: this district (colour = grade) · band: gap to India · <i class="tri" style="color:${C.state}">▼</i> state average · <i class="tick"></i> India average</span></figcaption><svg viewBox="0 0 ${W} ${H}">${bars}</svg></figure>
      ${gradeHtml ? `<h4>Gram panchayats by grade</h4>${gradeHtml}` : ''}${gpHtml}${gpCard}</div>`;
  }
  return out;
}

function lifeCycle(pid: string, inds: Set<string>) {
  const fw = FRAMEWORKS.find(f => f.id === 'lifecycle'); if (!fw?.stages) return '';
  return `<div class="life">${fw.stages.map(st => {
    const rs = st.inds.filter(i => S.meta.indicators.some(x => x.id === i)).map(i => rowFor(IND(i), pid)).filter((r): r is Row => !!r && !!r.sg);
    const worst = rs.sort((a, b) => b.sg!.share - a.sg!.share)[0];
    const b: Band = worst ? worst.b : 'x';
    return `<div class="stage ${b}"><span class="sn">${esc(st.name)}</span>${worst ? `<b>${chipB(b)}</b><span>Weakest: ${esc(worst.i.label)} (${fmtU(worst.v, worst.i.unit)}, ${esc(ylab(worst.y, worst.i.id))})</span>` : '<span class="muted">No data for this place</span>'}</div>`;
  }).join('')}</div>`;
}

const ST_COL: Record<St, string> = { r: C.bad, a: '#d98a2b', n: C.mid, g: C.good, x: '#b9c3cc' };
function bindingSection(pid: string) {
  let fl: ReturnType<typeof flaggedBranches>; try { fl = flaggedBranches(pid); } catch (e) { console.error(e); return ''; }
  const label = (i: string) => S.meta.indicators.find(x => x.id === i)?.label || i;
  return `<div class="bind">${TREES.map(T => {
    const rs = fl.filter(f => f.tree.id === T.id).sort((a, b) => (a.st === b.st ? 0 : a.st === 'r' ? -1 : 1));
    return `<div class="btree"><h4>${esc(T.name)}</h4>${rs.length ? rs.map(f => `<div class="bnode"><span class="rchip ${ST_CLS[f.st]}" style="border-left:4px solid ${ST_COL[f.st]}">${esc(ST_LABEL[f.st])}</span><b>${esc(f.node.label)}</b>${f.inds.length ? `<span>${f.inds.map(i => esc(label(i))).join(' · ')}</span>` : ''}</div>`).join('')
      : '<p class="muted">No branch flagged red or amber.</p>'}</div>`;
  }).join('')}</div>`;
}
function mpiCard(pid: string) {
  const did = pid.split('-').slice(0, 2).join('-');
  const get = (id: string) => (S.dd[id] || {})[did] || null;
  const h = get('mpi_h'), a = get('mpi_a'), m = get('mpi'); if (!h && !m) return '';
  const last = (s: Series | null) => { if (!s) return null; const ys = Object.keys(s).sort(); return { y: ys[ys.length - 1], v: s[ys[ys.length - 1]], f: ys.length > 1 ? s[ys[0]] : null }; };
  const H = last(h), A = last(a), M = last(m);
  const r = rowFor(IND('mpi_h'), did);
  return `<div class="tiles4">${H ? `<div><b>${fmt(H.v)}%</b><span>people multidimensionally poor (${esc(ylab(H.y, 'mpi_h'))})${H.f != null ? `; ${fmt(H.f)}% in ${esc(ylab('2016', 'mpi_h'))}` : ''}</span></div>` : ''}
    ${A ? `<div><b>${fmt(A.v)}%</b><span>average intensity among the poor</span></div>` : ''}
    ${M ? `<div><b>${M.v.toFixed(3)}</b><span>MPI score (H × A)</span></div>` : ''}
    ${r ? `<div><b>${chipB(r.b)}</b><span>${esc(posTxt(r))}${r.stMed != null ? `; state median ${fmt(r.stMed)}%` : ''}</span></div>` : ''}</div>`;
}
function evidenceSolutions(gaps: Row[], pid: string) {
  let fl: ReturnType<typeof flaggedBranches> = []; try { fl = flaggedBranches(pid); } catch { /* engine unavailable */ }
  const inds = [...new Set([...gaps.map(r => r.i.id), ...fl.flatMap(f => f.inds)])];
  const sols = matchSolutions(inds, fl.map(f => f.node.id), 8);
  if (!sols.length) return '';
  const lab = (i: string) => S.meta.indicators.find(x => x.id === i)?.label || i;
  return `<h3>Evidence-backed options</h3><p class="lead">Matched to this place's gaps and its red and amber binding-constraint branches, best match first. Each lists the government scheme that funds it and a published study.</p>
  <div class="sols">${sols.map(x => `<div class="sol"><div class="sh"><b>${esc(x.title)}</b><span class="ev ${esc(x.strength)}">${esc(x.strength)} evidence</span></div>
    <p>${esc(x.what)}</p>
    <p class="sm"><b>Addresses:</b> ${x.inds.filter(i => inds.includes(i)).map(i => esc(lab(i))).join(' · ') || esc(x.sector)}</p>
    <p class="sm"><b>Schemes:</b> ${x.schemes.map(sc => `${esc(sc.name)} (${esc(sc.ministry)})`).join('; ')}</p>
    ${x.evidence.slice(0, 1).map(e => `<p class="sm"><b>Evidence:</b> ${esc(e.finding)} <i>${esc(e.cite)}</i>${e.url ? ` <a href="${esc(e.url)}">${esc(e.url)}</a>` : ''}</p>`).join('')}
    ${x.caution ? `<p class="sm muted"><b>Caution:</b> ${esc(x.caution)}</p>` : ''}
    ${(x.csr || []).length ? `<p class="sm muted">CSR: ${(x.csr as string[]).map(c => esc(CSR[c] || c)).join('; ')}</p>` : ''}</div>`).join('')}</div>
  <p class="src"><b>Evidence strength:</b> ${Object.values(STRENGTH).map(esc).join(' · ')}</p>`;
}

function solutions(gaps: Row[]) {
  const withProg = gaps.filter(r => SCH[r.i.id]?.length);
  if (!withProg.length) return '<p>No gap in the selected indicators is linked to a central programme.</p>';
  const byProg = new Map<string, Row[]>();
  for (const r of withProg) for (const p of SCH[r.i.id]) (byProg.get(p) || byProg.set(p, []).get(p)!).push(r);
  const progs = [...byProg].sort((a, b) => b[1].length - a[1].length || Math.max(...b[1].map(r => r.sg!.share)) - Math.max(...a[1].map(r => r.sg!.share)));
  return `<table class="itab sol"><thead><tr><th>Priority gap</th><th class="num">Value</th><th>Rank</th><th>Central programmes to review</th></tr></thead><tbody>${withProg.slice(0, 14).map(r =>
    `<tr><td><b>${esc(r.i.label)}</b><small>${esc(r.i.theme)} · ${esc(ylab(r.y, r.i.id))}</small></td><td class="num v">${fmtU(r.v, r.i.unit)}</td><td>${chipB(r.b)}</td><td>${SCH[r.i.id].map(p => `<span class="prog">${esc(p)}</span>`).join(' ')}</td></tr>`).join('')}</tbody></table>
    <h4>Programmes that address more than one gap</h4>
    <div class="progs">${progs.filter(p => p[1].length > 1).slice(0, 8).map(([p, rs]) => `<div><b>${esc(p)}</b><span>${rs.map(r => esc(r.i.label)).join(' · ')}</span></div>`).join('') || '<p class="muted">Each programme here addresses a single gap.</p>'}</div>`;
}

function sourcesSection(ids: string[], pid: string) {
  const did = pid.split('-').slice(0, 2).join('-'); const pdf = S.meta.districts[did]?.pdf;
  const rows = ids.map(id => S.sources.find(s => s.source_id === id && s.status === 'in_site') || S.sources.find(s => s.source_id === id)).filter(Boolean);
  const geo = ['boundaries', 'lgd'].map(id => S.sources.find(s => s.source_id === id)).filter(Boolean);
  const all = [...rows, ...geo];
  return `<ol class="refs">${all.map(s => `<li><b>${esc(s!.name)}</b>. ${esc(s!.publisher)}. ${esc(s!.years)}. <a href="${esc(s!.original_url)}">${esc(s!.original_url)}</a>${s!.via ? ` (accessed via ${esc(s!.via)}${s!.via_url ? `, <a href="${esc(s!.via_url)}">${esc(s!.via_url)}</a>` : ''})` : ''}. Licence: ${esc(s!.licence || 'see source')}.${s!.download_date ? ` Downloaded ${esc(s!.download_date)}.` : ''}</li>`).join('')}
    ${pdf && ids.includes('nfhs') ? `<li><b>NFHS-5 district fact sheet for ${esc(nameOf(did))}</b> (the original document behind every NFHS figure in this report): <a href="${esc(pdf)}">${esc(pdf)}</a>.</li>` : ''}
    <li><b>Harmonised boundaries and long-run series</b>: SHRUG 2.2, Development Data Lab, used to map Census and Economic Census figures to 2011 units. <a href="https://www.devdatalab.org/shrug_download/">https://www.devdatalab.org/shrug_download/</a>.</li></ol>`;
}


// ---------- dashboard (one-page visual summary) ----------
/** Small line icons, 24x24, stroked in currentColor. */
const ICON: Record<string, string> = {
  Education: '<path d="M3 8l9-4 9 4-9 4-9-4z"/><path d="M7 10v5c0 1.5 2.5 3 5 3s5-1.5 5-3v-5"/><path d="M21 8v6"/>',
  Health: '<path d="M12 20s-7-4.4-7-10a4 4 0 017-2.6A4 4 0 0119 10c0 5.6-7 10-7 10z"/><path d="M9 11h6M12 8v6"/>',
  Nutrition: '<path d="M4 11h16a8 8 0 01-16 0z"/><path d="M9 7c0-2 1-3 3-3M14 8c1-2 2.5-3 4-3"/>',
  Panchayats: '<path d="M3 10l9-6 9 6"/><path d="M5 10v9h14v-9"/><path d="M10 19v-5h4v5"/>',
  'Jobs and livelihoods': '<rect x="3" y="8" width="18" height="12" rx="2"/><path d="M9 8V5h6v3M3 13h18"/>',
  'Industry and enterprise': '<path d="M3 20V10l5 3V10l5 3V6h4l1 14z"/><path d="M3 20h18"/>',
  'Agriculture and livestock': '<path d="M12 21V10"/><path d="M12 13c-4 0-6-3-6-7 4 0 6 3 6 7zM12 11c0-4 2-7 6-7 0 4-2 7-6 7z"/>',
  Infrastructure: '<path d="M4 21L9 3M20 21L15 3M12 5v2M12 11v2M12 17v2"/>',
  Growth: '<path d="M4 18l5-6 4 3 7-9"/><path d="M15 6h5v5"/>',
  people: '<circle cx="9" cy="8" r="3"/><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6"/><circle cx="17" cy="9" r="2.3"/><path d="M16 14c2.8 0 5 2.2 5 5"/>',
  gap: '<path d="M12 4l9 16H3z"/><path d="M12 10v4M12 17v.5"/>',
  star: '<path d="M12 3l2.7 5.6 6.1.8-4.5 4.2 1.1 6.1L12 16.8 6.6 19.7l1.1-6.1L3.2 9.4l6.1-.8z"/>',
};
const icon = (k: string, c = 'currentColor', s = 18) => `<svg class="ico" viewBox="0 0 24 24" width="${s}" height="${s}" fill="none" stroke="${c}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON[k] || ICON.Growth}</svg>`;
/** Share of peers this place does better than, 0-100 (100 = best). */
const beat = (r: Row) => Math.round((1 - r.sg!.share) * 100);

/** Headline outcomes shown as tiles when the place has data for them. */
const KPI: [string, string][] = [['lit', 'Education'], ['h42', 'Health'], ['h73', 'Nutrition'], ['mpi_h', 'Jobs and livelihoods'], ['wpr', 'Jobs and livelihoods'], ['h9', 'Infrastructure']];

function donut(n: Record<string, number>, total: number) {
  const R = 46, r = 30, cx = 50, cy = 50; let a0 = -Math.PI / 2; let s = '';
  if (total) for (const b of ['b', 'w', 'n', 'g'] as Band[]) {
    if (!n[b]) continue; const a1 = a0 + (n[b] / total) * Math.PI * 2;
    s += `<path d="${d3.arc()({ innerRadius: r, outerRadius: R, startAngle: a0 + Math.PI / 2, endAngle: a1 + Math.PI / 2, padAngle: total > 1 ? 0.02 : 0 } as any)}" transform="translate(${cx},${cy})" fill="url(#gh-${b})"/>`;
    a0 = a1;
  }
  return `<svg viewBox="0 0 100 100" width="100" height="100" aria-hidden="true">${s || `<circle cx="${cx}" cy="${cy}" r="${(R + r) / 2}" fill="none" stroke="${C.line}" stroke-width="${R - r}"/>`}
    <text x="${cx}" y="${cy + 2}" text-anchor="middle" class="dn">${total}</text><text x="${cx}" y="${cy + 15}" text-anchor="middle" class="dl">ranked</text></svg>`;
}

/** Horizontal bars, 0-100: share of peers this place does better than, one bar per row. */
function beatBars(items: { label: string; sub?: string; v: number; b: Band; val?: string }[], w = 330, labW = 150, rowH = 24, maxc = 28) {
  const top = 4, H = items.length * rowH + top + 16;
  const x = d3.scaleLinear().domain([0, 100]).range([labW, w - 30]);
  let g = [0, 50, 100].map(t => `<text x="${x(t)}" y="${H - 3}" text-anchor="middle">${t}</text>`).join('');
  items.forEach((it, k) => {
    const y = top + k * rowH;
    g += `<text x="${labW - 6}" y="${y + (it.sub ? 9 : 13)}" text-anchor="end" class="bl">${esc(trunc(it.label, maxc))}</text>`
      + (it.sub ? `<text x="${labW - 6}" y="${y + 19}" text-anchor="end" class="bs">${esc(trunc(it.sub, maxc + 6))}</text>` : '')
      + `<rect x="${x(0)}" y="${y + 4.5}" width="${x(100) - x(0)}" height="12" rx="6" fill="#eef3f6"/>`
      + `<rect x="${x(0)}" y="${y + 4.5}" width="${Math.max(12, x(it.v) - x(0))}" height="12" rx="6" fill="url(#gh-${it.b})"/>`
      + `<text x="${x(100) + 6}" y="${y + 14}" class="bv" style="fill:${BAND_COL[it.b]}">${it.val ?? it.v}</text>`;
  });
  g += `<line x1="${x(50)}" x2="${x(50)}" y1="${top - 2}" y2="${H - 14}" stroke="#fff" stroke-width="1.5"/><line x1="${x(50)}" x2="${x(50)}" y1="${top - 2}" y2="${H - 14}" stroke="${C.navy}" stroke-opacity=".35" stroke-dasharray="2 2"/>`;
  return `<svg viewBox="0 0 ${w} ${H}" class="bbars" role="img">${g}</svg>`;
}
const trunc = (s: string, n: number) => (s.length > n ? s.slice(0, n - 1).trimEnd() + '…' : s);

function dashboard(o: ReportOpts, by: Map<string, Row[]>, all: Row[], gaps: Row[], strengths: Row[], place: string, state: string, isBlock: boolean, secHead: string) {
  const ranked = all.filter(r => r.sg);
  const n = { b: 0, w: 0, n: 0, g: 0 } as Record<string, number>; for (const r of ranked) n[r.b]++;
  const kpis = KPI.map(([id, t]) => { const I = S.meta.indicators.find(i => i.id === id); const r = I ? rowFor(I, o.pid) : null; return r ? { r, t } : null; }).filter(Boolean).slice(0, 6) as { r: Row; t: string }[];
  const ring = (r: Row) => { if (!r.sg) return ''; const v = beat(r); const R = 17, L = 2 * Math.PI * R;
    return `<svg class="ring" viewBox="0 0 44 44" width="40" height="40" aria-hidden="true"><circle cx="22" cy="22" r="${R}" fill="none" stroke="#fff" stroke-opacity=".9" stroke-width="5"/><circle cx="22" cy="22" r="${R}" fill="none" stroke="url(#gh-${r.b})" stroke-width="5" stroke-linecap="round" stroke-dasharray="${(v / 100) * L} ${L}" transform="rotate(-90 22 22)"/><text x="22" y="26" text-anchor="middle">${v}</text></svg>`; };
  const tiles = kpis.map(({ r, t }) => `<div class="kpi ${r.b}">${ring(r)}<div class="kh">${icon(t, BAND_COL[r.b], 16)}<span>${esc(trunc(r.i.label, 36))}</span></div>
    <div class="kv"><b>${fmtU(r.v, r.i.unit)}</b>${chipB(r.b)}</div>
    <small>${r.stMed != null ? `State ${fmtU(r.stMed, r.i.unit)}` : ''}${r.inMed != null ? ` · India ${fmtU(r.inMed, r.i.unit)}` : ''} · ${esc(ylab(r.y, r.i.id))}${r.viaDistrict ? ' · district figure' : ''}</small></div>`).join('');
  // sector score: median share of peers beaten across the sector's ranked indicators
  const secs = o.sectors.map(t => { const rs = (by.get(t) || []).filter(r => r.sg); const v = rs.length ? Math.round(median(rs.map(beat))!) : null;
    const c = { b: 0, w: 0, n: 0, g: 0 } as Record<string, number>; for (const r of rs) c[r.b]++;
    const worst = [...rs].sort((a, b) => b.sg!.share - a.sg!.share)[0];
    return { t, rs, v, c, worst, b: v == null ? 'x' as Band : band({ share: 1 - v / 100 } as Signal) }; });
  const scoreBars = beatBars(secs.filter(s => s.v != null).map(s => ({ label: `${s.t} (${s.rs.length})`, v: s.v!, b: s.b })), 340, 168, 18, 32);
  const gapBars = beatBars(gaps.slice(0, 6).map(r => ({ label: r.i.label, sub: `${fmtU(r.v, r.i.unit)} · ${r.i.theme}`, v: beat(r), b: r.b })), 340, 175, 22, 30);
  const strBars = beatBars(strengths.slice(0, 6).map(r => ({ label: r.i.label, sub: `${fmtU(r.v, r.i.unit)} · ${r.i.theme}`, v: beat(r), b: r.b })), 340, 175, 22, 30);
  const cards = secs.map(s => `<div class="scard"><div class="sch">${icon(s.t, C.accent, 18)}<b>${esc(s.t)}</b>${s.v != null ? `<span class="sv ${s.b}">${s.v}</span>` : ''}</div>
    ${s.rs.length ? stackBar(s.c, s.rs.length, 150).replace('<svg ', '<svg preserveAspectRatio="none" ') : '<span class="muted">No ranked indicators</span>'}
    ${s.worst ? `<span class="sw">Weakest: <b>${esc(trunc(s.worst.i.label, 34))}</b> ${fmtU(s.worst.v, s.worst.i.unit)}</span>` : ''}</div>`).join('');
  const legend = `<div class="key">${(['b', 'w', 'n', 'g'] as Band[]).map(b => `<span><i style="background:${BAND_COL[b]};height:8px"></i>${BAND_LABEL[b]}: ${n[b]}</span>`).join('')}</div>`;
  return `<section class="rpage dash"><h2>${secHead}</h2>
    <p class="lead">${esc(place)}${isBlock ? '' : ', ' + esc(state)} against all ${isBlock ? 'blocks in ' + esc(state) : 'districts in India'}. Scores show the share of peers this place does better than, from 0 (last) to 100 (first); 50 is the middle.</p>
    ${tiles ? `<div class="kpis">${tiles}</div>` : ''}
    <div class="dgrid"><div class="dcard dmix"><h4>All ranked indicators</h4><div class="dmixb">${donut(n, ranked.length)}${legend}</div>
      <p class="fine dsum">${n.b + n.w} of ${ranked.length} sit below most peers; ${n.g} are in the best fifth.</p></div>
      <div class="dcard"><h4>Sector scores <span class="muted">(median score; indicators in brackets)</span></h4>${scoreBars}</div></div>
    <div class="dgrid"><div class="dcard"><h4>${icon('gap', C.bad, 15)} Biggest gaps</h4>${gaps.length ? gapBars : '<p class="muted">No indicator is in the bottom two-fifths of peers.</p>'}</div>
      <div class="dcard"><h4>${icon('star', C.good, 15)} Strengths to build on</h4>${strengths.length ? strBars : '<p class="muted">No indicator is in the best fifth of peers.</p>'}</div></div>
    <h3>Sector by sector</h3><div class="scards">${cards}</div>
  </section>`;
}

/** Sector chart: every ranked indicator as a bar of the share of peers this place beats, worst first. */
function sectorChart(rs: Row[], place: string) {
  const r2 = rs.filter(r => r.sg).sort((a, b) => b.sg!.share - a.sg!.share);
  if (r2.length < 2) return '';
  return `<figure class="schart"><figcaption><b>Where ${esc(place)} stands on each indicator</b><span>Share of peers it does better than (0 = last, 100 = first). Dashed line: the middle.</span></figcaption>
    ${beatBars(r2.map(r => ({ label: r.i.label, sub: `${fmtU(r.v, r.i.unit)} · ${ylab(r.y, r.i.id)}`, v: beat(r), b: r.b })), 680, 300, 22, 56)}</figure>`;
}

// ---------- the report ----------
export async function buildReport(o: ReportOpts) {
  const pid = o.pid; const isBlock = levelOf(pid) === 's'; const did = pid.split('-').slice(0, 2).join('-');
  const place = nameOf(pid); const state = stateName(pid);
  const by = buildRows(o);
  const all = [...by.values()].flat();
  const gaps = all.filter(r => r.sg && r.sg.share >= 0.6).sort((a, b) => b.sg!.share - a.sg!.share);
  const strengths = all.filter(r => r.sg && r.sg.share <= 0.2).sort((a, b) => a.sg!.share - b.sg!.share);
  const today = new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
  const ctx = (id: string) => { const I = S.meta.indicators.find(i => i.id === id); if (!I) return null; const r = rowFor(I, pid); return r; };
  const popR = ctx('pop'), urbR = ctx('urban'), scR = ctx('sc'), stR = ctx('st'), sexR = ctx('sexr');
  const map = await locator(pid);
  const srcUsed = [...new Set([...srcIds(all), 'pca'])];
  const reportUrl = location.origin + url('report/') + location.search;
  let n = 0; const sec = (t: string) => `<span class="secno">${String(++n).padStart(2, '0')}</span>${esc(t)}`;

  // Cover
  let h = DEFS + `<section class="rpage cover">
    <div class="cv-top"><div class="brand"><svg viewBox="0 0 48 48" aria-hidden="true"><defs><linearGradient id="di-tri-r" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#e07b00"/><stop offset=".5" stop-color="#138808"/><stop offset="1" stop-color="#1a3a8f"/></linearGradient></defs><rect x="1" y="1" width="46" height="46" rx="12" fill="url(#di-tri-r)"/><text x="24" y="31.5" text-anchor="middle" fill="#fff" font-family="DM Sans, Arial, sans-serif" font-weight="700" font-size="20">DI</text></svg><span><span>District <em>Insights</em></span><small>Our District. Our Data. Our Decisions.</small></span></div><span class="cv-date">${esc(today)}</span></div>
    <div class="cv-main"><div><p class="eyebrow">${isBlock ? 'Block' : 'District'} Diagnostic Report</p><h1>${esc(place)}</h1>
      <p class="cv-sub">${isBlock ? esc(nameOf(did)) + ' district, ' : ''}${esc(state)}</p>
      <p class="cv-scope">Sectors: ${o.sectors.map(esc).join(' · ')}</p>
      ${o.gp ? `<p class="cv-scope">Gram panchayat focus: ${o.gpName ? esc(o.gpName) + ', ' : ''}LGD ${esc(o.gp)}</p>` : ''}</div>${map}</div>
    <div class="cv-facts">
      ${popR ? `<div><b>${fmt(popR.v, 'people')}</b><span>people (Census ${esc(popR.y)})</span></div>` : ''}
      ${urbR ? `<div><b>${fmtU(urbR.v, '%')}</b><span>live in towns (${esc(urbR.y)})</span></div>` : ''}
      ${scR ? `<div><b>${fmtU(scR.v, '%')}</b><span>Scheduled Castes</span></div>` : ''}
      ${stR ? `<div><b>${fmtU(stR.v, '%')}</b><span>Scheduled Tribes</span></div>` : ''}
      ${sexR ? `<div><b>${fmt(sexR.v)}</b><span>women per 1,000 men</span></div>` : ''}
    </div>
    <div class="cv-foot"><p><b>${all.length}</b> indicators · <b>${gaps.length}</b> gaps flagged · <b>${strengths.length}</b> strengths · <b>${srcUsed.length}</b> official sources</p>
      <p class="fine">Built from published government data. Every figure is cited in the Data sources section. Figures use Census 2011 boundaries. Live version: ${esc(location.origin + url('report/') + '?place=' + pid)}</p></div>
  </section>`;

  // At a glance: one-page visual dashboard
  h += dashboard(o, by, all, gaps, strengths, place, state, isBlock, sec('At a glance'));

  // Sector sections
  let howto = `<div class="howto"><h4>How to read the table</h4><p>${strip({ i: { id: 'demo', dir: 1 } as Ind, v: 62, lo: 30, hi: 90, stMed: 55, inMed: 58, b: 'w' } as Row, 120)} The bar spans the middle 90% of peers, from worse (left) to better (right) for every indicator. <b style="color:${C.state}">▼</b> state median, <b>|</b> India median, ● this place, coloured by its rank. Change compares the latest round with the earliest one shown; green is an improvement.</p></div>`;
  for (const t of o.sectors) {
    const rs = by.get(t) || [];
    if (t === 'Panchayats') {
      const p = await paiSection(pid, o.gp);
      h += `<section class="rpage"><h2>${sec('Panchayats')}</h2><p class="lead">${esc(headline(t, rs, place))} Scores come from the Panchayat Advancement Index of the Ministry of Panchayati Raj, the only source used at gram panchayat level.</p>
        ${rs.length ? indicatorTable(rs, isBlock) : ''}${p || '<p class="muted">No Panchayat Advancement Index scores are matched to this place.</p>'}${sourcesLine(['pai'])}</section>`;
      continue;
    }
    if (!rs.length) { h += `<section class="rpage"><h2>${sec(t)}</h2><p class="muted">No selected indicator has data for this place.</p></section>`; continue; }
    let trends = '';
    if (o.parts.trends) {
      const cand = rs.filter(r => r.first).sort((a, b) => (b.sg?.share ?? -1) - (a.sg?.share ?? -1));
      const pick = [...cand.filter(r => Object.keys(seriesLen(r)).length >= 3), ...cand].filter((r, k, a) => a.findIndex(z => z.i.id === r.i.id) === k).slice(0, 4);
      const charts = pick.map(r => trendChart(r.i.id, pid)).filter(Boolean);
      if (charts.length) trends = `<h3>Trends</h3><div class="trends">${charts.join('')}</div>`;
    }
    h += `<section class="rpage"><h2>${sec(t)}</h2><p class="lead">${esc(headline(t, rs, place))}</p>${sectorChart(rs, place)}${howto}${indicatorTable(rs, isBlock)}${trends}${sourcesLine(srcIds(rs))}</section>`; howto = '';
  }

  // Frameworks
  if (o.parts.frameworks) {
    const mpi = mpiCard(pid);
    h += `<section class="rpage"><h2>${sec('Framework findings')}</h2>
      <h3>Binding constraints</h3><p class="lead">Four growth-diagnostics trees (livelihoods, education, health and nutrition, women's work). A branch is <b>likely binding</b> when its indicators lag similar places and India and move with the outcome; <b>watch</b> when the signal is partial. Only red and amber branches are listed.</p>${bindingSection(pid)}
      ${mpi ? `<h3>Multidimensional poverty (NITI Aayog)</h3><p class="lead">Official district figures from NITI Aayog's National Multidimensional Poverty Index, which counts deprivations in health, education and living standards (Alkire-Foster method).${isBlock ? ' District figure.' : ''}</p>${mpi}` : ''}
      <h3>Life-cycle view</h3><p class="lead">Indicators ordered from before birth to working age. Each stage takes the colour of its weakest indicator.</p>${lifeCycle(pid, o.inds)}
      <div class="howto"><h4>More frameworks</h4><p>SDG and Aspirational Districts targets, the Panchayat Advancement Index, theory of change and structural change are on the Frameworks page for this place: ${esc(location.origin + url('frameworks/') + '?place=' + pid)}</p></div>
      <p class="src">Rules: District Insights framework rule files (binding constraints after Hausmann, Rodrik and Velasco, 2005). A flag is a signal for local inquiry, not a verdict on causes.${mpi ? ' MPI: NITI Aayog, National Multidimensional Poverty Index: A Progress Review 2023.' : ''}</p></section>`;
  }

  // Solutions
  if (o.parts.solutions) {
    h += `<section class="rpage"><h2>${sec('Recommended solutions')}</h2><p class="lead">Programmes and approaches with published evidence, then every gap with the central programmes linked to it. Use them as a starting list for discussion with the district administration: check state schemes, the District Plan and current coverage before committing resources.</p>${evidenceSolutions(gaps, pid)}<h3>Central programmes for each gap</h3>${solutions(gaps)}
      <p class="src">Programme links and evidence: District Insights Solutions library (scheme pages of the ministries named, and the studies cited on each card).</p></section>`;
  }

  // Sources and method
  h += `<section class="rpage"><h2>${sec('Data sources and method')}</h2>
    <h3>Sources</h3>${sourcesSection(srcUsed, pid)}
    <h3>Method</h3><ul class="meth"><li>${isBlock ? 'Blocks are ranked against the other blocks of their state. Indicators published only for districts show the district figure, marked "district figure".' : 'Districts are ranked against all districts in India.'} Each indicator uses the latest year available for this place, and peers are compared on that same year.</li>
      <li>Worst fifth: 80% or more of peers do better. Below most: 60% to 80%. Best fifth: 20% or fewer do better. State and India medians are the middle values across districts${isBlock ? ' (state median: across blocks)' : ''} for that year.</li>
      <li>Census, Economic Census and village data are mapped to Census 2011 boundaries with SHRUG 2.2. NFHS figures come from the district fact sheets and are matched to 2011 districts; newer districts may share a figure with their parent.</li>
      <li>NFHS figures are survey estimates with sampling error, which is larger for small districts. Treat small differences with care.</li></ul>
    <h3>How to cite this report</h3><p class="cite">District Insights (${new Date().getFullYear()}). ${isBlock ? 'Block' : 'District'} Diagnostic Report: ${esc(place)}, ${esc(state)}. ${esc(reportUrl)} (generated ${esc(today)}).</p>
    <p class="fine"><b>Disclaimer:</b> Data compiled from publicly available sources. Provided as is, without warranty. District Insights and its owners are not responsible for its accuracy or for decisions based on it. Verify figures with the original source before use. Data licence: CC BY-NC-SA 4.0.</p>
    <p class="fine">Online profile: ${esc(location.origin + placeUrl(pid))}</p></section>`;
  return h;
}
function seriesLen(r: Row) {
  const u = r.pid; return (levelOf(u) === 'd' ? S.dd[r.i.id]?.[u] : S.sub[u.slice(0, 2)]?.[r.i.id]?.[u]) || {};
}

export { THEMES, parentOf };
