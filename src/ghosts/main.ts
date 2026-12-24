/** The ghosts page: every tool on this computer on one track, and a click to the session that needs you. */
import { MORE, race, type Racer } from './circuit';
import { Queue, STATES } from './queue';
import { $, active, ago, backlogOf, button, DOES, doing, el, line, mini, openWatch as openSessions, runs, type Answer, type Tool } from './common';
import { ARCH, openProject, setUp } from './setup';
import { portrait, type State } from './sprite';
import { words } from './words';

let tools: Tool[] = [], looks: string[] = [], picked = '', session = '', editing = false, listed: State | null = null, drawn = '', offline = false, busy = false;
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

/** How many sessions the panel lists before “more”: what the picked one says has to stay in sight. */
const FEW = 3;
let every = false;
function pick(key: string, id = ''): void { every = false; picked = key; session = id; editing = false; listed = null; draw(true); }
const openWatch = (id = ''): void => openSessions(id, toast);
function nextNeeding(): void { const l = onTrack().filter((t) => t.needs > 0), i = l.findIndex((t) => t.key === picked), t = l[(i + 1) % l.length]; if (t) pick(t.key); }

function draw(force = false): void {
  const l = onTrack(), needs = l.filter((t) => t.needs > 0).length;
  if (!tool()) { picked = ''; session = ''; editing = false; } // Then the panel shows all of them
  places = queue.places(l.map((t): Racer => { const live = t.sessions.filter((s) => s.live); return { key: t.key, name: t.name, look: t.look, state: t.state, count: live.length, waiting: t.needs > 0, question: t.sessions.some((s) => s.question !== null) }; }), picked);
  // The page is built again only when it says something new, so focus, scrolling and typing survive the polls.
  const now = JSON.stringify([tools, picked, session, every, editing, listed, showHidden, offline, busy, Math.floor(Date.now() / 60000)]); if (now === drawn || (editing && !force)) return; drawn = now;
  $('sum').textContent = offline ? 'Not connected' : l.length ? `${l.length} ${l.length === 1 ? 'tool' : 'tools'}, ${l.reduce((n, t) => n + t.sessions.filter((s) => s.live).length, 0)} open sessions` : '';
  $('arch').hidden = tools.find((t) => t.here)?.project?.arch === 'no'; const n = $('needs'); n.hidden = !needs; n.textContent = needs === 1 ? '1 needs you' : `${needs} need you`;
  const e = $('empty'); e.hidden = l.length > 0; e.textContent = offline ? 'Doppelgeist is not running any more. Open it again from VS Code.' : tools.length ? 'All your ghosts are hidden. Open “Hidden” on the right to show one again.' : 'No Claude Code sessions in the last seven days. Start one in any folder and its ghost appears here.';
  keepFocus($('more'), () => $('more').replaceChildren(...STATES.flatMap((s) => { const k = places[s].more.length; if (!k) return []; const b = button(`+${k}`, () => { listed = listed === s ? null : s; draw(true); }); b.dataset.k = s; b.ariaLabel = `${k} more: ${DOES[s]}`; b.style.left = `${MORE[s][0] * 100}%`; b.style.top = `${MORE[s][1] * 100}%`; return [b]; })));
  drawList(); drawPanel();
}
/** Building a part again takes the focus away; this puts it back on the same button. */
function keepFocus(box: HTMLElement, build: () => void): void {
  const a = document.activeElement as HTMLElement | null, k = a && box.contains(a) ? a.dataset.k : undefined, y = box.scrollTop; build(); box.scrollTop = y;
  if (k) [...box.querySelectorAll<HTMLElement>('[data-k]')].find((x) => x.dataset.k === k)?.focus();
}

function drawList(): void {
  const box = $('list'); box.hidden = !listed; if (!listed) { box.replaceChildren(); return; }
  const row = (t: Tool): HTMLElement => { const b = button('', () => pick(t.key), `row ${t.needs ? 'needs' : t.state}`); b.dataset.k = t.key; b.title = t.folder; b.append(portrait(t.look, t.state), el('b', '', t.name), el('span', '', t.needs && t.state !== 'needs' ? 'Needs you too' : '')); return b; };
  keepFocus(box, () => box.replaceChildren(el('h2', '', DOES[listed!]), ...onTrack().filter((t) => t.state === listed).map(row)));
}

