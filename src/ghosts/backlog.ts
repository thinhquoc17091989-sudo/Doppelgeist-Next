/** The backlog: a row for every tool, a column for every step, and an item's whole background on the right. */
import { BEAT, beat } from './beat';
import { $, again, ago, backlogOf, button, drawn, el, mini, openWatch, typing, type Answer, type Arch } from './common';
import { pictureRow } from './pictures';
import { openProject, setUp } from './setup';
import { begin, SIZES, type Quest } from './hunt/quest';
import { MONSTERS } from './hunt/rules';
import { pageOfMode, rail } from './rail';
import { begun, choose, chosenFor, label, startMode } from './how';
import { emptyStart } from './start';
import { portrait, type State } from './sprite';
import { words } from './words';

type Kind = 'idea' | 'bug' | 'task'; type Lane = 'idea' | 'next' | 'run' | 'check' | 'done';
type Item = { id: string; key: string; folder: string; title: string; kind: Kind; lane: Lane; at: number; finished: number; fresh: boolean; arch: boolean; want: string; why: string; happens: string; should: string; done_when: string; steps: string[]; tried: string[]; decided: string[]; rejected: { what: string; why: string }[]; open: string[]; files: string[]; quote: string; pictures: string[]; chat: string; chat_title: string; chat_known: boolean; sessions: { id: string; at: number; title: string }[]; missing: string; brief: string; asks?: boolean; since?: number; step?: string; said?: string; known?: boolean; paste?: boolean };
type To = { id: string; title: string; app: string; state: State; since: number; asks: boolean; mine: boolean; elsewhere: boolean; model: string; effort: string; mode: 'ask' | 'auto' };
type Tool = { key: string; name: string; folder: string; look: string; state: State; needs: number; hidden: boolean; arch: Arch; busy: { id: string; title: string }[]; to: To[] };
type Got = Answer & { items?: Item[]; tool?: boolean; url?: string; quests?: Record<string, Quest> };
const LANES: [Lane, string][] = [['idea', 'Ideas'], ['next', 'Up next'], ['run', 'Working'], ['check', 'Check it'], ['done', 'Done']], KIND: Record<Kind, string> = { idea: 'Idea', bug: 'Bug', task: 'Task' };
const GONE = 'Doppelgeist is not running any more. Open it again from VS Code.', MANY = 4;

let tools: Tool[] = [], items: Item[] = [], canSave = true, only = new URLSearchParams(location.search).get('tool') ?? '', picked = '', brief = false, editing = false, sure = false, mode: string = startMode(), where = 'new', offline = false, loaded = false, turn = 0, held = '', wide = new Set<string>(), quiet = false;
const item = (): Item | undefined => items.find((i) => i.id === picked), toolOf = (key: string): Tool | undefined => tools.find((t) => t.key === key), of = (key: string, lane: Lane): Item[] => items.filter((i) => i.key === key && i.lane === lane), shown = (): Tool[] => tools.filter((t) => !t.hidden && (!only || t.key === only));

/** What each ghost is hunting now, and how big the next hunt is. */
let quests: Record<string, Quest> = {}, size = 1;
const hunted = (i: Item): boolean => quests[i.key]?.item === i.id && !quests[i.key]!.chest;

let toastTimer = 0;
function toast(s: string): void { const t = $('toast'); t.textContent = s; t.hidden = !s; clearTimeout(toastTimer); toastTimer = window.setTimeout(() => { t.hidden = true; }, 6000); }
async function call(path: string, body?: object): Promise<Got> { try { return await (await fetch(`api/ghosts/${path}`, body ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), keepalive: JSON.stringify(body).length < 2e4 } : {})).json() as Got; } catch { return { ok: false, hint: GONE }; } }
async function load(force = false): Promise<void> { const at = ++turn, a = await call('backlog'); if (at !== turn) return; offline = !a.ok; if (a.ok) { tools = (a.tools ?? []) as unknown as Tool[]; items = a.items ?? []; canSave = a.tool === true; quests = a.quests ?? {}; loaded = true; } draw(force); }
/** One change, and then the board as it is now. */
async function act(path: string, body: object, doing = ''): Promise<Got> { if (doing) toast(doing); turn++; const a = await call(path, body); if (!a.ok) toast(a.hint ?? 'That did not work.'); await load(true); return a; }
const on = (what: string, body: object, doing = ''): Promise<Got> => act(`backlog/${what}`, body, doing);
async function poll(): Promise<void> { if (!document.hidden && !held) await load(); window.setTimeout(() => void poll(), 3000); }

