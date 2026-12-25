/** The Trophy Hall: what was finished, the monsters that were met, and the charms that were found. */
import { button, el } from '../common';
import { charmSign } from './charms';
import { monster } from './foes';
import { beaten, CHARMS, charm, RANKS, SIZES, type Found, type Trophy } from './quest';
import { foeAt, MONSTERS } from './rules';

const pic = (src: string): HTMLImageElement => { const i = new Image(); i.src = src; i.alt = ''; return i; };
const faces = new Map<string, string>();
/** A monster in its colours, as an image address. */
export function face(art: number, hue: number): string {
  const key = `${art} ${hue}`, old = faces.get(key); if (old) return old;
  const m = monster(art, 0, 3), c = document.createElement('canvas'); c.width = m.width; c.height = m.height; const x = c.getContext('2d')!; x.filter = `hue-rotate(${hue}deg)`; x.drawImage(m, 0, 0); const url = c.toDataURL(); faces.set(key, url); return url;
}
/** A charm with its rank and what it does. */
export const card = (key: Trophy['charm'], rank: number): HTMLElement => { const c = charm(key)!; return el('div', `charm r${rank}`, pic(charmSign(key)), el('b', '', c.name), el('span', 'rank', RANKS[rank]!), el('p', '', c.text(c.by[rank]!))); };
const date = (t: number): string => new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', ...(new Date(t).getFullYear() === new Date().getFullYear() ? {} : { year: 'numeric' }) });

/** Fills the dialog. `at` is the trophy to look at first; without it the latest one. */
export function fillHall(box: HTMLDialogElement, { trophies, found, m, at = trophies.length - 1 }: { trophies: Trophy[]; found: Found; m: number; at?: number }): void {
  const again = (n: number): void => { fillHall(box, { trophies, found, m, at: n }); box.querySelector<HTMLElement>(`[data-n="${n}"]`)?.focus(); };
  const close = button('Close', () => box.close()), met = Math.min(m, MONSTERS), foes = Array.from({ length: MONSTERS }, (_, i) => foeAt(i)), t = trophies[at];
  const shelf = trophies.map((q, n) => { const b = button('', () => again(n), 'frame'); b.dataset.n = String(n); b.setAttribute('aria-pressed', String(n === at)); b.append(pic(face(q.art, q.hue)), el('span', '', q.name), el('small', '', `${q.tool} · ${date(q.at)}`)); return b; }).reverse();
  const row = (a: string, b: string): HTMLElement => el('div', 'fact', el('span', '', a), el('b', '', b));
  box.setAttribute('aria-label', 'Trophy Hall');
  box.replaceChildren(el('div', 'head', el('h1', '', 'Trophy Hall'), close), el('div', 'rooms', el('div', 'wall',
    el('h2', '', 'What you finished ', el('small', '', String(trophies.length))), shelf.length ? el('div', 'shelf', ...shelf) : el('p', '', 'Nothing yet. Choose a ghost, open its Quest tab, and say what you want to finish.'),
    el('h2', '', 'Monsters ', el('small', '', `${met} of ${MONSTERS} beaten`)), el('div', 'beasts', ...foes.map((f, i) => { const n = beaten(i, m, MONSTERS); return el('div', n ? 'beast' : 'beast no', pic(face(f.art, 0)), el('div', '', n ? f.name : '???'), ...(n ? [el('small', '', `×${n}`)] : [])); })),
    el('h2', '', 'Charms ', el('small', '', `${Object.keys(found).length} of ${CHARMS.length}`)), el('div', 'charms', ...CHARMS.map((c) => { const r = found[c.key], s = el('div', r === undefined ? 'no' : `r${r}`, pic(charmSign(c.key)), el('span', '', r === undefined ? '???' : c.name), ...(r === undefined ? [] : [el('small', '', c.text(c.by[r]!))])); return s; }))),
  ...(t ? [el('div', 'plaque', el('h2', '', t.name), el('small', '', `Finished ${date(t.at)} with ${t.tool}`), row('Took', `${t.days} ${t.days === 1 ? 'day' : 'days'}`), row('Commits', String(t.commits)), row('Passed checks', String(t.checks)), row('Size', SIZES[t.size]?.name ?? ''), el('h3', '', 'It left'), card(t.charm, t.rank))] : [])));
}
