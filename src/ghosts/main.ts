/** The ghosts page: every tool on this computer, its ghost on the hunt, and a click to the session that needs you. */
import { $, active, ago, backlogOf, button, doing, el, line, mini, openWatch as openSessions, runs, type Answer, type Session, type Tool } from './common';
import { openProject, setUp } from './setup';
import { createFirst } from './first';
import { rail } from './rail';
import { askFirst, type Place } from './start';
import { NEW } from './chat';
import { pen } from './rename';
import { label } from './how';
import { portrait } from './sprite';
import { createHunt } from './hunt/view';
import type { Output } from './made';
import { toOpen, type Review } from './review';
import { words } from './words';

let tools: Tool[] = [], looks: string[] = [], picked = '', session = '', editing = false, drawn = '', offline = false, busy = false;
const onTrack = (): Tool[] => tools.filter((t) => !t.hidden);
const tool = (): Tool | undefined => tools.find((t) => t.key === picked);

let toastTimer = 0;
function toast(text: string): void { const t = $('toast'); t.textContent = text; t.hidden = false; clearTimeout(toastTimer); toastTimer = window.setTimeout(() => { t.hidden = true; }, 5000); }
async function call(path = '', body?: object): Promise<Answer> {
  try { const r = await fetch(`api/ghosts${path}`, body ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) } : {}); return await r.json() as Answer; } catch { return { ok: false, hint: 'Doppelgeist is not running any more. Open it again from VS Code.' }; }
}
function take(a: Answer): void { if (a.looks) looks = a.looks; if (a.tools) { tools = a.tools; bar.take(tools); hunt.take(tools); first.take(tools); } draw(); }
/** Without any session the first one is offered. `start` is the place another page sent the person here for. */
let start = new URLSearchParams(location.search).get('start') as Place['what'] | null; if (start) history.replaceState(null, '', 'ghosts.html');
/** Until the first answer the page stays empty: somebody new would see a hunt without ghosts for a moment. */
const clear = (): void => document.body.classList.remove('unknown');
async function offer(): Promise<void> { if (tools.length) { start = null; return; } const at = turn, f = await askFirst(); if (f && at === turn && !tools.length) { first.show(f, start ?? undefined); start = null; } }
/** Sends one change. Only one at a time, and a poll that was already on its way must not undo it. */
let turn = 0;
async function send(path: string, body: object, done = ''): Promise<boolean> {
  if (busy) return false; busy = true; turn++; draw(true); const a = await call(path, body); busy = false; turn++;
  if (!a.ok) toast(a.hint ?? 'That did not work.'); else if (done) toast(done); take(a); draw(true); return a.ok;
}
const rename = async (id: string, name: string): Promise<Answer> => { turn++; const a = await call('/rename', { id, name }); turn++; if (a.ok) take(a); return a; };
async function poll(): Promise<void> {
  if (!document.hidden && !busy) { const at = turn, a = await call(); if (at === turn) { offline = !a.ok; if (a.ok) { take(a); await offer(); } else draw(); clear(); } }
  window.setTimeout(() => void poll(), 3000);
}

/** How many sessions the panel lists before “more”: what the picked one says has to stay in sight. */
const FEW = 3;
let every = false, whole = false, tab: 'talk' | 'quest' | 'gear' = 'talk';
/** Another ghost keeps the tab, to compare them, unless it needs you. */
function pick(key: string, id = ''): void { const asks = tools.find((t) => t.key === key)?.sessions.find((s) => s.state === 'needs')?.id; if (id || !picked || asks) tab = 'talk'; every = whole = false; $('panel').scrollTop = 0; picked = key; session = id || asks || ''; editing = false; hunt.select(key); draw(true); }
function show(k: typeof tab): void { tab = k; $('panel').scrollTop = 0; draw(true); }
const openWatch = (id: string): void => openSessions(id, toast);
function nextNeeding(): void { const l = onTrack().filter((t) => t.needs > 0), i = l.findIndex((t) => t.key === picked), t = l[(i + 1) % l.length]; if (t) pick(t.key); }