function pick(id: string): void { picked = picked === id ? '' : id; brief = editing = sure = false; where = 'new'; draw(true); if (picked) $('item').scrollTop = 0; }
function show(key: string): void { only = key; history.replaceState(null, '', key ? backlogOf(key) : 'backlog.html'); draw(true); }
/** Gives an item to a session. The board stays, so the next one can follow. */
async function start(i: Item): Promise<void> { const a = await on('start', { id: i.id, mode, where }, 'Starting a session…'); if (a.ok) { if (a.id && where === 'new') begun(a.id, mode === 'auto'); toast(`${toolOf(i.key)?.name ?? 'A session'} starts on it.`); } }
const chatWith = (id: string): void => openWatch(id, toast);
const arch = (t: Tool): void => { if (t.arch === 'no') setUp({ key: t.key, name: t.name, look: t.look, busy: t.busy[0]?.title }, act, () => void load(true)); else openProject(t.key); };

const bar = rail({ mode: 'board', tool: () => only, busy: () => !!picked });
function draw(force = false): void {
  const minute = Math.floor(Date.now() / 60000), l = tools.filter((t) => !t.hidden); if (picked && !item()) picked = ''; if (only && !toolOf(only)) only = loaded ? '' : only; bar.draw();
  again($('tools'), [l, only, items.map((i) => [i.key, i.lane])], () => [tab('', 'All tools', null, 0), ...l.map((t) => tab(t.key, t.name, t, of(t.key, 'check').length + items.filter((i) => i.key === t.key && i.asks).length))]);
  const s = $<HTMLSelectElement>('for'), now = JSON.stringify([l.map((t) => [t.key, t.name]), only]); if (s.dataset.is !== now) { const was = only || s.value; s.dataset.is = now; s.replaceChildren(...l.map((t) => { const o = el('option', '', t.name) as HTMLOptionElement; o.value = t.key; return o; })); if (was) s.value = was; if (s.selectedIndex < 0) s.selectedIndex = 0; }
  $('tools').parentElement!.hidden = loaded && !tools.length; const offer = $('offer'); offer.hidden = !loaded || !tools.length || canSave || quiet || offline; if (!offer.hidden && !offer.childElementCount) offer.replaceChildren(el('span', '', el('b', '', 'Save from VS Code and the terminal too. '), 'Sessions you run here can already do it: say “put these in the backlog”. For your other sessions, this adds one tool to your Claude Code settings, for all projects.'), el('span', 'does', button('Turn on', () => void on('tool', {}, 'Adding it to Claude Code…').then((a) => { if (a.ok) toast('Done. Sessions you start from now on can save here; open ones after you start them again.'); }), 'main'), button('Not now', () => { quiet = true; draw(); })));
  again($('board'), [shown(), items, picked, only, [...wide], offline, loaded, minute, quests], grid, force);
  const box = $('item'), i = item(); box.hidden = !i; if (!i) { drawn.delete(box); box.replaceChildren(); return; } if (force || !typing(box)) again(box, [i, toolOf(i.key), items.filter((x) => x.chat && x.chat === i.chat).map((x) => [x.id, x.title, x.lane]), brief, editing, sure, where, minute, quests[i.key], size], () => panel(i), force);
}
function tab(key: string, name: string, t: Tool | null, n: number): HTMLElement { const b = button('', () => show(key), 'tab'); b.dataset.k = `tab ${key}`; b.setAttribute('aria-pressed', String(only === key)); if (t) { b.title = t.folder; b.append(portrait(t.look, t.state)); } b.append(name); if (n) { const e = el('i', 'hot', String(n)); e.title = `${n} to look at`; b.append(e); } return b; }

