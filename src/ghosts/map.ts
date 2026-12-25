/** A small picture of a project's map: who uses it, its parts, and what is outside. No lines, so it is as tidy for a large project as for a small one. */
import { parse } from '../core/mermaid';
import { button, el } from './common';

/** What the server knows of a project's map: its main diagram, how many diagrams there are, and when one changed. */
export type MapOf = { key: string; name: string; own?: boolean; text: string; count: number; at: number };
/** `wide` is how many of the three columns it takes, `more` how many names did not fit. */
export type Column = { title: string; look: string; names: string[]; more: number; wide: number };

const DOWN = 4;
/** The columns of a diagram, or null when there is nothing to show. The parts take the room of a side that is empty. */
export function columnsOf(text: string): Column[] | null {
  try {
    const all = parse(text).elements.filter((e) => e.status !== 'removed'); if (!all.length) return null;
    const of = (title: string, look: string, l: typeof all, wide: number): Column => { const room = DOWN * wide, fits = l.length > room ? room - wide : l.length; return { title, look, names: l.slice(0, fits).map((e) => e.name), more: l.length - fits, wide }; };
    const who = all.filter((e) => e.kind === 'ui'), out = all.filter((e) => e.kind === 'external'), parts = all.filter((e) => e.kind !== 'ui' && e.kind !== 'external'), free = 3 - Number(!!who.length) - Number(!!out.length);
    // Without parts the last side takes what is left
    return [...(who.length ? [of('Used by', 'who', who, parts.length || out.length ? 1 : 3)] : []), ...(parts.length ? [of('Parts', 'parts', parts, free)] : []), ...(out.length ? [of('Outside', 'out', out, parts.length ? 1 : who.length ? 2 : 3)] : [])];
  } catch { return null; }
}
export function picture(m: MapOf | undefined): HTMLElement {
  const l = m && columnsOf(m.text); if (!l) return el('span', 'shot blank', m ? 'Open it to see it' : 'Loading…');
  const s = el('span', 'shot', ...l.map((c) => { const names = el('span', 'names', ...c.names.map((n) => el('span', '', n))), e = el('span', c.look, el('small', '', c.title), names, ...(c.more ? [el('small', 'rest', `and ${c.more} more`)] : [])); e.style.gridColumn = `span ${c.wide}`; names.style.gridTemplateColumns = `repeat(${c.wide}, minmax(0, 1fr))`; return e; })); s.ariaHidden = 'true'; return s;
}
/** A map to click, with its picture. `face` is the ghost of the tool. */
export function card(m: MapOf | undefined, name: string, says: string, hot: boolean, face: Node[], open: () => void): HTMLElement {
  const b = button('', open, hot ? 'map hot' : 'map'); b.append(picture(m), el('span', 'cap', ...face, el('span', '', el('b', '', name), el('small', '', says)))); return b;
}
