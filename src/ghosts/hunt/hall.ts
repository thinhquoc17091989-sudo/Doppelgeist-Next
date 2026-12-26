/** The Trophy Hall: what was finished, the monsters that were met, and the charms that were found. */
import { button, el } from '../common';
import { portrait } from '../sprite';
import { charmSign } from './charms';
import { monster } from './foes';
import { beaten, CHARMS, charm, RANKS, SIZES, type Found, type Trophy } from './quest';
import { foeAt, levelOf, MONSTERS } from './rules';
import type { Play } from './sound';
import { theatre, type Actor } from './theatre';

/** A ghost that was retired, as it was then. */
export type Retired = { name: string; look: string; xp: number; at: number; /** What it wore. */ gear?: object };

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

/** Fills the dialog. `at` is the trophy to look at first; without it the latest one. `beast` is a monster to look at instead: it shows what it did. */
export function fillHall(box: HTMLDialogElement, { trophies, found, m, retired = [], actors = [], play, hush, at = trophies.length - 1, beast }: { trophies: Trophy[]; found: Found; m: number; retired?: Retired[]; /** The person's ghosts, for the monster to hit. */ actors?: Actor[]; /** Lets a sound be heard, and cuts it off. */ play?: Play; hush?: () => void; at?: number; beast?: number }): void {
  const again = (n: number): void => { fillHall(box, { trophies, found, m, retired, actors, play, hush, at: n }); box.querySelector<HTMLElement>(`[data-n="${n}"]`)?.focus(); };
  const meet = (i: number): void => { const w = box.querySelector('.wall')?.scrollTop ?? 0; fillHall(box, { trophies, found, m, retired, actors, play, hush, at, beast: i }); const b = box.querySelector<HTMLElement>(`[data-beast="${i}"]`); box.querySelector('.wall')!.scrollTop = w; b?.focus({ preventScroll: true }); };
  hush?.(); box.onclose = () => hush?.(); const close = button('Close', () => box.close()), met = Math.min(m, MONSTERS), foes = Array.from({ length: MONSTERS }, (_, i) => foeAt(i)), t = trophies[at];
  const shelf = trophies.map((q, n) => { const b = button('', () => again(n), 'frame'); b.dataset.n = String(n); b.setAttribute('aria-pressed', String(n === at && beast === undefined)); b.append(pic(face(q.art, q.hue)), el('span', '', q.name), el('small', '', `${q.tool} · ${date(q.at)}`)); return b; }).reverse();
  const row = (a: string, b: string): HTMLElement => el('div', 'fact', el('span', '', a), el('b', '', b));
  box.setAttribute('aria-label', 'Trophy Hall');
  box.replaceChildren(el('div', 'head', el('h1', '', 'Trophy Hall'), close), el('div', beast === undefined ? 'rooms' : 'rooms show', el('div', 'wall',
    el('h2', '', 'What you finished ', el('small', '', String(trophies.length))), shelf.length ? el('div', 'shelf', ...shelf) : el('p', '', 'Nothing yet. Choose a ghost, open its Quest tab, and say what you want to finish.'),
    ...(retired.length ? [el('h2', '', 'Retired ghosts ', el('small', '', String(retired.length))), el('div', 'beasts', ...retired.map((r) => el('div', 'beast', portrait(r.look, 'rest'), el('div', '', r.name), el('small', '', `Level ${levelOf(r.xp).level} · ${date(r.at)}`))))] : []),
    el('h2', '', 'Monsters ', el('small', '', `${met} of ${MONSTERS} beaten`)), el('div', 'beasts', ...foes.map((f, i) => { const n = beaten(i, m, MONSTERS); const what = [pic(face(f.art, 0)), el('div', '', n ? f.name : '???'), ...(n ? [el('small', '', `×${n}`)] : [])]; if (!n) return el('div', 'beast no', ...what); const b = button('', () => meet(i), 'beast'); b.append(...what); b.dataset.beast = String(i); b.setAttribute('aria-pressed', String(i === beast)); return b; })), ...(met ? [el('small', '', 'Click one to see its attacks and how it ends.')] : []),
    el('h2', '', 'Charms ', el('small', '', `${Object.keys(found).length} of ${CHARMS.length}`)), el('div', 'charms', ...CHARMS.map((c) => { const r = found[c.key], s = el('div', r === undefined ? 'no' : `r${r}`, pic(charmSign(c.key)), el('span', '', r === undefined ? '???' : c.name), ...(r === undefined ? [] : [el('small', '', c.text(c.by[r]!))])); return s; }))),
  ...(beast !== undefined ? [el('div', 'plaque', el('h2', '', foes[beast]!.name), el('small', '', `Monster ${beast + 1}${foes[beast]!.boss ? ', a boss' : ''} · armor class ${foes[beast]!.ac}`), theatre(foes[beast]!, actors, play, hush))] : t ? [el('div', 'plaque', el('h2', '', t.name), el('small', '', `Finished ${date(t.at)} with ${t.tool}`), row('Took', `${t.days} ${t.days === 1 ? 'day' : 'days'}`), row('Commits', String(t.commits)), row('Passed checks', String(t.checks)), row('Size', SIZES[t.size]?.name ?? ''), el('h3', '', 'It left'), card(t.charm, t.rank))] : [])));
}