function grid(): HTMLElement[] {
  if (offline || !loaded) return [el('p', 'empty', offline ? GONE : 'Loading…')]; const l = shown(); if (!l.length) return [tools.length ? el('p', 'empty', 'All your ghosts are hidden. Show one again under All ghosts.') : emptyStart('Keep ideas and bugs for later here.')];
  const has = (t: Tool): boolean => !!only || items.some((i) => i.key === t.key), rows = l.filter(has).sort((a, b) => Number(of(b.key, 'check').length > 0) - Number(of(a.key, 'check').length > 0)), rest = l.filter((t) => !has(t));
  const out: HTMLElement[] = [];
  if (rows.length) out.push(el('div', 'rows', el('div', 'hd', el('span', ''), ...LANES.map(([k, n]) => el('h2', '', `${n} `, el('span', '', String(rows.reduce((s, t) => s + of(t.key, k).length, 0)))))), ...rows.map(row)));
  if (rest.length) out.push(el('div', 'rest', el('h2', '', rows.length ? 'Nothing planned yet' : 'Nothing planned yet. Add your first item above, or click a tool.'), ...rest.map((t) => { const b = button('', () => { show(t.key); $('what').focus(); }, 'tab'); b.dataset.k = `rest ${t.key}`; b.title = t.folder; b.append(portrait(t.look, t.state), t.name); return b; }))); return out;
}
function row(t: Tool): HTMLElement {
  const working = of(t.key, 'run').length || t.busy.length, waits = of(t.key, 'check').length, a = button(t.arch === 'no' ? '+ Architecture' : t.arch === 'check' ? 'Check the map' : 'Architecture', () => arch(t), `arch ${t.arch}`); a.dataset.k = `arch ${t.key}`; a.title = t.arch === 'no' ? 'Draw a map of this project, if you want one' : 'Open the architecture of this project';
  const drawing = t.arch !== 'on' && of(t.key, 'run').some((i) => i.arch);
  return el('section', 'rw', el('div', 'me', mini(t.look, working ? (t.state === 'needs' || t.state === 'rest' ? 'build' : t.state) : waits ? 'needs' : 'rest'), el('b', '', t.name), el('small', waits && !working ? 'hot' : '', working ? 'Working' : waits ? 'Waits for you' : 'Free'), drawing ? el('small', 'go', 'Map is being drawn') : a), ...LANES.map(([k]) => lane(t, k)));
}
function lane(t: Tool, k: Lane): HTMLElement {
  const at = el('div', `lane ${k}`), l = of(t.key, k), id = `${t.key} ${k}`, most = only || wide.has(id) ? 1e9 : MANY; at.ariaLabel = `${t.name}: ${LANES.find(([x]) => x === k)![1]}`;
  if (k !== 'run' && k !== 'check') { at.ondragover = (e) => { if (held) { e.preventDefault(); at.classList.add('over'); } }; at.ondragleave = () => at.classList.remove('over'); at.ondrop = (e) => { e.preventDefault(); const h = held, before = (e.target as HTMLElement).closest<HTMLElement>('[data-id]')?.dataset.id ?? ''; held = ''; if (h && h !== before) void on('move', { id: h, lane: k, before, key: t.key }); else draw(true); }; }
  if (k === 'run') { at.ondragover = (e) => { if (held) { e.preventDefault(); at.classList.add('over'); } }; at.ondragleave = () => at.classList.remove('over'); at.ondrop = (e) => { e.preventDefault(); const i = items.find((x) => x.id === held); held = ''; draw(true); if (i && i.key !== t.key) toast('Move it to that tool first.'); else if (i) void start(i); }; }
  const fresh = k === 'idea' ? l.filter((i) => i.fresh) : [], old = l.filter((i) => !fresh.includes(i));
  for (const c of new Set(fresh.map((i) => i.chat))) { const g = fresh.filter((i) => i.chat === c), name = g.find((i) => i.chat_title)?.chat_title, keep = button('Keep all', () => void Promise.all(g.map((i) => call('backlog/keep', { id: i.id }))).then(() => load(true)), 'link'); keep.dataset.k = `keep ${c}`; at.append(el('div', 'fresh', el('div', 'from', el('span', '', el('b', '', `${g.length} new`), name ? ` from “${name}”` : ' from a chat'), keep), ...g.map((i) => chip(i)))); }
  old.slice(0, most).forEach((i, n) => at.append(k === 'run' || k === 'check' ? card(i) : k === 'done' ? done(i) : chip(i, k === 'next' ? n + 1 : 0)));
  if (old.length > most) { const b = button(`${old.length - most} more`, () => { wide.add(id); draw(true); }, 'link'); b.dataset.k = `more ${id}`; at.append(b); }
  const next = of(t.key, 'next')[0]; if (k === 'run' && !l.length && !of(t.key, 'check').length && next) { const b = button('Start the next one', () => { where = 'new'; void start(next); }, 'first'); b.dataset.k = `first ${t.key}`; b.title = next.title; at.append(b); } return at;
}
function drags(b: HTMLElement, i: Item): HTMLElement { b.oncontextmenu = (e) => { e.preventDefault(); const r = b.getBoundingClientRect(); sendMenu(i, e.clientX || r.left + 20, e.clientY || r.bottom); }; b.dataset.id = i.id; b.draggable = true; b.ondragstart = (e) => { held = i.id; e.dataTransfer?.setData('text/plain', i.title); }; b.ondragend = () => { held = ''; for (const x of document.querySelectorAll('.over')) x.classList.remove('over'); }; return b; }
function open(i: Item, cls: string, ...kids: (Node | string)[]): HTMLElement { const b = button('', () => pick(i.id), cls); b.dataset.k = `item ${i.id}`; b.setAttribute('aria-pressed', String(picked === i.id)); b.append(...kids); return b; }
function chip(i: Item, n = 0): HTMLElement { const kind = el('i', `kind ${i.kind}`); kind.title = KIND[i.kind]; const gap = el('i', 'gap', '?'); gap.title = `Missing: ${i.missing}`; return drags(open(i, 'chip', n ? el('span', 'n', String(n)) : kind, el('span', 'grow', i.title), ...(hunted(i) ? [sword()] : []), ...(i.missing ? [gap] : [])), i); }
function sword(): HTMLElement { const s = el('span', 'hunted', '⚔'); s.title = 'Being hunted'; return s; }
/** The item as a ghost's quest: the same boss the ghosts page would give it. */
async function hunt(i: Item): Promise<void> { const a = await act('hunt/quest', { key: i.key, quest: begin(i.title, size, MONSTERS, Date.now(), i.id) }); if (a.ok) toast(`${toolOf(i.key)?.name ?? 'Its ghost'} is hunting it.`); }
function hunting(i: Item): HTMLElement {
  const t = toolOf(i.key)!, q = quests[i.key], see = button('See the fight', () => { location.href = pageOfMode('ghosts'); }); see.dataset.k = 'do fight';
  if (q) return el('div', 'box', el('b', '', hunted(i) ? `⚔ ${t.name} is hunting this` : `${t.name} is on another hunt`), el('p', '', q.chest ? 'It is finished. Open the chest first.' : hunted(i) ? 'Its sessions wear the boss down. Only you finish it.' : `“${q.name}”. One hunt at a time.`), el('div', 'does', see));
  const how = choice('How big is it', SIZES.map((s, n): [string, string] => [String(n), s.name]), String(size), (v) => { size = Number(v); }), go = button('Hunt this', () => void hunt(i), 'main'); go.dataset.k = 'do hunt';
  return el('div', 'box', el('b', '', 'Hunt it'), el('p', '', `It becomes ${t.name}’s boss, and leaves a charm when you finish it.`), el('div', 'does', how, go));
}
/** A card is short: the marks of its writing would only be in the way there. */
const plain = (s: string): string => s.replace(/\*\*|`/g, '').replace(/(^|\s)#{1,4}\s/g, '$1');
const done = (i: Item): HTMLElement => drags(open(i, 'done', `✓ ${i.title}`), i);
/** An item with a session: what it does now, or what it said when it had finished. */
function card(i: Item): HTMLElement {
  if (i.lane === 'run') return open(i, i.asks ? 'card asks' : 'card runs', el('b', '', i.title), el('span', i.asks ? 'hot' : 'go', i.asks ? 'Asks you something' : `${i.step} · since ${ago(i.since ?? 0).replace(' ago', '').replace('just now', 'a moment')}`), ...(i.said ? [el('span', 'last', plain(i.said))] : []));
  return el('div', 'card look', drags(open(i, 'bare', el('b', '', i.title), el('span', 'last', plain(i.said || 'It has finished.'))), i), el('div', 'does', ...checks(i)));
}
function checks(i: Item): HTMLElement[] {
  const t = toolOf(i.key)!, s = i.sessions.at(-1); if (i.arch && t.arch === 'check') { const b = button('Check the map', () => openProject(i.key), 'main'); b.dataset.k = `map ${i.id}`; return [b]; }
  const yes = button('It is done', () => void on('move', { id: i.id, lane: 'done' }).then((a) => { if (a.ok) toast(`Done: ${i.title}`); }), 'main'), no = button('Not yet', () => { if (s && i.known) chatWith(s.id); else void on('move', { id: i.id, lane: 'next' }); }); yes.dataset.k = `yes ${i.id}`; no.dataset.k = `no ${i.id}`; no.title = s && i.known ? 'Opens the session, to say what is missing' : 'Puts it back up next'; return [yes, no];
}

/* Right-click: the item goes to a session that exists already, which goes on as it is set */
const pop = el('div', 'sendto'); pop.popover = 'auto'; pop.role = 'dialog'; document.body.append(pop);
const busy = (s: To): boolean => s.asks || (s.state !== 'needs' && s.state !== 'rest');
/** How it works now; what you chose for it here counts until it has started again. */
const autoOf = (s: To): boolean => s.mode === 'auto' || (!s.mine && chosenFor(s.id).auto);
function howLine(s: To): string {
  const c: { model?: string; effort?: string } = s.mine || s.elsewhere ? {} : chosenFor(s.id), with_ = label({ model: c.model || s.model, effort: c.effort || s.effort }), where = s.elsewhere ? (s.app === 'cli' ? 'Open in a terminal' : /^sdk/.test(s.app) ? 'Run by another program' : 'Open in VS Code') : busy(s) ? 'Working' : ago(s.since);
  return [with_, autoOf(s) ? 'Auto' : 'Asks every time', where].filter(Boolean).join(' · ');
}
async function sendTo(i: Item, s: To): Promise<void> {
  const c = chosenFor(s.id), auto = autoOf(s), a = await on('start', { id: i.id, session: s.id, mode: auto ? 'auto' : 'ask', model: c.model, effort: c.effort }, 'Sending…'); if (!a.ok) return;
  if (auto && !s.mine) choose(s.id, { ...c, auto: true }); // Its chat then says what it does
  toast(busy(s) ? `Sent. “${s.title}” reads it after its step.` : `Sent to “${s.title}”.`);
}
async function copyTo(i: Item, s: To): Promise<void> {
  const a = await on('start', { id: i.id, session: s.id, copy: true }, 'Copying…'); if (!a.ok || !a.text) return;
  let did = true; try { await navigator.clipboard.writeText(a.text); } catch { const t = el('textarea') as HTMLTextAreaElement; t.value = a.text; document.body.append(t); t.select(); did = document.execCommand('copy'); t.remove(); }
  const went = await call('jump', { id: s.id }); toast(!did ? 'It could not be copied. Open the item and use “Show what it gets”.' : went.ok ? 'Copied. Paste it in VS Code with Ctrl+V and press Enter.' : went.hint ?? 'Copied. Paste it there.');
}
function sendMenu(i: Item, x: number, y: number): void {
  const t = toolOf(i.key); if (!t) return;
  const shut = (): void => pop.hidePopover(), head = el('b', 'head', `Send “${i.title}” to`);
  const place = (): void => { pop.style.left = `${Math.max(8, Math.min(x, innerWidth - pop.offsetWidth - 8))}px`; pop.style.top = `${Math.max(8, Math.min(y, innerHeight - pop.offsetHeight - 8))}px`; };
  const ask = (s: To): void => {
    const free = s.app === 'claude-vscode' && !busy(s);
    if (s.app !== 'claude-vscode') { shut(); void copyTo(i, s); return; } // A terminal can only be pasted into
    const yes = button('Close and send', () => { shut(); void act('takeover', { id: s.id }, 'Closing it in VS Code…').then((a) => { if (a.ok) void sendTo(i, { ...s, elsewhere: false }); }); }, 'main'), paste = button('Copy and go', () => { shut(); void copyTo(i, s); }, free ? '' : 'main');
    pop.replaceChildren(el('b', 'head', free ? 'Close it in VS Code and send from here?' : 'It is still busy in VS Code'), el('p', '', free ? 'A session is run from one place only. It keeps its history. Anything it still runs in the background may stop.' : 'It can be closed there when it has finished. Or take your message to it.'), el('div', 'does', ...(free ? [yes] : []), paste, button('Cancel', shut))); place();
  };
  const one = (s: To): HTMLElement => { const b = button('', () => { if (s.elsewhere) ask(s); else { shut(); void sendTo(i, s); } }, 'sendto-one'); b.title = s.title; b.append(el('span', '', s.title || 'A session'), el('small', '', howLine(s))); return b; };
  const fresh = button('', () => { shut(); where = 'new'; void start(i); }, 'sendto-one'); fresh.append(el('span', '', 'A new session'), el('small', '', mode === 'auto' ? 'Auto' : 'Asks every time'));
  pop.ariaLabel = `Send ${i.title} to a session`; pop.replaceChildren(head, ...(t.to.length ? t.to.map(one) : [el('p', '', `${t.name} has no session yet.`)]), el('hr'), fresh);
  if (!pop.matches(':popover-open')) pop.showPopover(); place(); (pop.querySelector('button') as HTMLButtonElement).focus();
}

/* The panel: one item with everything a session needs to start on it */
type Text = 'title' | 'want' | 'why' | 'happens' | 'should' | 'done_when'; type List = 'steps' | 'tried' | 'decided' | 'open' | 'files' | 'rejected';
const HEAD: [Text | List, string][] = [['why', 'Why'], ['happens', 'What happens'], ['should', 'What should happen'], ['steps', 'How to make it happen'], ['tried', 'Already tried'], ['decided', 'Decided'], ['rejected', 'Rejected, and why'], ['open', 'Still open'], ['files', 'Files']];
const LISTS = new Set<string>(['steps', 'tried', 'decided', 'open', 'files', 'rejected']);
const linesOf = (i: Item, f: List): string[] => (f === 'rejected' ? i.rejected.map((r) => (r.why ? `${r.what}: ${r.why}` : r.what)) : i[f]);
const fromLines = (f: string, v: string): unknown => { const l = v.split('\n').map((x) => x.trim()).filter(Boolean); return f === 'rejected' ? l.map((x) => { const n = x.indexOf(': '); return n < 0 ? { what: x, why: '' } : { what: x.slice(0, n), why: x.slice(n + 2) }; }) : l; };
/** A field that saves itself when you leave it. */
function field(i: Item, f: Text | List, label: string, rows: number, hint = ''): HTMLElement {
  const a = el(f === 'title' ? 'input' : 'textarea', f === 'title' ? 'title' : '') as HTMLTextAreaElement; if (f !== 'title') a.rows = rows; a.value = LISTS.has(f) ? linesOf(i, f as List).join('\n') : i[f as Text]; a.placeholder = hint; a.dataset.k = `field ${f}`; a.id = `f-${f}`; if (f === 'title') a.maxLength = 160;
  a.onchange = () => { const v = a.value; void call('backlog/change', { id: i.id, item: { [f]: LISTS.has(f) ? fromLines(f, v) : v } }).then((r) => { if (r.ok) void load(); else toast(r.hint ?? 'That could not be saved.'); }); }; const l = el('label', '', label) as HTMLLabelElement; l.htmlFor = a.id; if (f === 'title') l.className = 'only'; return el('div', 'part', l, a);
}
const choice = (label: string, list: [string, string][], now: string, set: (v: string) => void): HTMLElement => { const s = el('select') as HTMLSelectElement; s.ariaLabel = label; s.dataset.k = `choice ${label}`; for (const [v, t] of list) { const o = el('option', '', t) as HTMLOptionElement; o.value = v; s.append(o); } s.value = now; s.onchange = () => set(s.value); return s; };
function panel(i: Item): Node[] {
  const t = toolOf(i.key)!, waits = i.lane === 'idea' || i.lane === 'next', s = i.sessions.at(-1), b = (text: string, k: string, f: () => void, cls = ''): HTMLButtonElement => { const x = button(text, f, cls); x.dataset.k = `do ${k}`; return x; }, move = (lane: Lane) => (): void => void on('move', { id: i.id, lane });
  const out: Node[] = [el('div', 'top', mini(t.look, i.lane === 'run' ? 'build' : i.lane === 'check' ? 'needs' : 'rest'), el('div', '', t.name, el('small', '', ` · ${LANES.find(([k]) => k === i.lane)![1]}`)), choice('Kind', Object.entries(KIND), i.kind, (v) => void on('change', { id: i.id, item: { kind: v } })), b('Close', 'close', () => pick(i.id))), field(i, 'title', 'Title', 1)];
  if (i.fresh) out.push(el('div', 'box new', el('b', '', i.chat_title ? `New from “${i.chat_title}”` : 'New from a chat'), el('div', 'does', b('Keep', 'keep', () => void on('keep', { id: i.id }), 'main'), b('Keep and put up next', 'keepnext', move('next')), b('Delete', 'no', () => void on('delete', { id: i.id })))));
  if (i.lane === 'run') out.push(el('div', 'box runs', el('b', i.asks ? 'hot' : 'go', i.asks ? 'Asks you something' : i.step ?? ''), ...(i.said ? [words(i.said)] : []), el('div', 'does', b(i.asks ? 'Answer it' : 'Watch and chat', 'chat', () => chatWith(s!.id), 'main'), ...(i.paste ? [b('Take it back', 'back', move('next'))] : []))));
  if (i.lane === 'check') out.push(el('div', 'box look', el('b', '', 'The session says'), words(i.said || 'It has finished.'), el('div', 'does', ...checks(i), ...(s && i.known ? [b('Open session', 'open', () => chatWith(s.id))] : []))));
  out.push(field(i, 'want', 'What you want', 2, 'Say it in your own words')); if (i.pictures.length) out.push(el('div', 'shots', ...i.pictures.map((p, n) => { const a = el('a') as HTMLAnchorElement, img = el('img') as HTMLImageElement; a.href = img.src = `api/ghosts/backlog/picture/${p}`; a.target = '_blank'; img.alt = `Picture ${n + 1}`; a.append(img); return a; })));
  if (i.missing && waits) out.push(el('div', 'box gapbox', el('b', '', `Missing: ${i.missing}`), el('p', '', 'Without it, a session has to guess.'), el('div', 'does', ...(i.chat_known ? [b('Ask the chat it came from', 'ask', () => void talk(i, 'ask'))] : []), b('Talk it through', 'talk', () => void talk(i, 'talk')))));
  if (editing) out.push(...HEAD.map(([f, h]) => field(i, f, LISTS.has(f) ? `${h} (one per line)` : h, LISTS.has(f) ? 3 : 2))); else for (const [f, h] of HEAD) { const v = LISTS.has(f) ? linesOf(i, f as List) : i[f as Text]; if (v.length) out.push(el('div', 'part', el('h3', '', h), typeof v === 'string' ? el('p', '', v) : f === 'files' ? el('p', '', ...v.flatMap((x) => [el('code', '', x), ' '])) : el('ul', '', ...v.map((x) => el('li', '', x))))); }
  out.push(field(i, 'done_when', 'Done when', 2, 'How will you know it is done?'), b(editing ? 'Close the background' : 'Edit the background', 'edit', () => { editing = !editing; draw(true); }, 'link'));
  if (waits) {
    out.push(el('div', 'box', el('b', '', `Give it to ${t.name}`), ...(t.busy.length ? [el('p', '', `It is working on “${t.busy[0]!.title}” already. Two sessions in one folder can get in each other’s way.`)] : []), el('div', 'does', ...(i.chat_known ? [choice('Session', [['new', 'A new session'], ['chat', `Continue “${i.chat_title || 'its chat'}”`]], where, (v) => { where = v; })] : []), choice('When it asks you', [['ask', 'Ask me every time'], ['auto', 'Auto']], mode, (v) => { mode = v; })),
      el('div', 'does', b('Start now', 'start', () => void start(i), 'main'), i.lane === 'idea' ? b('Put up next', 'next', move('next')) : b('Back to ideas', 'idea', move('idea')), b(brief ? 'Hide what it gets' : 'Show what it gets', 'brief', () => { brief = !brief; draw(true); })), ...(brief ? [el('pre', '', i.brief)] : [])));
  }
  if (i.lane !== 'done' && !i.arch && !i.fresh) out.push(hunting(i));
  if (i.chat || i.quote) out.push(el('div', 'part', el('h3', '', 'Where it comes from'), ...(i.quote ? [el('blockquote', '', i.quote)] : []), i.chat_known ? b(`Open “${i.chat_title || 'the chat'}”`, 'origin', () => chatWith(i.chat)) : el('p', 'small', `A chat of ${ago(i.at)}`)));
  const kin = i.chat ? items.filter((x) => x.chat === i.chat) : []; if (kin.length > 1) out.push(el('div', 'part', el('h3', '', `From the same chat: ${kin.filter((x) => x.lane === 'done').length} of ${kin.length} done`), ...kin.map((x) => { const y = b('', `kin ${x.id}`, () => pick(x.id), 'kin'); y.append(el('span', 'grow', x.title), el('small', '', LANES.find(([k]) => k === x.lane)![1])); y.disabled = x === i; return y; })));
  if (i.sessions.length) out.push(el('div', 'part', el('h3', '', 'Sessions that worked on it'), ...[...i.sessions].reverse().map((x) => { const y = b('', `session ${x.id}`, () => chatWith(x.id), 'kin'); y.append(el('span', 'grow', x.title || 'A session'), el('small', '', ago(x.at))); y.disabled = !x.title; return y; })));
  out.push(el('p', 'small', `Added ${ago(i.at)}${i.finished ? `, done ${ago(i.finished)}` : ''}`)); if (i.lane === 'done') out.push(b('Put back up next', 'again', move('next'))); if (i.lane !== 'run' && !i.fresh) out.push(b(sure ? 'Click again to delete it' : 'Delete', 'delete', () => { if (sure) void on('delete', { id: i.id }).then((a) => { if (a.ok) toast('Deleted.'); }); else { sure = true; draw(true); } }, sure ? 'danger' : '')); return out;
}
async function talk(i: Item, how: 'ask' | 'talk'): Promise<void> { const fresh = how === 'talk', a = await on(how, { id: i.id, mode: fresh ? startMode() : 'ask' }, 'Opening a chat…'); if (a.ok && a.id) { if (fresh) begun(a.id); chatWith(a.id); } }

const add = $<HTMLFormElement>('add'), what = $<HTMLInputElement>('what'), pics = pictureRow(add, toast); add.append(pics.root);
add.onsubmit = (e) => { e.preventDefault(); if (pics.busy()) return; void (async () => { const key = $<HTMLSelectElement>('for').value, a = await on('add', { key, item: { title: what.value, kind: $<HTMLSelectElement>('kind').value }, pictures: pics.list() }); if (!a.ok) return; what.value = ''; pics.clear(); if (a.id && picked !== a.id) pick(a.id); what.focus(); })(); };
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && picked && !$<HTMLDialogElement>('setup').open && !pop.matches(':popover-open')) { (document.activeElement as HTMLElement | null)?.blur(); pick(picked); } });
document.addEventListener('visibilitychange', () => { if (!document.hidden) void load(); });
draw(); void poll(); window.setInterval(beat, BEAT);
