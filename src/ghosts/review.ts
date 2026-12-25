/**
 * The card under a finished session. It asks for the one thing a person can judge without reading code: does the result
 * work? What is wrong is said in the chat, in your own words. The files and their lines are there for those who want them.
 */
import { button, el } from './common';

export type Tests = 'ok' | 'failed' | 'stale' | 'none' | 'text';
export type Changed = { f: string; a: number; d: number; made?: boolean; shell?: boolean; also?: string };
/** What you had said was wrong, once it works: to be kept as a rule, kept, or not. */
export type Rule = { text: string; is: 'ask' | 'kept' | 'done'; file: string };
/** `asked` is what you wanted, `again` that you had said it was not right. */
export type Review = { start: number; end: number; files: Changed[]; tests: Tests; n: number; running: boolean; can: boolean; done: '' | 'ok' | 'wrong'; asked: string; again?: boolean; rule?: Rule };
export type Lines = { lines: string[]; more: number };
/** What is open on a card. It belongs to one turn: a new one starts closed. */
type Open = { end: number; at: string; all: boolean; anyway: boolean; lines: Map<string, Lines | null>; rule?: string; caret?: number };

export const SAYS: Record<Tests, string> = { ok: 'Tested', failed: 'Tests fail', stale: 'Changed after its last test', none: 'Not tested', text: '' };
export const nameOf = (f: string): string => f.split('/').at(-1)!;

