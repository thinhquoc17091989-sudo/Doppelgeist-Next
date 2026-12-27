/** Stats: how much you asked and what came of it, and a search of every request still on record. */
import { $, again, button, el, openWatch } from './common';
import { rail } from './rail';

export type Ask = { id: string; key: string; project: string; title: string; at: number; text: string; files: number; commits: number; open: boolean };
const RANGES: [number, string][] = [[1, 'Today'], [7, '7 days'], [30, '30 days']], PAGE = 40, SVG = 'http://www.w3.org/2000/svg';
const GONE = 'Doppelgeist is not running any more. Open it again from VS Code.';

/** The calendar days before today: 0 is today. */
const daysAgo = (at: number): number => Math.round((new Date().setHours(0, 0, 0, 0) - new Date(at).setHours(0, 0, 0, 0)) / 864e5);
const dayName = (n: number): string => (n === 0 ? 'Today' : n === 1 ? 'Yesterday' : new Date(Date.now() - n * 864e5).toLocaleDateString(undefined, { day: 'numeric', month: 'short' }));
const count = (n: number, one: string): string => `${n} ${one}${n === 1 ? '' : 's'}`;
const sum = (l: Ask[], k: 'files' | 'commits'): number => l.reduce((n, a) => n + a[k], 0);

let asks: Ask[] | null = null, offline = false, range = 7, shown = PAGE;
const open = new Set<string>(), idOf = (a: Ask): string => `${a.id} ${a.at}`;

let toastTimer = 0;
function toast(s: string): void { const t = $('toast'); t.textContent = s; t.hidden = !s; clearTimeout(toastTimer); toastTimer = window.setTimeout(() => { t.hidden = true; }, 6000); }

const table = (head: string[], rows: (string | number)[][]): HTMLElement => el('table', '', el('tr', '', ...head.map((h) => el('th', '', h))), ...rows.map((r) => el('tr', '', ...r.map((v) => el('td', '', String(v))))));
function svg(tag: string, set: Record<string, string | number>, text = ''): SVGElement { const e = document.createElementNS(SVG, tag); for (const [k, v] of Object.entries(set)) e.setAttribute(k, String(v)); if (text) e.textContent = text; return e; }

/** One bar a day, the oldest first. Today alone says nothing, so it shows the week with it. */
function chart(all: Ask[]): void {
  const n = range === 1 ? 7 : range, days = Array.from({ length: n }, (_, i) => n - 1 - i), counts = days.map((d) => all.filter((a) => daysAgo(a.at) === d).length);
  const at = $('chart'), W = Math.max(260, at.clientWidth), H = 150, left = 30, base = H - 18, most = Math.max(1, ...counts), step = (W - left) / days.length, wide = Math.max(2, Math.min(24, step - 2));
  again(at, [days.length, counts, W, dayName(0)], () => {
    const pic = svg('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': 'Requests per day' }), tip = el('div'); tip.id = 'tip'; tip.hidden = true;
    for (const v of new Set([0, Math.round(most / 2), most])) { const y = base - (v / most) * (base - 10); pic.append(svg('line', { x1: left, x2: W, y1: y, y2: y }), svg('text', { x: 0, y: y + 4 }, String(v))); }
    days.forEach((d, i) => {
      const x = left + i * step + (step - wide) / 2, h = (counts[i]! / most) * (base - 10), r = Math.min(4, h, wide / 2), says = `${dayName(d)}: ${count(counts[i]!, 'request')}`;
      if (h) pic.append(svg('path', { class: 'bar', d: `M${x} ${base}V${base - h + r}Q${x} ${base - h} ${x + r} ${base - h}H${x + wide - r}Q${x + wide} ${base - h} ${x + wide} ${base - h + r}V${base}Z` }));
      const over = svg('rect', { class: 'over', x: left + i * step, y: 0, width: step, height: base, tabindex: 0, 'aria-label': says });
      const tell = (): void => { tip.textContent = says; tip.hidden = false; tip.style.left = `${Math.min(W - 60, Math.max(60, x + wide / 2))}px`; tip.style.top = `${Math.max(22, base - h - 4)}px`; };
      over.addEventListener('pointerenter', tell); over.addEventListener('focus', tell);
      over.addEventListener('pointerleave', () => { tip.hidden = true; }); over.addEventListener('blur', () => { tip.hidden = true; });
      pic.append(over);
    });
    pic.append(svg('text', { x: left, y: H - 4 }, dayName(days[0]!)), svg('text', { x: W, y: H - 4, 'text-anchor': 'end' }, 'Today'));
    return [pic, tip];
  });
  again($('days'), [days.length, counts, dayName(0)], () => [table(['Day', 'Requests'], days.map((d, i) => [dayName(d), counts[i]!]).reverse())]);
}

