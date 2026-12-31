/** How a session works: its model, its effort, and whether it asks. One button under a chat shows all three, and opens what can be changed. */
import { button, el, line, runs, type Answer, type Session } from './common';
import { askUsage, usagePart, usageStamp } from './usage';

export type How = { model?: string; effort?: string };
/** The names Claude Code knows its latest models by, and its levels of effort. */
export const MODELS = ['fable', 'opus', 'sonnet', 'haiku'], EFFORTS: [string, string][] = [['low', 'Low'], ['medium', 'Medium'], ['high', 'High'], ['xhigh', 'Extra'], ['max', 'Max']];
const big = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);
/** `claude-opus-5-6` is Opus 5.6. A name of another kind stays as it is. */
export function modelName(id = ''): string {
  if (MODELS.includes(id)) return big(id); const m = /^claude-([a-z]+)-(\d+)(?:-(\d{1,2}))?(?!\d)/.exec(id) ?? /^claude-(\d+)(?:-(\d{1,2}))?-([a-z]+)/.exec(id); if (!m) return id;
  const [name, ...v] = /^\d/.test(m[1]!) ? [m[3]!, m[1], m[2]] : [m[1]!, m[2], m[3]]; return `${big(name)} ${v.filter(Boolean).join('.')}`;
}
const effortName = (e = ''): string => (EFFORTS.find(([k]) => k === e)?.[1] ?? e).toLowerCase();
/** What a session answered with last, in short: "Opus 5.6 · medium". Empty before its first answer. */
export const label = (h: How): string => [modelName(h.model), effortName(h.effort)].filter(Boolean).join(' · ');
const same = (chosen: string, last = ''): boolean => chosen === last || (MODELS.includes(chosen) && last.includes(`-${chosen}`));
/** What the next message runs with, and whether that is still to come. */
export function next(chosen: How, last: How): How & { later: boolean } {
  const model = chosen.model && !same(chosen.model, last.model) ? chosen.model : last.model, effort = chosen.effort || last.effort; return { model, effort, later: model !== last.model || effort !== last.effort };
}

const KEEP = 'doppelgeist.how', AUTO = 'doppelgeist.auto';
const stored = <T,>(k: string, ok: (x: unknown) => boolean, none: T): T => { try { const x: unknown = JSON.parse(localStorage.getItem(k) ?? 'null'); return ok(x) ? x as T : none; } catch { return none; } };
const autos = (): string[] => stored<unknown[]>(AUTO, Array.isArray, []).filter((x): x is string => typeof x === 'string'), hows = (): [string, How][] => stored<[string, How][]>(KEEP, Array.isArray, []).filter((x) => Array.isArray(x) && typeof x[0] === 'string' && !!x[1]);
/** What the person chose for one session; kept in the browser for the last 200. */
export const chosenFor = (id: string): How & { auto: boolean } => ({ ...hows().find(([k]) => k === id)?.[1], auto: autos().includes(id) });
export function choose(id: string, c: How & { auto: boolean }): void {
  const a = autos().filter((x) => x !== id), h = hows().filter(([k]) => k !== id), { model, effort } = c;
  localStorage.setItem(AUTO, JSON.stringify(c.auto ? [...a, id].slice(-200) : a)); localStorage.setItem(KEEP, JSON.stringify(model || effort ? [...h, [id, { model, effort }]].slice(-200) : h));
}
const NEWAUTO = 'doppelgeist.newauto';
/** Whether sessions started from here begin in Auto: off until the person turns it on, then for every project. */
export const startsAuto = (): boolean => localStorage.getItem(NEWAUTO) === '1';
const setStartsAuto = (on: boolean): void => localStorage.setItem(NEWAUTO, on ? '1' : '0');
/** The mode a button that starts a session gives it. */
export const startMode = (): 'auto' | 'ask' => (startsAuto() ? 'auto' : 'ask');
/** Noted for a session that is beginning, so its chat says Auto and the next message keeps it. */
export function begun(id: string, auto = startsAuto()): void { if (auto && /^(new:.+|[\w-]{8,64})$/.test(id)) choose(id, { ...chosenFor(id), auto: true }); }
/** What goes to the server with a message. */
export const sent = (id: string): object => { const { auto, model, effort } = chosenFor(id); return { mode: auto ? 'auto' : 'ask', model, effort }; };