/** Every ghost: what runs, what needs you, and the rest. A tool that runs while another of its sessions waits is in both. */
let showHidden = false;
function overview(): HTMLElement[] {
  const l = onTrack(), out: HTMLElement[] = [el('h1', '', 'All ghosts')], group = (title: string, n: number): HTMLElement => el('h2', 'group', el('span', '', title), el('span', '', String(n)));
  const card = (t: Tool, kind: 'runs' | 'waits' | 'rests'): HTMLElement => {
    const s = t.sessions.filter((x) => (kind === 'runs' ? runs(x.state) : kind === 'waits' ? x.state === 'needs' : true)), x = s[0]!, b = button('', () => pick(t.key, x.id), `ghost ${kind}`), text = el('span', '', el('b', '', t.name)); b.dataset.k = `${kind} ${t.key}`; b.title = t.folder;
    if (kind === 'runs') text.append(el('i', 'go', line(x)), el('i', '', s.length > 1 ? `${x.title}, and ${s.length - 1} more` : x.title)); if (kind === 'waits') text.append(el('i', 'hot', s.length > 1 ? `${s.length} sessions need you` : doing(x)), el('i', '', `${x.title} · ${ago(x.since)}`));
    b.append(mini(t.look, kind === 'runs' ? x.state : kind === 'waits' ? 'needs' : 'rest'), text); return b;
  };
  const go = l.filter((t) => t.sessions.some((s) => runs(s.state))), wait = l.filter((t) => t.needs > 0), rest = l.filter((t) => t.state === 'rest'), hidden = tools.filter((t) => t.hidden);
  if (l.length) out.push(group('Running now', go.length), ...(go.length ? go.map((t) => card(t, 'runs')) : [el('p', 'folder', 'Nothing runs at the moment.')])); if (wait.length) out.push(group('Needs you', wait.length), ...wait.map((t) => card(t, 'waits')));
  if (rest.length) out.push(group('Resting', rest.length), el('div', 'quiet', ...rest.map((t) => card(t, 'rests'))));
  if (hidden.length) { const b = button(`Hidden (${hidden.length})`, () => { showHidden = !showHidden; draw(true); }); b.dataset.k = 'hidden'; b.setAttribute('aria-expanded', String(showHidden)); out.push(el('div', 'does', b)); if (showHidden) out.push(...hidden.map((t) => { const r = button('', () => void send('/change', { key: t.key, hidden: false }, `${t.name} is back.`), 'row'); r.dataset.k = `hidden ${t.key}`; r.title = t.folder; r.append(portrait(t.look, t.state), el('b', '', t.name), el('span', '', 'Show again')); return r; })); }
  return out;
}

