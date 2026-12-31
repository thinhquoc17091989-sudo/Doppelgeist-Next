/** The skills behind “/” in a message box, as in Claude Code: type to narrow, arrows and Enter to choose. */
import { el } from './common';

export type Command = { name: string; about: string; hint: string; from: string; text?: string };
/** Doppelgeist's own, not one of Claude Code: choosing it writes the request out, to be read, finished and sent. */
export const NAME_COLORS: Command = { name: 'name-colors', about: 'Colour this project’s names in replies, such as signals and variables', hint: '', from: 'Doppelgeist', text: 'Colour the names of this project in Doppelgeist’s chat. Write .doppel/colors.json, or change it if it is there, keeping what I do not ask to change: one entry for each kind of name, such as "CAN signal": { "color": "#D1540B", "names": ["ExactName"], "match": ["Prefix_*", "*_Suffix"] }. Names are matched as whole words and with their case; in "match", * stands for any letters of one name. Write colours as #RRGGBB, also when I name them in words. When the names come from files (such as DBC or A2L), make the lists with a script, not by hand. Give each kind a colour of its own that reads on white and on dark.\n\nWhat I want (kinds of name, colours, where the names come from): ' };
/** Which ones fit what is typed: the name first, then what a skill is about. Null when no command is being typed. */
export function fitting(all: Command[], typed: string): Command[] | null {
  const m = /^\/([\w:.-]*)$/.exec(typed); if (!m) return null; const q = m[1]!.toLowerCase(); if (!q) return all;
  const rank = (c: Command): number => { const n = c.name.toLowerCase(); return n === q ? 0 : n.startsWith(q) ? 1 : n.includes(q) ? 2 : q.length > 2 && c.about.toLowerCase().includes(q) ? 3 : 9; };
  return all.map((c) => [rank(c), c] as const).filter(([r]) => r < 9).sort(([a], [b]) => a - b).map(([, c]) => c);
}

let count = 0;
/** The list above a message box. `load` is asked when it opens; `changed` hears that a name was put in. */
export function slashMenu(text: HTMLTextAreaElement, load: () => Promise<{ commands?: Command[]; hint?: string }>, changed: () => void): HTMLElement {
  const list = el('div', 'slash'), id = `slash${++count}`; list.id = id; list.hidden = true; list.setAttribute('role', 'listbox'); list.ariaLabel = 'Skills and commands';
  text.setAttribute('role', 'combobox'); text.setAttribute('aria-autocomplete', 'list'); text.setAttribute('aria-controls', id); text.setAttribute('aria-expanded', 'false');
  let all: Command[] | null = null, why = '', now: Command[] = [], at = 0, loading = false, shut = '';
  const close = (): void => { list.hidden = true; now = []; text.setAttribute('aria-expanded', 'false'); text.removeAttribute('aria-activedescendant'); };
  const mark = (n: number): void => { at = (n + now.length) % now.length; for (const [i, x] of [...list.children].entries()) { x.setAttribute('aria-selected', String(i === at)); if (i === at) x.scrollIntoView({ block: 'nearest' }); } text.setAttribute('aria-activedescendant', `${id}-${at}`); };
  const put = (c: Command): void => { text.value = c.text ?? `/${c.name} `; changed(); close(); text.focus(); text.setSelectionRange(text.value.length, text.value.length); text.scrollTop = text.scrollHeight; };
  const draw = (): void => {
    const typed = text.value; if (!/^\/[\w:.-]*$/.test(typed) || typed === shut) { if (typed !== shut) shut = ''; close(); return; } shut = '';
    if (!all) { list.replaceChildren(el('p', '', loading ? 'Looking for skills…' : why)); list.hidden = !loading && !why; return; }
    now = fitting(all, typed) ?? []; if (!now.length) { close(); return; }
    list.replaceChildren(...now.map((c, i) => { const o = el('div', 'skill', el('b', '', `/${c.name}`), ...(c.hint ? [el('i', '', c.hint)] : []), el('small', 'from', c.from), el('span', '', c.about)); o.id = `${id}-${i}`; o.title = c.about; o.setAttribute('role', 'option'); o.onmousedown = (e) => { e.preventDefault(); put(c); }; return o; }));
    list.hidden = false; text.setAttribute('aria-expanded', 'true'); mark(0);
  };
  const open = async (): Promise<void> => { if (loading) return; loading = true; draw(); const r = await load(); loading = false; if (r.commands) { all = [...r.commands, NAME_COLORS]; why = ''; } else why = r.hint ?? 'The skills could not be listed. You can still type one.'; if (document.activeElement === text) draw(); };
  text.addEventListener('input', () => { if (text.value === '/') void open(); else if (!all && !loading && /^\/[\w:.-]+$/.test(text.value) && !why) void open(); else draw(); });
  text.addEventListener('blur', close); text.addEventListener('focus', draw);
  text.addEventListener('keydown', (e) => {
    if (list.hidden || e.isComposing) return; const take = (): void => { e.preventDefault(); e.stopImmediatePropagation(); };
    if (e.key === 'Escape') { take(); shut = text.value; close(); return; } if (!now.length) return;
    if (e.key === 'ArrowDown') { take(); mark(at + 1); } else if (e.key === 'ArrowUp') { take(); mark(at - 1); }
    else if (e.key === 'Tab' && !e.shiftKey) { take(); put(now[at]!); }
    else if (e.key === 'Enter' && !e.shiftKey) { if (text.value === `/${now[at]!.name}` && !now[at]!.text) { close(); return; } take(); put(now[at]!); } // Typed in full, it is sent
  });
  return list;
}