export type Acts = { lines: (id: string, f: string) => Promise<Lines | null>; test: (id: string) => void; say: (id: string, end: number, what: 'ok' | 'wrong' | 'keep' | 'skip', text?: string) => void; write: (id: string, text: string) => void; redraw: () => void };
/** The newest thing it made for you to look at in this turn. */
export const toOpen = <T extends { at: number }>(r: Review, made: T[]): T | undefined => made.filter((o) => o.at >= r.start).sort((x, y) => y.at - x.at)[0];
export function reviews(act: Acts) {
  const opened = new Map<string, Open>();
  const of = (id: string, r: Review): Open => { let o = opened.get(id); if (!o || o.end !== r.end) opened.set(id, o = { end: r.end, at: '', all: false, anyway: false, lines: new Map() }); return o; };
  function look(id: string, r: Review, f: string): void {
    const o = of(id, r); o.at = o.at === f ? '' : f; act.redraw(); if (o.at && !o.lines.get(f)) void act.lines(id, f).then((l) => { o.lines.set(f, l); act.redraw(); });
  }
  const code = (l: Lines | null | undefined): HTMLElement => { const e = el('div', 'code', ...(l === undefined ? ['Loading…'] : !l ? ['It could not be read.'] : l.lines.map((x, i) => (x === '@' ? el('hr', i ? '' : 'first') : el('div', x[0] === '+' ? 'a' : x[0] === '-' ? 'd' : '', x || ' '))))); if (l?.more) e.append(el('div', '', `… ${l.more} more lines`)); e.tabIndex = 0; e.setAttribute('role', 'region'); e.ariaLabel = 'The changed lines'; return e; };
  function row(id: string, r: Review, x: Changed): HTMLElement[] {
    const o = of(id, r), b = button('', () => look(id, r, x.f), 'file'); b.dataset.k = `review ${id} ${x.f}`; b.title = `${x.f}${x.shell ? '\nChanged while it worked, from the terminal' : ''}${x.also ? `\nAlso changed by “${x.also}”` : ''}`; b.setAttribute('aria-expanded', String(o.at === x.f));
    b.append(el('span', 'name', nameOf(x.f)), ...(x.also ? [el('span', 'both', 'two sessions')] : []), ...(x.a ? [el('span', 'a', `+${x.a}`)] : []), ...(x.d ? [el('span', 'd', `−${x.d}`)] : []), el('span', 'more', o.at === x.f ? '▴' : '▾')); return [b, ...(o.at === x.f ? [code(o.lines.get(x.f))] : [])];
  }
  type Make = (text: string, k: string, f: () => void, cls?: string) => HTMLButtonElement;
  /** What you had said was wrong can help every later session. */
  function keepIt(id: string, r: Review, h: Rule, b: Make): HTMLElement {
    const o = of(id, r), t = document.createElement('textarea'), mark = (): void => { o.caret = t.selectionStart; }; t.className = 'rule'; t.value = o.rule ?? h.text; t.rows = 3; t.maxLength = 600; t.ariaLabel = 'The rule'; t.dataset.k = `review ${id} rule`; // The card may be built again while you type
    if (o.caret !== undefined) t.setSelectionRange(o.caret, o.caret); t.oninput = () => { o.rule = t.value; mark(); }; t.onkeyup = t.onclick = mark;
    const keep = b('Keep', 'keep', () => act.say(id, r.end, 'keep', t.value), 'main'); keep.title = `Adds it to ${h.file}, which Claude reads in every new session here`;
    const e = el('div', 'hint', el('b', '', 'Keep it as a rule for next time?'), t, el('div', 'answer', keep, b('No', 'skip', () => act.say(id, r.end, 'skip')))); e.setAttribute('role', 'group'); e.ariaLabel = 'Keep it as a rule'; return e;
  }
  return {
    /** What a card looks like now, so that its column is built again only when that changed. */
    stamp: (id: string): unknown => { const o = opened.get(id); return o && [o.end, o.at, o.all, o.anyway, [...o.lines.keys()]]; },
    /** `open` shows what it made, when there is something to see. */
    card(id: string, r: Review, open?: () => void): HTMLElement {
      const o = of(id, r), b: Make = (text, k, f, cls = '') => { const x = button(text, f, cls); x.dataset.k = `review ${id} ${k}`; return x; }, text = r.tests === 'text', works = (say: string): HTMLButtonElement => b(say, 'ok', () => act.say(id, r.end, 'ok'));
      if (r.done === 'ok') return el('section', 'review done', el('b', 'did', text ? '✓ Right' : '✓ Works'), ...(r.rule?.is === 'kept' ? [el('span', '', `Rule kept in ${r.rule.file}`)] : []), ...(r.rule?.is === 'ask' ? [keepIt(id, r, r.rule, b)] : []));
      if (r.done === 'wrong') return el('section', 'review', el('b', '', 'What did you see?'), el('p', 'quote', 'Write it below, in your own words. It finds the cause.'), el('div', 'answer', works(text ? 'It is right after all' : 'It works after all')));
      const failed = r.tests === 'failed' && !r.running && !o.anyway, test = r.can && !r.running && (r.tests === 'stale' || r.tests === 'none'), state = el('span', `tests ${r.running ? '' : r.tests}`, r.running ? 'Testing…' : SAYS[r.tests]), q = el('p', 'quote', r.asked); q.title = r.asked;
      const files = b(o.all ? 'Hide files' : `Show ${r.files.length === 1 ? '1 file' : `${r.files.length} files`}`, 'files', () => { o.all = !o.all; act.redraw(); }, 'rest'); files.setAttribute('aria-expanded', String(o.all));
      const e = el('section', 'review', el('div', 'head', el('b', '', failed ? 'Not ready yet' : `${text ? 'Is it right' : 'Does it work'}${r.again ? ' now' : ''}?`), ...(text && !r.running ? [] : [state]), ...(test ? [b('Test now', 'test', () => act.test(id), 'small')] : [])), ...(failed || !r.asked ? [] : [q]),
        el('div', 'answer', ...(failed ? [b('Let it fix the tests', 'tests', () => act.write(id, 'The tests fail. Find out why and fix it.'), 'main'), b('Try it anyway', 'anyway', () => { o.anyway = true; act.redraw(); })]
          : [...(open ? [b('Open it', 'open', open, 'main')] : []), works(text ? 'It is right' : 'It works'), b('Not right', 'wrong', () => { act.say(id, r.end, 'wrong'); act.write(id, ''); })]), files), ...(o.all ? r.files.flatMap((x) => row(id, r, x)) : [])); e.ariaLabel = 'Does the result work?'; return e;
    } };
}