function numbers(): void {
  const all = asks ?? [], l = all.filter((a) => daysAgo(a.at) < range);
  again($('range'), range, () => RANGES.map(([n, name]) => { const b = button(name, () => { range = n; numbers(); }); b.dataset.k = name; b.setAttribute('aria-pressed', String(n === range)); return b; }));
  again($('tiles'), [!asks, l.length, sum(l, 'files'), sum(l, 'commits')], () => ([['Requests', l.length], ['Files edited', sum(l, 'files')], ['Commits', sum(l, 'commits')]] as [string, number][]).map(([name, n]) => el('div', 'tile', el('b', '', asks ? String(n) : '…'), el('span', '', name))));
  chart(all);
  const by = new Map<string, Ask[]>(); for (const a of l) { const g = by.get(a.key); if (g) g.push(a); else by.set(a.key, [a]); }
  const rows = [...by.values()].sort((a, b) => b.length - a.length).map((g) => [g[0]!.project, g.length, sum(g, 'files'), sum(g, 'commits')]);
  again($('projects'), rows, () => [rows.length ? table(['Project', 'Requests', 'Files edited', 'Commits'], rows) : el('p', 'empty', asks ? 'Nothing asked in this time.' : 'Reading your sessions…')]);
  again($('ais'), l.length, () => [table(['AI tool', 'Requests'], [['Claude Code', l.length]])]);
}

/** The words searched for, marked. Only ever as text: a request can hold anything. */
function marked(text: string, q: string): (Node | string)[] {
  if (!q) return [text];
  const low = text.toLowerCase(), out: (Node | string)[] = [];
  let from = 0;
  for (let i = low.indexOf(q); i >= 0; i = low.indexOf(q, from)) { out.push(text.slice(from, i), el('mark', '', text.slice(i, i + q.length))); from = i + q.length; }
  return [...out, text.slice(from)];
}
/** A long request opens at what was searched for. */
const around = (text: string, q: string): string => { const i = q ? text.toLowerCase().indexOf(q) : -1; return i > 160 ? `…${text.slice(i - 80)}` : text; };

function results(): void {
  const q = $<HTMLInputElement>('search').value.trim().toLowerCase(), all = asks ?? [];
  // A search looks at everything on record, not only at the days counted.
  const l = q ? all.filter((a) => a.text.toLowerCase().includes(q)) : all;
  $('found').textContent = offline ? GONE : !asks ? 'Reading your sessions…' : q ? (l.length ? count(l.length, 'request') : 'Nothing found.') : all.length ? 'The latest first. A search looks at everything still on record.' : 'No requests on record yet.';
  again($('results'), [q, shown, dayName(0), l.length, l.slice(0, shown).map((a) => [idOf(a), a.files, a.commits, a.open, open.has(idOf(a))])], () => [
    ...l.slice(0, shown).map((a) => {
      const p = el('p', '', ...marked(open.has(idOf(a)) ? a.text : around(a.text, q), q)); p.title = 'Show all of it'; p.tabIndex = 0; p.dataset.k = idOf(a);
      p.onclick = () => { if (String(getSelection() ?? '')) return; if (!open.delete(idOf(a))) open.add(idOf(a)); results(); };
      p.onkeydown = (e) => { if (e.key === 'Enter') p.click(); };
      const when = `${dayName(daysAgo(a.at))} ${new Date(a.at).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })}`;
      const meta = el('small', '', el('span', '', a.project), ...(a.title ? [el('span', '', a.title)] : []), el('span', '', when), ...(a.files ? [el('span', '', count(a.files, 'file') + ' edited')] : []), ...(a.commits ? [el('span', '', count(a.commits, 'commit'))] : []));
      if (a.open) meta.append(button('Open in chat', () => openWatch(a.id, toast)));
      return el('article', open.has(idOf(a)) ? 'ask open' : 'ask', p, meta);
    }),
    ...(l.length > shown ? [button(`Show more (${l.length - shown} left)`, () => { shown += PAGE; results(); }, 'more')] : []),
  ]);
}

async function load(): Promise<void> {
  try { const a = await (await fetch('api/ghosts/stats')).json() as { ok: boolean; asks?: Ask[] }; offline = !a.ok; if (a.asks) asks = a.asks; } catch { offline = true; }
  numbers(); results();
}

rail({ mode: 'stats' });
$('search').oninput = () => { shown = PAGE; results(); };
window.addEventListener('resize', numbers);
numbers(); results();
// Read once whether or not the page is in view, then kept fresh while it is
void load().then(function next(): void { window.setTimeout(() => void (document.hidden ? Promise.resolve() : load()).then(next), 15000); });
