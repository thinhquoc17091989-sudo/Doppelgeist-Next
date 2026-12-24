/** The watch window: up to three sessions side by side, from one tool or several, and what each is doing now. */
import { $, ago, button, doing, el, MOST, watch, WATCH, watched, type Answer, type Session, type Tool } from './common';
import { portrait } from './sprite';

type Item = { kind: 'you' | 'said' | 'step'; at: number; text: string; command?: string; output?: string; failed?: boolean; open?: boolean };
type Watched = Answer & { feeds?: Record<string, Item[]> };
let tools: Tool[] = [], feeds: Record<string, Item[]> = {}, note = '', loaded = false;
const find = (id: string): [Tool, Session] | undefined => { for (const t of tools) { const s = t.sessions.find((x) => x.id === id); if (s) return [t, s]; } return undefined; };

function change(ids: string[]): void { watch(ids); draw(); void load(); }
let asked = 0;
async function load(): Promise<void> {
  const mine = ++asked; let a: Watched;
  try { a = await (await fetch(`api/ghosts/watch?ids=${watched().map(encodeURIComponent).join(',')}`)).json() as Watched; } catch { a = { ok: false, hint: 'Doppelgeist is not running any more. Open it again from VS Code.' }; }
  if (mine !== asked) return; // A newer request is on its way
  note = a.ok ? '' : a.hint ?? 'Not connected'; if (a.ok) { tools = a.tools ?? []; feeds = a.feeds ?? {}; loaded = true; } draw();
}
async function poll(): Promise<void> { if (!document.hidden) await load(); window.setTimeout(() => void poll(), 2000); }
async function jump(id: string): Promise<void> {
  $('sum').textContent = 'Opening it in VS Code…';
  try { const a = await (await fetch('api/ghosts/jump', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ id }) })).json() as Answer; $('sum').textContent = a.ok ? '' : a.hint ?? 'That did not work.'; } catch { $('sum').textContent = 'Doppelgeist is not running any more.'; }
}

function item(x: Item): HTMLElement {
  if (x.kind !== 'step') return el('div', x.kind, x.text);
  const e = el('div', x.failed ? 'step failed' : 'step', el('span', '', x.failed ? `${x.text} (failed)` : x.text)); if (x.command) e.append(el('pre', '', x.command)); if (x.output) e.append(el('pre', '', x.output)); return e;
}
function column(id: string): HTMLElement {
  const close = button('Close', () => change(watched().filter((x) => x !== id))); close.dataset.k = `close ${id}`; const got = find(id);
  if (!got) return el('section', 'col', el('div', 'top', el('div', '', el('h1', '', loaded ? 'This session is gone' : 'Loading…')), close));
  const [t, s] = got, feed = feeds[id] ?? [], works = s.state !== 'needs' && s.state !== 'rest', now = works ? feed.filter((x) => x.open).at(-1) : undefined; close.ariaLabel = `Close ${s.title}`;
  const out = el('section', `col ${s.state}`, el('div', 'top', portrait(t.look, s.state), el('div', '', el('h1', '', s.title), el('div', 'state', `${t.name} · ${doing(s)} · ${ago(s.since)}`)), close)); out.ariaLabel = `${t.name}: ${s.title}`;
  if (now) { const box = el('div', 'now', el('b', '', 'Running now'), now.text); if (now.command) box.append(el('pre', '', now.command)); out.append(box); }
  const list = el('div', 'feed', ...feed.filter((x) => x !== now).map(item)); list.dataset.scroll = id; list.tabIndex = 0; if (!feed.length) list.append(el('p', 'step', 'Nothing said yet.'));
  if (s.question) list.append(el('div', 'ask', el('b', '', 'It asks you'), el('p', '', s.question.text), el('ul', '', ...s.question.options.map((o) => el('li', '', o)))));
  const go = button(s.question ? 'Answer in VS Code' : 'Go to this session', () => void jump(id), 'main'); go.dataset.k = `go ${id}`; out.append(list, el('div', 'does', go)); return out;
}
/** The sessions to choose from: the open ones of every tool that is not hidden. */
function picker(ids: string[]): HTMLElement {
  const list = el('div', 'feed'), left = MOST - ids.length; list.dataset.scroll = 'add';
  for (const t of tools.filter((x) => !x.hidden)) { const l = t.sessions.filter((s) => s.live && !ids.includes(s.id)); if (!l.length) continue; list.append(el('h2', '', t.name)); for (const s of l) { const b = button(s.title, () => change([...watched(), s.id]), `session ${s.state}`); b.dataset.k = s.id; b.append(el('span', '', `${doing(s)} · ${ago(s.since)}`)); list.append(b); } }
  if (loaded && !list.children.length) list.append(el('p', 'step', 'No other open sessions.'));
  return el('section', 'col add', el('h1', '', ids.length ? `Add a session (${left} more)` : `Choose up to ${MOST} sessions`), list);
}

const shown = new Map<string, string>(), ends = new Map<string, number>();
function draw(): void {
  const box = $('cols'), ids = watched(), keys = ids.length < MOST ? [...ids, 'add'] : ids, minute = Math.floor(Date.now() / 60000); if (note || $('sum').textContent !== 'Opening it in VS Code…') $('sum').textContent = note;
  for (const c of [...box.children] as HTMLElement[]) if (!keys.includes(c.dataset.id!)) { c.remove(); shown.delete(c.dataset.id!); ends.delete(c.dataset.id!); }
  keys.forEach((k, i) => { // Only a column that says something new is built again: its scrolling and focus stay
    const is = JSON.stringify(k === 'add' ? [ids, tools.map((t) => [t.name, t.hidden, t.sessions.map((s) => [s.id, s.title, s.state, s.live, s.since])]), loaded, minute] : [find(k)?.[1], find(k)?.[0].name, find(k)?.[0].look, feeds[k], loaded, minute]), old = ([...box.children] as HTMLElement[]).find((c) => c.dataset.id === k);
    if (old && shown.get(k) === is) return; shown.set(k, is); const c = k === 'add' ? picker(ids) : column(k); c.dataset.id = k;
    const was = old?.querySelector<HTMLElement>('[data-scroll]'), y = was?.scrollTop ?? 0, end = !was || !ends.has(k) || was.scrollHeight - was.scrollTop - was.clientHeight < 40, focus = (document.activeElement as HTMLElement | null)?.dataset.k;
    if (old) old.replaceWith(c); else box.insertBefore(c, box.children[i] ?? null);
    const now = c.querySelector<HTMLElement>('[data-scroll]'); if (now) now.scrollTop = k !== 'add' && end ? now.scrollHeight : y; if (feeds[k]) ends.set(k, 1);
    if (focus) [...c.querySelectorAll<HTMLElement>('[data-k]')].find((x) => x.dataset.k === focus)?.focus();
  });
}
window.addEventListener('storage', (e) => { if (e.key === WATCH) { draw(); void load(); } });
document.addEventListener('visibilitychange', () => { if (!document.hidden) void load(); });
draw(); void poll();