const bar = rail({ mode: 'ghosts', feeds: true, tool: () => picked });
const hunt = createHunt($('hunt'), { pick: (key, id) => pick(key, id), dress: (key) => { pick(key); show('gear'); }, quest: (key) => { pick(key); show('quest'); }, say: toast, changed: () => draw() });
const first = createFirst($('first'), { call: (path, body) => call(path, body), say: toast, began: (key) => hunt.begin(key), armed: (key, cls) => hunt.begin(key, cls), done: (key, id) => { turn++; void call().then((a) => { turn++; if (a.ok) take(a); pick(key, id); }); } }); // `turn`: an older answer must not take the session away again

function draw(force = false): void {
  const l = onTrack(), needs = l.filter((t) => t.needs > 0).length;
  if (!tool()) { picked = ''; session = ''; editing = false; } bar.draw(); // Then the panel shows all of them
  // The page is built again only when it says something new, so focus, scrolling and typing survive the polls.
  const now = JSON.stringify([tools, picked, session, every, whole, tab, editing, showHidden, offline, busy, result, hunt.stamp(picked), Math.floor(Date.now() / 60000)]); if (now === drawn || ((editing || document.activeElement?.closest('#panel input')) && !force)) return; drawn = now;
  $('sum').textContent = offline ? 'Not connected' : l.length ? `${l.length} ${l.length === 1 ? 'tool' : 'tools'}, ${l.reduce((n, t) => n + t.sessions.filter((s) => s.live).length, 0)} open sessions` : '';
  const n = $('needs'); n.hidden = !needs; n.textContent = needs === 1 ? '1 needs you' : `${needs} need you`;
  const e = $('empty'); e.hidden = l.length > 0 || (!offline && !tools.length); e.textContent = offline ? 'Doppelgeist is not running any more. Open it again from VS Code.' : tools.length ? 'All your ghosts are hidden. Open “Hidden” on the right to show one again.' : '';
  drawPanel();
}
/** Building a part again takes the focus away; this puts it back on the same button. */
function keepFocus(box: HTMLElement, build: () => void): void {
  const a = document.activeElement as HTMLElement | null, k = a && box.contains(a) ? a.dataset.k : undefined, y = box.scrollTop; build(); box.scrollTop = y;
  if (k) [...box.querySelectorAll<HTMLElement>('[data-k]')].find((x) => x.dataset.k === k)?.focus();
}

/** Every ghost: what runs, what needs you, and the rest. A tool that runs while another of its sessions waits is in both. */
let showHidden = false;
function overview(): HTMLElement[] {
  const l = onTrack(), out: HTMLElement[] = [el('h1', '', 'All ghosts')], group = (title: string, n: number): HTMLElement => el('h2', 'group', el('span', '', title), el('span', '', String(n)));
  const card = (t: Tool, kind: 'runs' | 'waits' | 'rests'): HTMLElement => {
    const s = t.sessions.filter((x) => (kind === 'runs' ? runs(x.state) : kind === 'waits' ? x.state === 'needs' : true)), x = s[0]!, /* None yet, for a project that was just added: it rests */ b = button('', () => pick(t.key, x?.id), `ghost ${kind}`), text = el('span', '', el('b', '', t.name)); b.dataset.k = `${kind} ${t.key}`; b.title = t.folder;
    if (kind === 'runs') text.append(el('i', 'go', line(x)), el('i', '', s.length > 1 ? `${x.title}, and ${s.length - 1} more` : x.title)); if (kind === 'waits') text.append(el('i', 'hot', s.length > 1 ? `${s.length} sessions need you` : doing(x)), el('i', '', `${x.title} · ${ago(x.since)}`));
    b.append(mini(t.look, kind === 'runs' ? x.state : kind === 'waits' ? 'needs' : 'rest'), text); return b;
  };
  const go = l.filter((t) => t.sessions.some((s) => runs(s.state))), wait = l.filter((t) => t.needs > 0), rest = l.filter((t) => t.state === 'rest'), hidden = tools.filter((t) => t.hidden);
  if (l.length) out.push(group('Running now', go.length), ...(go.length ? go.map((t) => card(t, 'runs')) : [el('p', 'folder', 'Nothing runs at the moment.')])); if (wait.length) out.push(group('Needs you', wait.length), ...wait.map((t) => card(t, 'waits')));
  if (rest.length) out.push(group('Resting', rest.length), el('div', 'quiet', ...rest.map((t) => card(t, 'rests'))));
  if (hidden.length) { const b = button(`Hidden (${hidden.length})`, () => { showHidden = !showHidden; draw(true); }); b.dataset.k = 'hidden'; b.setAttribute('aria-expanded', String(showHidden)); out.push(el('div', 'does', b)); if (showHidden) out.push(...hidden.map((t) => { const r = button('', () => void send('/change', { key: t.key, hidden: false }, `${t.name} is back.`), 'row'); r.dataset.k = `hidden ${t.key}`; r.title = t.folder; r.append(portrait(t.look, t.state), el('b', '', t.name), el('span', '', 'Show again')); return r; })); }
  return out;
}