/** The button, and the panel it opens. `there`: the session is open in VS Code, so it can only be changed there. */
export function howButton(id: string, fresh: boolean, change: () => Promise<Answer> | void): { root: HTMLElement; update: (s: Session | undefined, there: boolean) => void } {
  const top = el('b'), sub = el('small'), open = button('', () => {}, 'how'), pop = el('div', 'howpop'), root = el('span', 'howbox', open, pop); let was = '', s: Session | undefined, there = false, timer = 0;
  open.popoverTargetElement = pop; // The browser opens and closes it: a click on the button while it is open closes it
  open.append(el('span', '', top, sub), el('i', '', '▾')); open.dataset.k = `how ${id}`; pop.popover = 'auto'; pop.role = 'dialog'; pop.ariaLabel = 'How this session works'; open.setAttribute('aria-haspopup', 'dialog');
  pop.addEventListener('toggle', (e) => { const on = (e as ToggleEvent).newState === 'open'; open.setAttribute('aria-expanded', String(on)); window.clearInterval(timer); if (on) { const look = (opened: boolean): void => { const read = askUsage(opened); draw(); void read.then(draw); }; look(true); place(); timer = window.setInterval(() => { if (!open.isConnected) window.clearInterval(timer); else if (!document.hidden) look(false); }, 10000); } });
  const place = (): void => { const r = open.getBoundingClientRect(); pop.style.left = `${Math.max(8, Math.min(r.right - pop.offsetWidth, innerWidth - pop.offsetWidth - 8))}px`; pop.style.top = `${Math.max(8, r.top - pop.offsetHeight - 8)}px`; };
  void askUsage(); // Claude Code takes some seconds to tell, so it is asked before the panel is opened
  window.addEventListener('resize', () => { if (pop.matches(':popover-open')) pop.hidePopover(); });
  const set = (c: Partial<How & { auto: boolean }>): void => { choose(id, { ...chosenFor(id), ...c }); draw(); void change(); };
  const row = (title: string, about: string, l: [string, string][], now: string | undefined, pick: (v: string) => void): HTMLElement => { const seg = el('div', 'seg', ...l.map(([v, t]) => { const b = button(t, () => pick(v)); b.dataset.k = `${title} ${v}`; b.setAttribute('aria-pressed', String(v === now)); b.disabled = there; return b; })); seg.role = 'group'; seg.ariaLabel = title; return el('div', 'part', el('h3', '', title), seg, ...(about ? [el('p', '', about)] : [])); };
  const draw = (): void => {
    const c = chosenFor(id), last = { model: s?.model, effort: s?.effort }, n = there ? { ...last, later: false } : next(c, last), text = label(n) || (fresh ? 'Your usual model' : 'Model not known yet'), mode = there ? 'Open in VS Code' : c.auto ? 'Auto' : 'Asks every time', says = s ? line(s) : '';
    const now = JSON.stringify([text, mode, n, last, there, says, startsAuto(), pop.matches(':popover-open') && usageStamp()]); if (now === was) return; was = now; top.textContent = text; const soon = s && s.live && runs(s.state) ? 'next step' : 'next message'; sub.textContent = n.later && !fresh ? `${mode} · ${soon}` : mode; open.title = `${text}, ${mode}`;
    const f = document.activeElement as HTMLElement | null, k = f && pop.contains(f) ? f.dataset.k : undefined, answered = label(last), usual = !there && !!(c.model || c.effort);
    pop.replaceChildren(el('div', 'now', el('b', '', text), el('span', '', fresh ? 'A new session' : says), ...(n.later && answered ? [el('span', '', `Its last answer came from ${answered}. This starts with its ${soon}.`)] : [])),
      row('Model', '', MODELS.map((m) => [m, big(m)]), MODELS.find((m) => n.model && same(m, n.model)), (model) => set({ model })), row('Effort', 'More effort thinks longer and uses more of your limit.', EFFORTS, n.effort, (effort) => set({ effort })),
      ...(there ? [el('p', 'there', 'It is open in VS Code. To change the model or the effort, type /model there.')] : [row('Commands and file changes', c.auto ? 'It works on its own. Claude Code checks each step, and may stop a risky one or ask you.' : 'It asks you here before each one.', [['ask', 'Ask me every time'], ['auto', 'Auto']], c.auto ? 'auto' : 'ask', (v) => set({ auto: v === 'auto' }))]),
      ...(there ? [] : [(() => { const box = el('input') as HTMLInputElement, l = el('label', 'every', box, 'Start every new session in Auto'); box.type = 'checkbox'; box.checked = startsAuto(); box.dataset.k = 'every'; box.onchange = () => { setStartsAuto(box.checked); if (fresh) set({ auto: box.checked }); else draw(); }; return l; })()]),
      usagePart(), ...(usual ? [(() => { const b = button('Back to my usual model and effort', () => set({ model: undefined, effort: undefined }), 'link'); b.dataset.k = 'usual'; return b; })()] : []));
    if (k) [...pop.querySelectorAll<HTMLElement>('[data-k]')].find((x) => x.dataset.k === k)?.focus(); if (pop.matches(':popover-open')) place();
  };
  return { root, update: (x, t) => { s = x; there = t; draw(); } };
}