function drawPanel(): void {
  const box = $('panel'), t = tool(); if (!t) { keepFocus(box, () => box.replaceChildren(...overview())); return; }
  const all = active(t.sessions), s = all.find((x) => x.id === session) ?? all[0]!, out: Node[] = [], part = (title: string, ...kids: (Node | string)[]): void => { out.push(el('h2', '', title), ...kids.map((k) => typeof k === 'string' ? el('p', '', k) : k)); };
  const edit = button(editing ? 'Close' : 'Edit', () => { editing = !editing; draw(true); }); edit.dataset.k = 'edit'; edit.ariaLabel = editing ? 'Close editing' : `Edit ${t.name}`;
  const back = button('‹ All ghosts', () => pick('')); back.dataset.k = 'back'; const hide = button('Hide this tool', () => { editing = false; void send('/change', { key: t.key, hidden: true }, `${t.name} is hidden. “Hidden” under all ghosts shows it again.`).then((done) => { if (done && picked === t.key) pick(''); }); }); hide.dataset.k = 'hide'; hide.title = 'Take it off the track and out of the session window. Its sessions go on.'; hide.disabled = busy; out.push(el('div', 'back', back, hide), el('div', 'top', portrait(t.look, t.state), el('div', '', el('h1', '', t.name), el('div', 'folder', t.folder)), edit)); if (editing) out.push(form(t));
  if (t.project) out.push(project(t, t.project));
  out.push(el('h2', '', t.sessions.length === 1 ? '1 session' : `${t.sessions.length} sessions`));
  const rest = all.slice(FEW).filter((x) => x !== s);
  for (const x of every ? all : all.filter((y) => !rest.includes(y))) { const b = button(x.title, () => { session = x.id; const fold = every; every = false; draw(true); if (fold) box.scrollTop = 0; }, `session ${x.state}`); b.dataset.k = x.id; b.setAttribute('aria-pressed', String(x === s)); b.append(el('span', '', line(x))); out.push(b); }
  if (rest.length) { const n = rest.filter((x) => x.state === 'needs').length, b = button(every ? 'Show fewer' : `${rest.length} more${n ? `, ${n} ${n === 1 ? 'needs' : 'need'} you` : ''}`, () => { every = !every; draw(true); }, 'more'); b.dataset.k = 'more'; b.setAttribute('aria-expanded', String(every)); out.push(b); }
  if (s.question) { const a = el('div', 'ask', el('b', '', 'It asks you'), el('p', '', s.question.text)); if (s.question.options.length) a.append(el('ul', '', ...s.question.options.map((o) => el('li', '', o)))); out.push(a); }
  const go = s.chat ? button(s.question ? 'Answer it' : 'Open its chat', () => openWatch(s.id), 'main') : button(s.question ? 'Answer in VS Code' : s.live ? 'Go to this session' : 'Open this session again', () => void send('/jump', { id: s.id }, 'Opening it in VS Code…'), 'main'), does = el('div', 'does', go); go.dataset.k = 'go'; go.disabled = busy;
  if (s.state === 'needs' && !s.question) { const r = button('Let it rest', () => void send('/rest', { id: s.id })); r.dataset.k = 'rest'; r.title = 'It stops asking for you until it does something new'; r.disabled = busy; does.append(r); }
  const see = button(s.live ? 'Watch' : 'Continue here', () => openWatch(s.id)); see.dataset.k = 'watch'; see.title = 'See and chat with it in its own window, beside up to two others'; if (!s.chat) does.append(see);
  out.push(does);
  if (s.asked) part('You asked', s.asked); if (s.steps.length) part('Latest steps', el('ul', '', ...s.steps.map((x) => el('li', '', x)))); if (s.said) part('It said', words(s.said));
  keepFocus(box, () => box.replaceChildren(...out));
}
/** The project behind a ghost: its architecture, when it has one or the person wants one, and its backlog. */
const act = async (path: string, body: object, doing = ''): Promise<Answer & { url?: string }> => { if (doing) toast(doing); const a = await call(`/${path}`, body); if (!a.ok) toast(a.hint ?? 'That did not work.'); return a; };
function project(t: Tool, p: NonNullable<Tool['project']>): HTMLElement {
  const says = p.drawing ? 'A session draws the first map' : { on: 'Drawn and approved', check: 'A map waits for you to look at it', no: 'Not used' }[p.arch], b = button(ARCH[p.arch], () => { if (p.arch === 'no') setUp({ key: t.key, name: t.name, look: t.look, busy: t.sessions.find((s) => runs(s.state))?.title }, act, () => void call().then(take)); else void openProject(t.key, act); }, p.arch === 'check' ? 'main' : ''); b.dataset.k = 'arch'; b.hidden = p.drawing && p.arch === 'no';
  const a = el('a', 'button', 'Open') as HTMLAnchorElement; a.href = backlogOf(t.key); a.dataset.k = 'backlog'; a.ariaLabel = `Open the backlog of ${t.name}`;
  return el('div', 'project', el('div', p.arch, el('span', '', el('b', '', 'Architecture'), el('small', p.drawing ? 'go' : '', says)), b), el('div', '', el('span', '', el('b', '', 'Backlog'), el('small', '', p.next || p.ideas ? `${p.next} up next, ${p.ideas} ${p.ideas === 1 ? 'idea' : 'ideas'}` : 'Nothing planned yet')), a));
}
function form(t: Tool): HTMLElement {
  const name = el('input') as HTMLInputElement; name.id = 'name'; name.value = t.name; name.maxLength = 60; const label = el('label', '', 'Name') as HTMLLabelElement; label.htmlFor = 'name';
  const all = el('div', 'looks', ...looks.map((l, i) => { const b = button('', () => void send('/change', { key: t.key, look: l, name: name.value })); b.dataset.k = l; b.append(portrait(l, 'read')); b.ariaLabel = `Ghost ${i + 1}`; b.setAttribute('aria-pressed', String(l === t.look)); return b; }));
  const ok = el('button', 'main', 'Save name') as HTMLButtonElement, f = el('form', '', label, name, all, el('div', 'does', ok)) as HTMLFormElement;
  f.onsubmit = (e) => { e.preventDefault(); editing = false; void send('/change', { key: t.key, name: name.value }); }; return f;
}

$('needs').onclick = nextNeeding;
$('watch').onclick = () => openWatch();
document.addEventListener('keydown', (e) => { if (e.key !== 'Escape') return; if (listed) { listed = null; draw(true); } else if (editing) { editing = false; draw(true); } else if (picked) pick(''); });
document.addEventListener('visibilitychange', () => { if (!document.hidden && !busy) { const at = turn; void call().then((a) => { if (at === turn && a.ok) take(a); }); } });
race($<HTMLCanvasElement>('race'), () => ({ places, picked }), (key) => pick(key));
void poll();
