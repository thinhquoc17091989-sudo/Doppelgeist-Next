/**
 * The review card under a finished session: made to be understood at a glance. One line says how much changed and whether
 * it was tested, one shows the file that matters most, and one button is the next thing to do. The rest opens on a click.
 */
import { button, el } from './common';

export type Tests = 'ok' | 'failed' | 'stale' | 'none' | 'text';
export type Changed = { f: string; a: number; d: number; made?: boolean; shell?: boolean; also?: string };
export type Review = { start: number; end: number; files: Changed[]; tests: Tests; n: number; running: boolean; can: boolean; done: '' | 'ok' };
export type Lines = { lines: string[]; more: number };
/** What is open on a card. It belongs to one turn: a new one starts closed. */
type Open = { end: number; at: string; all: boolean; seen: Set<string>; lines: Map<string, Lines | null> };

export const SAYS: Record<Tests, string> = { ok: 'Tested', failed: 'Tests fail', stale: 'Changed after its last test', none: 'Not tested', text: '' };
export const nameOf = (f: string): string => f.split('/').at(-1)!;
export const sumOf = (r: Review): string => `${r.files.length} ${r.files.length === 1 ? 'file' : 'files'} changed`;

export type Acts = { lines: (id: string, f: string) => Promise<Lines | null>; test: (id: string) => void; ok: (id: string, end: number) => void; fix: (id: string, end: number) => void; redraw: () => void };
export function reviews(act: Acts) {
  const opened = new Map<string, Open>();
  const of = (id: string, r: Review): Open => { let o = opened.get(id); if (!o || o.end !== r.end) opened.set(id, o = { end: r.end, at: '', all: false, seen: new Set(), lines: new Map() }); return o; };
  function look(id: string, r: Review, f: string): void {
    const o = of(id, r); o.at = o.at === f ? '' : f; o.seen.add(f); act.redraw(); if (o.at && !o.lines.get(f)) void act.lines(id, f).then((l) => { o.lines.set(f, l); act.redraw(); });
  }
  const code = (l: Lines | null | undefined): HTMLElement => { const e = el('div', 'code', ...(l === undefined ? ['Loading…'] : !l ? ['It could not be read.'] : l.lines.map((x, i) => (x === '@' ? el('hr', i ? '' : 'first') : el('div', x[0] === '+' ? 'a' : x[0] === '-' ? 'd' : '', x || ' '))))); if (l?.more) e.append(el('div', '', `… ${l.more} more lines`)); e.tabIndex = 0; e.setAttribute('role', 'region'); e.ariaLabel = 'The changed lines'; return e; };
  function row(id: string, r: Review, x: Changed): HTMLElement[] {
    const o = of(id, r), b = button('', () => look(id, r, x.f), 'file'); b.dataset.k = `review ${id} ${x.f}`; b.title = `${x.f}${x.shell ? '\nChanged while it worked, from the terminal' : ''}${x.also ? `\nAlso changed by “${x.also}”` : ''}`; b.setAttribute('aria-expanded', String(o.at === x.f));
    b.append(el('span', 'name', nameOf(x.f)), ...(x.also ? [el('span', 'both', 'two sessions')] : []), ...(x.a ? [el('span', 'a', `+${x.a}`)] : []), ...(x.d ? [el('span', 'd', `−${x.d}`)] : []), el('span', 'more', o.at === x.f ? '▴' : '▾')); return [b, ...(o.at === x.f ? [code(o.lines.get(x.f))] : [])];
  }
  return {
    /** What a card looks like now, so that its column is built again only when that changed. */
    stamp: (id: string): unknown => { const o = opened.get(id); return o && [o.end, o.at, o.all, o.seen.size, [...o.lines.keys()]]; },
    card(id: string, r: Review): HTMLElement {
      const o = of(id, r), act2 = (text: string, k: string, f: () => void, cls = ''): HTMLButtonElement => { const b = button(text, f, cls); b.dataset.k = `review ${id} ${k}`; return b; };
      if (r.done) return el('section', 'review done', el('b', '', '✓ Reviewed'), el('span', '', sumOf(r)));
      const [first, ...rest] = r.files, state = el('span', `tests ${r.tests}`, r.running ? 'Testing…' : `${SAYS[r.tests]}${r.tests === 'ok' && r.n ? ` · ${r.n}` : ''}`), test = r.can && !r.running && (r.tests === 'stale' || r.tests === 'none' || r.tests === 'failed');
      const fix = act2('Ask for a fix', 'fix', () => act.fix(id, r.end)), next = o.seen.has(first!.f) ? act2('Looks good', 'ok', () => act.ok(id, r.end), 'main') : act2('Look at it', 'look', () => look(id, r, first!.f), 'main');
      const e = el('section', 'review', el('div', 'head', el('b', '', sumOf(r)), ...(r.tests === 'text' && !r.running ? [] : [state]), ...(test ? [act2('Test now', 'test', () => act.test(id), 'small')] : [])), ...row(id, r, first!),
        ...(o.all ? rest.flatMap((x) => row(id, r, x)) : []), ...(rest.length ? [act2(o.all ? 'Show less' : `${rest.length} more`, 'all', () => { o.all = !o.all; act.redraw(); }, 'rest')] : []), el('div', 'answer', next, fix)); e.ariaLabel = 'Review what it changed'; return e;
    } };
}
