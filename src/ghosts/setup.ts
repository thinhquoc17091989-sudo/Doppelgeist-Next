/** Architecture for one tool, asked for from the ghosts page or the backlog. It is a choice: nothing happens until the person says so. */
import { $, button, el, type Answer, type Arch } from './common';
import { portrait } from './sprite';

type Ask = (path: string, body: object, doing?: string) => Promise<Answer & { url?: string }>;
type Target = { key: string; name: string; look: string; busy?: string };

/** Opens a tool's own architecture page. An editor panel shows one address only, so from there it goes to the browser. */
export async function openProject(key: string, ask: Ask): Promise<void> {
  const panel = window.top !== window, w = panel ? null : window.open('', `doppelgeist-${key.replace(/\W/g, '').slice(-40)}`); // Opened by the click itself, or it is blocked as a pop-up
  const a = await ask('project', { key, browser: panel }, 'Opening its architecture…'); if (!a.ok || !a.url) { w?.close(); return; }
  const url = new URL(a.url, location.href).href; if (w) w.location.href = url; else location.href = url;
}

const option = (value: string, title: string, about: string, on: boolean): HTMLElement => { const i = el('input') as HTMLInputElement; i.type = 'radio'; i.name = 'how'; i.value = value; i.checked = on; return el('label', 'opt', i, el('span', '', el('b', '', title), el('small', '', about))); };
/** The dialog that sets a project up. `done` gets the session that draws the map, or '' when there is none. */
export function setUp(t: Target, ask: Ask, done: (id: string) => void): void {
  const d = $<HTMLDialogElement>('setup'), kiro = el('input') as HTMLInputElement, auto = el('select') as HTMLSelectElement; kiro.type = 'checkbox'; auto.ariaLabel = 'When it asks you';
  for (const [v, s] of [['ask', 'Ask me every time'], ['auto', 'Auto']] as const) { const o = el('option', '', s) as HTMLOptionElement; o.value = v; auto.append(o); }
  const mode = el('label', 'mode', 'While it works', auto), how = el('fieldset', '', el('legend', '', 'How to begin'), option('code', 'Draw it from the code', 'A session reads the project and proposes a map. It is told to change no code.', true), option('self', 'Draw it myself', 'Opens the project’s page, where you start a diagram in Draw mode.', false));
  how.onchange = () => { mode.hidden = value() === 'self'; }; const value = (): string => (d.querySelector<HTMLInputElement>('input[name=how]:checked'))?.value ?? 'code';
  const go = button('Set up', () => void (async () => {
    go.disabled = true; const h = value(), self = h === 'self', a = await ask('backlog/map', { key: t.key, how: h, kiro: kiro.checked, mode: auto.value }, self ? '' : `${t.name} starts to draw its map…`); go.disabled = false; if (!a.ok) { why.textContent = a.hint ?? 'That did not work.'; return; } d.close(); done(a.id ?? ''); if (self) void openProject(t.key, ask);
  })(), 'main'), why = el('p', 'hot'); why.setAttribute('role', 'alert');
  const what = el('details', '', el('summary', '', 'What this adds to the project'), el('ul', '', ...[['proposals.md', 'the map, until you approve it'], ['architecture/', 'the map you approved'], ['.doppel/', 'a guide for the AI and Doppelgeist’s own notes']].map(([f, s]) => el('li', '', el('code', '', f!), ` ${s}`))), el('label', 'kiro', kiro, 'Also set it up for Kiro (rules and hooks in .kiro/)'));
  d.setAttribute('aria-label', `Architecture for ${t.name}`); d.replaceChildren(el('div', 'top', portrait(t.look, 'read'), el('div', '', el('h1', '', `Architecture for ${t.name}`))), el('p', '', 'A map of the parts of this project and how they work together. You approve it, and later you see when the code moves away from it.'), how, mode,
    ...(t.busy ? [el('p', 'note', `${t.name} is working on “${t.busy}”. That can go on: drawing the map only reads the code.`)] : []), what, why, el('div', 'does end', button('Not now', () => d.close()), go)); d.showModal();
}
export const ARCH: Record<Arch, string> = { on: 'Open', check: 'Check the map', no: 'Set up…' };