const TABS = ['talk', 'quest', 'gear'] as const;
/** One ghost: its sessions, its quest, or its character. The name and the tabs stay in sight. */
function drawPanel(): void {
  const box = $('panel'), t = tool(); if (!t) { keepFocus(box, () => box.replaceChildren(...overview())); return; }
  const back = button('‹', () => pick(''), 'back'), edit = button(editing ? 'Close' : 'Edit', () => { editing = !editing; box.scrollTop = 0; draw(true); }); back.dataset.k = 'back'; back.ariaLabel = back.title = 'All ghosts'; edit.dataset.k = 'edit'; edit.ariaLabel = editing ? 'Close editing' : `Edit ${t.name}`;
  const tabs = el('div', 'tabs', ...TABS.map((k, n) => { const b = button({ talk: 'Sessions', quest: 'Quest', gear: 'Character' }[k], () => show(k)); if (k === 'gear') b.title = `Level ${hunt.level(t.key)}`; b.dataset.k = `tab ${k}`; b.role = 'tab'; b.id = `tab-${k}`; b.ariaSelected = String(k === tab); b.tabIndex = k === tab ? 0 : -1; b.setAttribute('aria-controls', 'one'); b.onkeydown = (e) => { if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { const to = TABS[(n + (e.key === 'ArrowRight' ? 1 : TABS.length - 1)) % TABS.length]!; show(to); [...box.querySelectorAll<HTMLElement>('[role=tab]')].find((x) => x.dataset.k === `tab ${to}`)?.focus(); } };
    const waits = k === 'talk' ? t.needs : k === 'quest' ? Number(hunt.ripe(t.key)) : hunt.toPick(t.key); if (waits) { const i = el('i', '', k === 'quest' ? '!' : String(waits)); i.ariaLabel = k === 'talk' ? `${waits} waiting for you` : k === 'quest' ? 'waits for you' : `${waits} to choose`; b.append(i); } return b; })); tabs.role = 'tablist'; tabs.ariaLabel = t.name;
  const one = el('div', '', ...(editing ? change(t) : tab === 'gear' ? [hunt.character(t)] : tab === 'quest' ? [hunt.quest(t)] : talk(t))); one.id = 'one'; if (!editing) { one.role = 'tabpanel'; one.setAttribute('aria-labelledby', `tab-${tab}`); }
  keepFocus(box, () => box.replaceChildren(el('div', 'one', el('div', 'name', back, el('h1', '', t.name), edit), ...(editing ? [] : [tabs])), one));
  const long = box.querySelector<HTMLElement>('.said .text'), all = box.querySelector<HTMLElement>('.said .whole'); if (long && all && !whole) { all.hidden = long.scrollHeight <= long.clientHeight + 4; long.classList.toggle('cut', !all.hidden); }
}
/** The result of the finished session that is shown: whether it works for you, asked where its ghost holds up its sign. */
let result: { of: string; id: string; r: Review | null; made?: Output } | null = null;
function resultOf(s: Session): { r: Review; made?: Output } | null {
  if (s.question || s.asks || runs(s.state)) return null; const of = `${s.id} ${s.since} ${s.last ?? 0}`; if (result?.of !== of) { result = { of, id: s.id, r: null }; void readResult(s.id, of); }
  return result.r ? { r: result.r, ...(result.made ? { made: result.made } : {}) } : null;
}
async function readResult(id: string, of: string): Promise<void> {
  const a = await call(`/watch?ids=${encodeURIComponent(id)}`) as Answer & { reviews?: Record<string, Review | null>; outputs?: Record<string, Output[]> }, r = a.reviews?.[id] ?? null; if (result?.of !== of) return; if (!a.ok) { result = null; return; }
  const made = r ? toOpen(r, a.outputs?.[id] ?? []) : undefined; result = { of, id, r, ...(made ? { made } : {}) }; draw(true);
}
function judge(t: Tool, s: Session): HTMLElement[] {
  const x = resultOf(s), late = hunt.held(t.key); if (!x) return late && !runs(s.state) && !s.question && result?.id === s.id ? [el('small', 'judge', `${late} XP waits. A commit makes it count.`)] : [];
  const { r, made } = x, b = (text: string, k: string, f: () => void, cls = ''): HTMLButtonElement => { const e = button(text, f, cls); e.dataset.k = `judge ${k}`; e.disabled = busy; return e; }; if (r.done === 'ok') return [el('small', 'judge ok', '✓ Works')]; if (r.tests === 'failed') return [el('small', 'judge', 'Its tests fail. “Watch” lets it fix them.')];
  const say = async (what: 'ok' | 'wrong', done = ''): Promise<void> => { if (await send('/review', { id: s.id, end: r.end, what }, done)) { result = null; if (what === 'wrong') openWatch(s.id); draw(true); } }, text = r.tests === 'text';
  return [el('div', 'does judge', ...(made ? [b('Open the result', 'open', () => void send('/open', { id: s.id, file: made.file }), 'main')] : []), b(text ? 'It is right' : 'It works', 'ok', () => void say('ok', `Well done, ${t.name}!`), made ? '' : 'main'), b('Not right', 'wrong', () => void say('wrong'))), ...(late ? [el('small', 'judge', `“${text ? 'It is right' : 'It works'}” gives 10 XP and the ${late} that ${late === 1 ? 'waits' : 'wait'}`)] : [])];
}
/** Its sessions in one line each, then what the picked one says. */
function talk(t: Tool): HTMLElement[] {
  if (!t.sessions.length) { const b = button('New session', () => openWatch(`${NEW}${t.key}`), 'main'); b.dataset.k = 'go'; return [el('p', '', 'No session yet. It starts with your first message.'), el('div', 'does', b), ...(t.project ? [project(t, t.project)] : [])]; }
  const all = active(t.sessions), s = all.find((x) => x.id === session) ?? all[0]!, out: HTMLElement[] = [], part = (title: string, x: HTMLElement): void => { out.push(el('h2', '', title), x); }, rest = all.slice(FEW).filter((x) => x !== s);
  out.push(el('div', 'sessions', ...(every ? all : all.filter((y) => !rest.includes(y))).map((x) => { const b = button('', () => { const fold = every; session = x.id; every = whole = false; if (fold) $('panel').scrollTop = 0; draw(true); }, `session ${x.state === 'needs' || x.state === 'rest' ? x.state : 'runs'}`); b.dataset.k = x.id; b.title = x.title; b.setAttribute('aria-pressed', String(x === s)); b.append(el('b', '', x.title), el('span', '', x.state === 'needs' ? (x.question ? 'Asks you' : 'Needs you') : x.state === 'rest' ? (x.live ? 'Resting' : ago(x.since)) : doing(x))); return b; })));
  if (rest.length) { const n = rest.filter((x) => x.state === 'needs').length, b = button(every ? 'Show fewer' : `${rest.length} more${n ? `, ${n} ${n === 1 ? 'needs' : 'need'} you` : ''}`, () => { every = !every; draw(true); }, 'more'); b.dataset.k = 'more'; b.setAttribute('aria-expanded', String(every)); out.push(b); }
  const go = s.chat ? button(s.question ? 'Answer it' : 'Open its chat', () => openWatch(s.id), 'main') : button(s.question ? 'Answer in VS Code' : s.live ? 'Go to this session' : 'Open this session again', () => void send('/jump', { id: s.id }, 'Opening it in VS Code…'), 'main'), judged = judge(t, s), does = el('div', 'does', go); go.dataset.k = 'go'; go.disabled = busy; if (judged.some((x) => x.querySelector('.main'))) go.classList.remove('main');
  if (s.state === 'needs' && !s.question) { const r = button('Let it rest', () => void send('/rest', { id: s.id })); r.dataset.k = 'rest'; r.title = 'It stops asking for you until it does something new'; r.disabled = busy; does.append(r); }
  const see = button(s.live ? 'Watch' : 'Continue here', () => openWatch(s.id)); see.dataset.k = 'watch'; see.title = 'See and chat with it in its own window, beside up to two others'; if (!s.chat) does.append(see);
  const text = s.question ? el('div', 'text words', el('p', '', s.question.text), ...(s.question.options.length ? [el('ul', '', ...s.question.options.map((o) => el('li', '', o)))] : [])) : s.said ? el('div', 'text', words(s.said)) : null, more = button(whole ? 'Show less' : 'Show all of it', () => { whole = !whole; draw(true); }, 'whole'); more.dataset.k = 'whole'; more.hidden = !whole; if (whole) text?.classList.add('open');
  out.push(el('div', `said ${s.state}`, el('div', 'titled', el('b', '', s.title), pen(s, (name) => rename(s.id, name))), el('small', '', [line(s), label(s)].filter(Boolean).join(' · ')), ...(text ? [text, more] : []), ...judged, does));
  if (s.asked) part('You asked', el('p', '', s.asked)); if (s.steps.length) part('Latest steps', el('ul', '', ...s.steps.map((x) => el('li', '', x)))); if (s.question && s.said) part('It said', words(s.said));
  if (t.project) out.push(project(t, t.project)); return out;
}
/** The project behind a ghost: its architecture, when it has one or the person wants one, and its backlog. */
const act = async (path: string, body: object, doing = ''): Promise<Answer & { url?: string }> => { if (doing) toast(doing); const a = await call(`/${path}`, body); if (!a.ok) toast(a.hint ?? 'That did not work.'); return a; };
function project(t: Tool, p: NonNullable<Tool['project']>): HTMLElement {
  const says = p.drawing ? 'A session draws the first map' : { on: 'Drawn and approved', check: 'A map waits for you', no: 'Not used. Set it up…' }[p.arch], b = button('', () => { if (p.arch === 'no') setUp({ key: t.key, name: t.name, look: t.look, busy: t.sessions.find((s) => runs(s.state))?.title }, act, () => void call().then(take)); else openProject(t.key); }, p.arch === 'check' ? 'check' : ''); b.dataset.k = 'arch'; b.disabled = p.drawing && p.arch === 'no'; b.append(el('b', '', 'Architecture'), el('small', p.drawing ? 'go' : '', says));
  const a = el('a', 'button', el('b', '', 'Backlog'), el('small', '', p.next || p.ideas ? `${p.next} up next, ${p.ideas} ${p.ideas === 1 ? 'idea' : 'ideas'}` : 'Nothing planned yet')) as HTMLAnchorElement; a.href = backlogOf(t.key); a.dataset.k = 'backlog';
  return el('div', 'project', b, a);
}
/** Its name, its look and its folder, and a way to take it off this page. */
function change(t: Tool): HTMLElement[] {
  const hide = button('Hide this tool', () => { editing = false; void send('/change', { key: t.key, hidden: true }, `${t.name} is hidden. “Hidden” under all ghosts shows it again.`).then((done) => { if (done && picked === t.key) pick(''); }); }); hide.dataset.k = 'hide'; hide.disabled = busy;
  return [form(t), el('h2', '', 'Folder'), el('p', '', t.folder), el('h2', '', 'Hide it'), el('p', '', 'It leaves the hunt and the session window. Its sessions go on.'), el('div', 'does', hide)];
}
function form(t: Tool): HTMLElement {
  const name = el('input') as HTMLInputElement; name.id = 'name'; name.value = t.name; name.maxLength = 60; const label = el('label', '', 'Name') as HTMLLabelElement; label.htmlFor = 'name';
  const all = el('div', 'looks', ...looks.map((l, i) => { const b = button('', () => void send('/change', { key: t.key, look: l, name: name.value })); b.dataset.k = l; b.append(portrait(l, 'read')); b.ariaLabel = `Ghost ${i + 1}`; b.setAttribute('aria-pressed', String(l === t.look)); return b; }));
  const ok = el('button', 'main', 'Save name') as HTMLButtonElement, f = el('form', '', label, name, all, el('div', 'does', ok)) as HTMLFormElement;
  f.onsubmit = (e) => { e.preventDefault(); editing = false; void send('/change', { key: t.key, name: name.value }); }; return f;
}

$('needs').onclick = nextNeeding;
document.addEventListener('keydown', (e) => { if (e.key !== 'Escape' || document.querySelector('dialog[open]')) return; if (editing) { editing = false; draw(true); } else if (picked) pick(''); });
document.addEventListener('visibilitychange', () => { if (!document.hidden && !busy) { const at = turn; void call().then((a) => { if (at === turn && a.ok) take(a); }); } });
void poll();
