// "Cite this", CSV download and copy-link controls shown under every chart and table.
import { esc, track } from './core';

export type Row = (string | number | null | undefined)[];

export function toCSV(rows: Row[]) {
  return rows.map(r => r.map(c => {
    const s = c == null ? '' : String(c);
    return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  }).join(',')).join('\n') + '\n';
}
/** Run `fn` now if this browser has signed up; otherwise open the sign-up form and run it after. */
export function requireAccess(what: string, fn: () => void) {
  let ok = false; try { ok = !!localStorage.getItem('mtg_reg'); } catch { ok = true; }
  if (ok) { fn(); return; }
  window.dispatchEvent(new CustomEvent('mtg-gate', { detail: { fn, what } }));
}
export function downloadCSV(filename: string, rows: Row[]) {
  requireAccess('download data', () => saveCSV(filename, rows));
}
function saveCSV(filename: string, rows: Row[]) {
  const blob = new Blob(['﻿' + toCSV(rows)], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = filename.replace(/[^\w.-]+/g, '_');
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  track('download_csv', { file: filename });
}

export function toast(msg: string) {
  const t = document.createElement('div'); t.className = 'toast'; t.setAttribute('role', 'status'); t.textContent = msg;
  document.body.appendChild(t); setTimeout(() => t.remove(), 2200);
}
export function copy(text: string, msg = 'Copied') {
  requireAccess(/citation/i.test(msg) ? 'copy the citation' : 'copy the link', async () => {
    try { await navigator.clipboard.writeText(text); toast(msg); }
    catch { prompt('Copy this:', text); }
  });
}

const today = () => new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
/** Citation line: what the chart shows, its sources, the link to this exact view and the access date. */
export function citation(title: string, sources: string[]) {
  const src = [...new Set(sources)].join('; ');
  return `District Insights (${new Date().getFullYear()}). ${title}. Data: ${src}. ${location.href} (accessed ${today()}).`;
}

/**
 * Render the cite/CSV bar into `el`. `get` is called on click so the CSV always matches the
 * chart as it is drawn at that moment.
 */
export function citeBar(el: HTMLElement, opts: { title: string; sources: string[]; file: string; rows: () => Row[] }) {
  const text = citation(opts.title, opts.sources);
  el.className = 'cite';
  el.innerHTML = `<span class="ct"><b>Cite:</b> ${esc(text)}</span>
    <button type="button" data-a="csv">Download CSV</button>
    <button type="button" data-a="cite">Copy citation</button>
    <button type="button" data-a="link">Copy link</button>`;
  el.querySelector<HTMLButtonElement>('[data-a=csv]')!.onclick = () => downloadCSV(opts.file + '.csv', opts.rows());
  el.querySelector<HTMLButtonElement>('[data-a=cite]')!.onclick = () => { copy(citation(opts.title, opts.sources), 'Citation copied'); track('copy_citation', { chart: opts.file }); };
  el.querySelector<HTMLButtonElement>('[data-a=link]')!.onclick = () => { copy(location.href, 'Link copied'); track('copy_link', { chart: opts.file }); };
}
/** Create a cite bar element after `after` and return it. */
export function addCite(after: Element, opts: Parameters<typeof citeBar>[1]) {
  const el = document.createElement('div'); after.insertAdjacentElement('afterend', el); citeBar(el, opts); return el;
}
