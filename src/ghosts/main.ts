/** The ghosts page: every tool on this computer on one track, and a click to the session that needs you. */
import { MORE, W, H, race, type Racer } from './circuit';
import { Queue, STATES } from './queue';
import { portrait, type State } from './sprite';

type Session = { id: string; title: string; live: boolean; since: number; state: State; asked: string; steps: string[]; said: string; question: { text: string; options: string[] } | null };
type Tool = { key: string; name: string; folder: string; look: string; state: State; hidden: boolean; here: boolean; sessions: Session[] };
type Answer = { ok: boolean; hint?: string; tools?: Tool[]; looks?: string[] };

const $ = <T extends HTMLElement>(id: string): T => document.getElementById(id) as T;
/** Everything shown comes from transcripts, so it only ever goes in as text. */
const el = (tag: string, cls = '', ...kids: (Node | string)[]): HTMLElement => { const e = document.createElement(tag); if (cls) e.className = cls; e.append(...kids); return e; };
const button = (text: string, act: () => void, cls = ''): HTMLButtonElement => { const b = el('button', cls, text) as HTMLButtonElement; b.type = 'button'; b.onclick = act; return b; };
const DOES: Record<State, string> = { needs: 'Needs you', test: 'Testing', build: 'Building', read: 'Reading', rest: 'Resting' };
const ago = (t: number): string => { const m = Math.floor((Date.now() - t) / 60000); return m < 1 ? 'just now' : m < 60 ? `${m} min ago` : m < 1440 ? `${Math.floor(m / 60)} h ago` : `${Math.floor(m / 1440)} d ago`; };
const doing = (s: Session): string => s.state === 'needs' ? (s.question ? 'Has a question' : 'Finished, waiting for you') : s.state === 'rest' ? (s.live ? 'Resting' : 'Closed') : DOES[s.state];

let tools: Tool[] = [], looks: string[] = [], picked = '', session = '', editing = false, listed: State | 'all' | null = null, drawn = '', offline = false, busy = false;
const queue = new Queue();
let places = queue.places<Racer>([], '');
const onTrack = (): Tool[] => tools.filter((t) => !t.hidden);
const tool = (): Tool | undefined => tools.find((t) => t.key === picked);

let toastTimer = 0;
function toast(text: string): void { const t = $('toast'); t.textContent = text; t.hidden = false; clearTimeout(toastTimer); toastTimer = window.setTimeout(() => { t.hidden = true; }, 5000); }
async function call(path = '', body?: object): Promise<Answer> {
  try { const r = await fetch(`api/ghosts${path}`, body ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) } : {}); return await r.json() as Answer; } catch { return { ok: false, hint: 'Doppelgeist is not running any more. Open it again from VS Code.' }; }
}
function take(a: Answer): void { if (a.looks) looks = a.looks; if (a.tools) tools = a.tools; draw(); }
/** Sends one change. Only one at a time, and a poll that was already on its way must not undo it. */
let turn = 0;
async function send(path: string, body: object, done = ''): Promise<boolean> {
  if (busy) return false; busy = true; turn++; draw(true); const a = await call(path, body); busy = false; turn++;
  if (!a.ok) toast(a.hint ?? 'That did not work.'); else if (done) toast(done); take(a); draw(true); return a.ok;
}
async function poll(): Promise<void> {
  if (!document.hidden && !busy) { const at = turn, a = await call(); if (at === turn) { offline = !a.ok; if (a.ok) take(a); else draw(); } }
  window.setTimeout(() => void poll(), 3000);
}

function pick(key: string, id = ''): void { picked = key; session = id; editing = false; listed = null; draw(true); }
function nextNeeding(): void { const l = onTrack().filter((t) => t.state === 'needs'), i = l.findIndex((t) => t.key === picked), t = l[(i + 1) % l.length]; if (t) pick(t.key); }

