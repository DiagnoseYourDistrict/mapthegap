// Place search: districts and blocks (Census 2011 names), plus today's LGD names when the
// crosswalk has been built. Results link to the 2011 unit that holds the data.
import { S, loadCore, getJSON, placeUrl, esc, track, type Crosswalk } from './core';

type Item = { id: string; n: string; p: string; k: string; q: string; href: string };
let items: Item[] | null = null;

const norm = (s: string) => s.toLowerCase().normalize('NFKD').replace(/[^\w ]+/g, ' ').replace(/\s+/g, ' ').trim();

async function index() {
  if (items) return items;
  await loadCore();
  const out: Item[] = [];
  for (const [id, { n, p }] of S.places) {
    const k = id.split('-').length === 2 ? 'District' : 'Block';
    out.push({ id, n, p, k, q: norm(n), href: placeUrl(id) });
  }
  try {
    const cw = await getJSON<Crosswalk>('crosswalk.json');
    const seen = new Set(out.map(x => norm(x.n) + '|' + x.k));
    const done = new Set<string>();
    for (const [lvl, code, name, parent, pc11, share] of cw.rows) {
      const k = lvl === 'district' ? 'District' : lvl === 'block' ? 'Block' : lvl === 'gp' ? 'Gram panchayat' : 'Sub-district';
      if (!S.places.has(pc11) || done.has(lvl + code)) continue; // rows come largest share first
      done.add(lvl + code);
      const k11 = lvl === 'district' ? 'District' : 'Block';
      if (seen.has(norm(name) + '|' + k11) && norm(S.places.get(pc11)!.n) === norm(name)) continue; // same as the 2011 unit
      const via = S.places.get(pc11)!.n;
      out.push({ id: pc11, n: name, p: `${parent} · today's ${k.toLowerCase()} · data for ${via} (2011)${share != null && share < 0.995 ? ', which held ' + Math.round(share * 100) + '% of its people' : ''}`,
        k, q: norm(name), href: placeUrl(pc11, `?from=${encodeURIComponent(lvl + ':' + code)}`) });
    }
  } catch { /* crosswalk not built yet */ }
  return (items = out);
}

function rank(list: Item[], q: string) {
  const nq = norm(q); if (!nq) return [];
  const scored: [number, Item][] = [];
  for (const it of list) {
    const i = it.q.indexOf(nq); if (i < 0) continue;
    const kindRank = it.k === 'District' ? 0 : it.k === 'Block' ? 1 : 2;
    scored.push([(i === 0 ? 0 : 10) + kindRank + it.q.length / 100, it]);
  }
  return scored.sort((a, b) => a[0] - b[0]).slice(0, 12).map(x => x[1]);
}

/** Attach search to an input. onPick gets the 2011 id; default opens the place page.
 *  keep, if given, limits results (for example to districts only). */
export function attachSearch(input: HTMLInputElement, onPick?: (id: string, it: Item) => void, keep?: (id: string, it: Item) => boolean) {
  const box = input.parentElement!;
  const ul = document.createElement('ul'); ul.className = 'results'; ul.hidden = true; ul.setAttribute('role', 'listbox');
  ul.id = input.id + '-results'; box.appendChild(ul);
  input.setAttribute('role', 'combobox'); input.setAttribute('aria-autocomplete', 'list'); input.setAttribute('aria-controls', ul.id); input.setAttribute('aria-expanded', 'false');
  let res: Item[] = []; let on = -1;
  const close = () => { ul.hidden = true; input.setAttribute('aria-expanded', 'false'); on = -1; };
  const pick = (it: Item) => {
    track('search_pick', { place: it.id, kind: it.k });
    if (onPick) { onPick(it.id, it); input.value = ''; close(); } else location.href = it.href;
  };
  const render = () => {
    ul.innerHTML = res.length ? res.map((it, k) => `<li role="option" aria-selected="${k === on}"><a href="${it.href}" data-k="${k}" class="${k === on ? 'on' : ''}">${esc(it.n)} <small>${esc(it.k)} · ${esc(it.p)}</small></a></li>`).join('')
      : `<li class="none">No match. Try a district or block name.</li>`;
    ul.hidden = false; input.setAttribute('aria-expanded', 'true');
    ul.querySelectorAll<HTMLAnchorElement>('a').forEach(a => a.onclick = e => { if (onPick) { e.preventDefault(); pick(res[+a.dataset.k!]); } else track('search_pick', { place: res[+a.dataset.k!].id }); });
  };
  input.addEventListener('input', async () => { const all = await index(); res = rank(keep ? all.filter(it => keep(it.id, it)) : all, input.value); on = -1; if (input.value.trim()) render(); else close(); });
  input.addEventListener('focus', () => { index(); });
  input.addEventListener('keydown', e => {
    if (ul.hidden) return;
    if (e.key === 'ArrowDown') { on = Math.min(res.length - 1, on + 1); render(); e.preventDefault(); }
    else if (e.key === 'ArrowUp') { on = Math.max(0, on - 1); render(); e.preventDefault(); }
    else if (e.key === 'Enter') { const it = res[on >= 0 ? on : 0]; if (it) { e.preventDefault(); pick(it); } }
    else if (e.key === 'Escape') close();
  });
  document.addEventListener('click', e => { if (!box.contains(e.target as Node)) close(); });
}
