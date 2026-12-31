/** Architecture for one tool, asked for from the ghosts page or the backlog. It is a choice: nothing happens until the person says so. */
import { $, architectureOf, awaitMap, button, el, type Answer } from './common';
import { choose, chosenFor } from './how';
import { portrait } from './sprite';

type Ask = (path: string, body: object, doing?: string) => Promise<Answer & { url?: string }>;
type Target = { key: string; name: string; look: string; busy?: string };
/** How the person last let a map be drawn. Auto unless they chose to be asked. */
const WORKS = 'doppelgeist.setup.mode';

/** Opens a tool's architecture in this window. `draw`: also when it has none yet, to start one by hand. */
export function openProject(key: string, draw = false): void { location.href = `${architectureOf(key)}${draw ? '&draw' : ''}`; }

const option = (value: string, title: string, about: string, on: boolean): HTMLElement => { const i = el('input') as HTMLInputElement; i.type = 'radio'; i.name = 'how'; i.value = value; i.checked = on; return el('label', 'opt', i, el('span', '', el('b', '', title), el('small', '', about))); };
const pick = (i: HTMLInputElement, title: string, about: string): HTMLElement => el('label', 'opt', i, el('span', '', el('b', '', title), el('small', '', about)));
/** The dialog that sets a project up. `done` gets the session that draws the map, or '' when there is none. */
export function setUp(t: Target, ask: Ask, done: (id: string) => void, open = openProject): void {
  const d = $<HTMLDialogElement>('setup'), kiro = el('input') as HTMLInputElement, claude = el('input') as HTMLInputElement, copilot = el('input') as HTMLInputElement, auto = el('select') as HTMLSelectElement; kiro.type = claude.type = copilot.type = 'checkbox'; claude.checked = true; auto.ariaLabel = 'When it asks you';
  for (const [v, s] of [['auto', 'Auto: asks you little'], ['ask', 'Ask me every time']] as const) { const o = el('option', '', s) as HTMLOptionElement; o.value = v; auto.append(o); }
  auto.value = localStorage.getItem(WORKS) === 'ask' ? 'ask' : 'auto';
  const mode = el('label', 'mode', 'While it works', auto), how = el('fieldset', '', el('legend', '', 'How to begin'), option('code', 'Draw it from the code', 'A session reads the project and proposes a map. It is told to change no code.', true), option('self', 'Draw it myself', 'Opens the project’s page, where you start a diagram in Draw mode.', false));
  how.onchange = () => { mode.hidden = value() === 'self'; }; const value = (): string => (d.querySelector<HTMLInputElement>('input[name=how]:checked'))?.value ?? 'code';
  const go = button('Set up', () => void (async () => {
    go.disabled = true; const h = value(), self = h === 'self', a = await ask('backlog/map', { key: t.key, how: h, kiro: kiro.checked, claude: claude.checked, copilot: copilot.checked, mode: auto.value }, self ? '' : `${t.name} starts to draw its map…`); go.disabled = false; if (!a.ok) { why.textContent = a.hint ?? 'That did not work.'; return; }
    localStorage.setItem(WORKS, auto.value); if (a.id) { awaitMap(t.key, a.id); choose(a.id, { ...chosenFor(a.id), auto: auto.value === 'auto' }); } // What is written to it later goes the same way
    d.close(); done(a.id ?? ''); if (self) open(t.key, true);
  })(), 'main'), why = el('p', 'hot'); why.setAttribute('role', 'alert');
  const what = el('details', '', el('summary', '', 'What this adds to the project'), el('ul', '', ...[['proposals.md', 'the map, until you approve it'], ['architecture/', 'the map you approved'], ['.doppel/', 'a guide for the AI and Doppelgeist’s own notes'], ['.claude/, .mcp.json', 'for Claude, when chosen: added to what is there'], ['.kiro/', 'for Kiro, when chosen'], ['.github/, .mcp.json', 'for Copilot, when chosen']].map(([f, s]) => el('li', '', el('code', '', f!), ` ${s}`)))),
    ais = el('fieldset', '', el('legend', '', 'Who follows the map'), pick(claude, 'Claude', 'It reads the map before it changes the design, proposes changes to you, and hears when code and map differ.'), pick(kiro, 'Kiro', 'The same, with rules and hooks in .kiro/.'), pick(copilot, 'GitHub Copilot', 'It reads the map and can propose changes. Not yet: chat from here, or a word when code and map differ.'));
  d.setAttribute('aria-label', `Architecture for ${t.name}`); d.replaceChildren(el('div', 'top', portrait(t.look, 'read'), el('div', '', el('h1', '', `Architecture for ${t.name}`))), el('p', '', 'A map of the parts of this project and how they work together. You approve it, and later you see when the code moves away from it.'), how, mode, ais,
    ...(t.busy ? [el('p', 'note', `${t.name} is working on “${t.busy}”. That can go on: drawing the map only reads the code.`)] : []), what, why, el('div', 'does end', button('Not now', () => d.close()), go)); d.showModal();
}