function draw(force = false): void {
  const l = onTrack(), needs = l.filter((t) => t.state === 'needs').length;
  if (!tool()) { const first = l.find((t) => t.state === 'needs') ?? l.find((t) => t.state !== 'rest') ?? l[0]; picked = first?.key ?? ''; session = ''; editing = false; }
  places = queue.places(l.map((t): Racer => { const live = t.sessions.filter((s) => s.live); return { key: t.key, name: t.name, look: t.look, state: t.state, count: live.length, waiting: live.some((s) => s.state === 'needs'), question: t.sessions[0]?.question !== null }; }), picked);
  // The page is built again only when it says something new, so focus, scrolling and typing survive the polls.
  const now = JSON.stringify([tools, picked, session, editing, listed, offline, busy, Math.floor(Date.now() / 60000)]); if (now === drawn || (editing && !force)) return; drawn = now;
  $('sum').textContent = offline ? 'Not connected' : l.length ? `${l.length} ${l.length === 1 ? 'tool' : 'tools'}, ${l.reduce((n, t) => n + t.sessions.filter((s) => s.live).length, 0)} open sessions` : '';
  const n = $('needs'); n.hidden = !needs; n.textContent = needs === 1 ? '1 needs you' : `${needs} need you`;
  const e = $('empty'); e.hidden = l.length > 0; e.textContent = offline ? 'Doppelgeist is not running any more. Open it again from VS Code.' : tools.length ? 'All your ghosts are hidden. Open “All tools” to show one again.' : 'No Claude Code sessions in the last seven days. Start one in any folder and its ghost appears here.';
  keepFocus($('more'), () => $('more').replaceChildren(...STATES.flatMap((s) => { const k = places[s].more.length; if (!k) return []; const b = button(`+${k}`, () => { listed = listed === s ? null : s; draw(true); }); b.dataset.k = s; b.ariaLabel = `${k} more: ${DOES[s]}`; b.style.left = `${MORE[s][0] / W * 100}%`; b.style.top = `${MORE[s][1] / H * 100}%`; return [b]; })));
  $('all').setAttribute('aria-expanded', String(listed === 'all')); drawList(); drawPanel();
}
/** Building a part again takes the focus away; this puts it back on the same button. */
function keepFocus(box: HTMLElement, build: () => void): void {
  const a = document.activeElement as HTMLElement | null, k = a && box.contains(a) ? a.dataset.k : undefined, y = box.scrollTop; build(); box.scrollTop = y;
  if (k) [...box.querySelectorAll<HTMLElement>('[data-k]')].find((x) => x.dataset.k === k)?.focus();
}

function drawList(): void {
  const box = $('list'); box.hidden = !listed; if (!listed) { box.replaceChildren(); return; }
  const row = (t: Tool): HTMLElement => { const b = button('', () => { if (t.hidden) void send('/change', { key: t.key, hidden: false }, `${t.name} is back.`); else pick(t.key); }, `row ${t.state}`); b.dataset.k = t.key; b.title = t.folder; b.append(portrait(t.look, t.state), el('b', '', t.name), el('span', '', t.hidden ? 'Show again' : '')); return b; };
  const group = (title: string, l: Tool[]): HTMLElement[] => l.length ? [el('h2', '', title), ...l.map(row)] : [];
  keepFocus(box, () => box.replaceChildren(...(listed === 'all' ? STATES.flatMap((s) => group(DOES[s], onTrack().filter((t) => t.state === s))).concat(group('Hidden', tools.filter((t) => t.hidden))) : group(DOES[listed!], onTrack().filter((t) => t.state === listed)))));
}

