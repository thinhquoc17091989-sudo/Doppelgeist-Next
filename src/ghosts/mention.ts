/**
 * “@” in a message box finds a file of the project as you type, `*` standing for anything, and puts its path into the
 * message, the way Claude Code writes it. With a pattern, every file it finds can be put in at once.
 */
import { el } from './common';

export type Files = { files?: string[]; total?: number; hint?: string };
/** With this many or fewer, all a pattern finds can be taken together. */
const TOGETHER = 30;

/** The "@…" that ends where the cursor is: where it starts, and what is looked for. Null when none is being typed. */
export function atWord(text: string, caret: number): { from: number; q: string } | null {
  const m = /(^|[\s(])@("[^"\n]*|[^\s"@]*)$/.exec(text.slice(0, caret)); return m ? { from: caret - m[2]!.length - 1, q: m[2]!.replace(/^"/, '') } : null;
}
/** As Claude Code reads it: quoted when the path has a space. */
export const mentionOf = (path: string): string => (/\s/.test(path) ? `@"${path}"` : `@${path}`);

let count = 0;
/** The list above a message box. `find` asks the project; `changed` hears that a path was put in. */
export function fileMenu(text: HTMLTextAreaElement, find: (q: string) => Promise<Files>, changed: () => void): HTMLElement {
  const list = el('div', 'slash files'), id = `files${++count}`; list.id = id; list.hidden = true; list.setAttribute('role', 'listbox'); list.ariaLabel = 'Files of the project';
  /** What each row puts in. `of`: what the list was made for; `wants`: what is typed now. */
  let puts: string[] = [], at = 0, of: string | null = null, wants: string | null = null, shut = '', timer = 0, asked = 0;
  const close = (): void => { list.hidden = true; puts = []; of = wants = null; asked++; window.clearTimeout(timer); if (text.getAttribute('aria-controls') === id) { text.setAttribute('aria-expanded', 'false'); text.removeAttribute('aria-activedescendant'); } };
  const rows = (): HTMLElement[] => [...list.querySelectorAll<HTMLElement>('[role=option]')];
  const mark = (n: number): void => { at = (n + puts.length) % puts.length; for (const [i, x] of rows().entries()) { x.setAttribute('aria-selected', String(i === at)); if (i === at) x.scrollIntoView({ block: 'nearest' }); } text.setAttribute('aria-activedescendant', `${id}-${at}`); };
  const put = (words: string): void => {
    const word = atWord(text.value, text.selectionStart); if (!word) return;
    const before = `${text.value.slice(0, word.from)}${words} `; text.value = before + text.value.slice(text.selectionStart).replace(/^ /, ''); changed(); close(); text.focus(); text.setSelectionRange(before.length, before.length);
  };
  const show = (q: string, r: Files): void => {
    const files = r.files ?? [], total = r.total ?? files.length, all = /[*?]/.test(q) && files.length > 1 && total === files.length && total <= TOGETHER;
    const option = (words: string, ...inner: HTMLElement[]): HTMLElement => { const n = puts.push(words) - 1, o = el('div', 'file', ...inner); o.id = `${id}-${n}`; o.title = words; o.setAttribute('role', 'option'); o.onmousedown = (e) => { e.preventDefault(); put(words); }; return o; };
    puts = [];
    const found = [
      ...(all ? [option(files.map(mentionOf).join(' '), el('b', '', `All ${files.length} files`), el('small', '', `that fit ${q}`))] : []),
      ...files.map((f) => { const cut = f.lastIndexOf('/'); return option(mentionOf(f), el('b', '', f.slice(cut + 1)), el('small', '', cut < 0 ? '' : f.slice(0, cut))); }),
    ];
    const says = r.hint ?? (!files.length ? 'No file fits.' : total > files.length ? `${files.length} of ${total}. Type more to narrow them.` : !q ? 'Type part of a name. * stands for anything, as in @*.md' : '');
    list.replaceChildren(...found, ...(says ? [el('p', '', says)] : [])); of = q; list.hidden = false;
    text.setAttribute('aria-controls', id); text.setAttribute('aria-expanded', 'true'); if (puts.length) mark(0);
  };
  const look = (): void => {
    const word = atWord(text.value, text.selectionStart), key = word ? `${word.from} ${word.q}` : '';
    if (!word || key === shut) { close(); return; } shut = '';
    if (word.q === wants) return; wants = word.q; window.clearTimeout(timer); const mine = ++asked;
    timer = window.setTimeout(() => void find(word.q).then((r) => { if (mine === asked && document.activeElement === text) show(word.q, r); }), of === null ? 0 : 120);
  };
  text.addEventListener('input', look); text.addEventListener('click', look); text.addEventListener('focus', look); text.addEventListener('blur', close);
  text.addEventListener('keyup', (e) => { if (e.key === 'ArrowLeft' || e.key === 'ArrowRight' || e.key === 'Home' || e.key === 'End') look(); });
  text.addEventListener('keydown', (e) => {
    if (list.hidden || e.isComposing) return; const take = (): void => { e.preventDefault(); e.stopImmediatePropagation(); };
    if (e.key === 'Escape') { take(); const word = atWord(text.value, text.selectionStart); shut = word ? `${word.from} ${word.q}` : ''; close(); return; }
    if (!puts.length) return;
    if (e.key === 'ArrowDown') { take(); mark(at + 1); } else if (e.key === 'ArrowUp') { take(); mark(at - 1); }
    else if ((e.key === 'Tab' || e.key === 'Enter') && !e.shiftKey) {
      if (of !== wants) { take(); return; } // The list is still the one of a moment ago
      const word = atWord(text.value, text.selectionStart); if (e.key === 'Enter' && word && puts[at] === text.value.slice(word.from, text.selectionStart)) { close(); return; } // Typed in full, it is sent
      take(); put(puts[at]!);
    }
  });
  return list;
}