function drawPanel(): void {
  const box = $('panel'), t = tool(); if (!t) { box.replaceChildren(); return; }
  const s = t.sessions.find((x) => x.id === session) ?? t.sessions[0]!, out: Node[] = [], part = (title: string, ...kids: (Node | string)[]): void => { out.push(el('h2', '', title), ...kids.map((k) => typeof k === 'string' ? el('p', '', k) : k)); };
  const edit = button(editing ? 'Close' : 'Edit', () => { editing = !editing; draw(true); }); edit.dataset.k = 'edit'; edit.ariaLabel = editing ? 'Close editing' : `Edit ${t.name}`;
  out.push(el('div', 'top', portrait(t.look, t.state), el('div', '', el('h1', '', t.name), el('div', 'folder', t.folder)), edit)); if (editing) out.push(form(t));
  out.push(el('h2', '', t.sessions.length === 1 ? '1 session' : `${t.sessions.length} sessions`));
  for (const x of t.sessions) { const b = button(x.title, () => { session = x.id; draw(true); }, `session ${x.state}`); b.dataset.k = x.id; b.setAttribute('aria-pressed', String(x === s)); b.append(el('span', '', `${doing(x)} · ${ago(x.since)}`)); out.push(b); }
  if (s.question) { const a = el('div', 'ask', el('b', '', 'It asks you'), el('p', '', s.question.text)); if (s.question.options.length) a.append(el('ul', '', ...s.question.options.map((o) => el('li', '', o)))); out.push(a); }
  const go = button(s.question ? 'Answer in VS Code' : s.live ? 'Go to this session' : 'Open this session again', () => void send('/jump', { id: s.id }, 'Opening it in VS Code…'), 'main'), does = el('div', 'does', go); go.dataset.k = 'go'; go.disabled = busy;
  if (s.state === 'needs' && !s.question) { const r = button('Let it rest', () => void send('/rest', { id: s.id })); r.dataset.k = 'rest'; r.title = 'It stops asking for you until it does something new'; r.disabled = busy; does.append(r); }
  if (t.here) { const a = el('a', 'button', 'Architecture') as HTMLAnchorElement; a.href = './'; a.dataset.k = 'arch'; does.append(a); } out.push(does);
  if (s.asked) part('You asked', s.asked); if (s.steps.length) part('Latest steps', el('ul', '', ...s.steps.map((x) => el('li', '', x)))); if (s.said) part('It said', s.said);
  keepFocus(box, () => box.replaceChildren(...out));
}
function form(t: Tool): HTMLElement {
  const name = el('input') as HTMLInputElement; name.id = 'name'; name.value = t.name; name.maxLength = 60; const label = el('label', '', 'Name') as HTMLLabelElement; label.htmlFor = 'name';
  const all = el('div', 'looks', ...looks.map((l, i) => { const b = button('', () => void send('/change', { key: t.key, look: l, name: name.value })); b.dataset.k = l; b.append(portrait(l, 'read')); b.ariaLabel = `Ghost ${i + 1}`; b.setAttribute('aria-pressed', String(l === t.look)); return b; }));
  const ok = el('button', 'main', 'Save name') as HTMLButtonElement, hide = button('Hide from the track', () => { editing = false; void send('/change', { key: t.key, hidden: true }, `${t.name} is hidden. “All tools” shows it again.`).then((done) => { if (done && picked === t.key) { picked = ''; draw(true); } }); }), f = el('form', '', label, name, all, el('div', 'does', ok, hide)) as HTMLFormElement;
  f.onsubmit = (e) => { e.preventDefault(); editing = false; void send('/change', { key: t.key, name: name.value }); }; return f;
}

$('needs').onclick = nextNeeding;
$('all').onclick = () => { listed = listed === 'all' ? null : 'all'; draw(true); };
document.addEventListener('keydown', (e) => { if (e.key !== 'Escape') return; if (listed) { listed = null; draw(true); $('all').focus(); } else if (editing) { editing = false; draw(true); } });
document.addEventListener('visibilitychange', () => { if (!document.hidden && !busy) { const at = turn; void call().then((a) => { if (at === turn && a.ok) take(a); }); } });
race($<HTMLCanvasElement>('race'), () => ({ places, picked }), (key) => pick(key));
void poll();
