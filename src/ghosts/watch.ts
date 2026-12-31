/** The watch window: three sessions side by side, more on further pages, from one tool or several: what each is doing now, and a chat with it. */
import { BEAT, beat } from './beat';
import { $, ago, button, copier, el, line, mini, MOST, OWN, OWNED, ownWindow, pageOf, runs, SHOW, SIDE, watch, WATCH, watched, type Answer, type Session, type Tool } from './common';
import { emptyStart } from './start';
import { chatBox, NEW, type Chat } from './chat';
import { fold, type Item } from './fold';
import { outputAt, withCards, type Output, type Told } from './made';
import { pinning } from './pins';
import { wordAt, type Doing } from './mood';
import { OVER, rail } from './rail';
import { begun } from './how';
import { pen } from './rename';
import { fromReply } from './note-html';
import { notePanel } from './note';
import { beside } from './beside';
import { keyOfDrawing, titleOf } from './diagram';
import { reviews, toOpen, type Lines, type Review } from './review';
import { portrait } from './sprite';
import { linked, words, type Draws, type Opens } from './words';
import { namer, paint, type Kind, type Namer } from './colors';
import { levelOf } from './hunt/rules';

type Watched = Answer & { colors?: Record<string, string>; feeds?: Record<string, Item[]>; chats?: Record<string, Chat>; outputs?: Record<string, Output[]>; reviews?: Record<string, Review | null> };
let tools: Tool[] = [], feeds: Record<string, Item[]> = {}, chats: Record<string, Chat> = {}, outputs: Record<string, Output[]> = {}, reviewed: Record<string, Review | null> = {}, note = '', loaded = false;
const find = (id: string): [Tool, Session] | undefined => { for (const t of tools) { const s = t.sessions.find((x) => x.id === id); if (s) return [t, s]; } return undefined; };

/** The page in view, and its sessions. Only these are read; the others keep what they last showed, and what you typed. */
/**
 * `?one=` is the chat beside a project's map (src/ui/chatdock.ts): that one session and nothing else. What is watched
 * here, and on full screen, is left as it is.
 */
const asked_ = new URLSearchParams(location.search);
let solo = asked_.get('one') ?? '';
if (solo) document.body.classList.add('solo');
const listed = (): string[] => (solo ? [solo] : watched());
/** To the map page around the chat: close it, or which session it talks to now. */
const around = (m: object): void => window.parent.postMessage({ doppel: 'chat', ...m }, location.origin);
// A start may come from another project's address, where the browser does not know which chats were open
const were = asked_.get('ids')?.split(',').filter(Boolean) ?? [];
if (were.length) { if (were.join() !== watched().filter((x) => !x.startsWith(NEW)).join()) watch(were); history.replaceState(null, '', 'watch.html'); }
let page = pageOf(listed(), localStorage.getItem(SHOW));
/** One session on the whole page, with your notes beside it. It stays so when the page is loaded again. */
const FULL = 'doppelgeist.full', WIDE = 'doppelgeist.chatwidth';
let full = solo ? '' : sessionStorage.getItem(FULL) ?? '';
const inView = (): string[] => (solo ? [solo] : full && watched().includes(full) ? [full] : watched().slice(page * SIDE, page * SIDE + SIDE));
function setFull(id: string): void { full = id; if (solo) { /* for this chat only */ } else if (id) { sessionStorage.setItem(FULL, id); localStorage.setItem(SHOW, id); } else sessionStorage.removeItem(FULL); menu = null; draw(); void load(); }
function turnTo(to: number): void { page = pageOf(watched(), null, to); const id = inView()[0]; if (id) localStorage.setItem(SHOW, id); menu = null; draw(); void load(); }
function change(ids: string[], show: string | null = null): void { watch(ids); page = pageOf(ids, show, page); const id = show ?? inView()[0]; if (id) localStorage.setItem(SHOW, id); draw(); void load(); }
let asked = 0;
async function load(): Promise<void> {
  const mine = ++asked; let a: Watched;
  try { a = await (await fetch(`api/ghosts/watch?ids=${inView().map(encodeURIComponent).join(',')}`)).json() as Watched; } catch { a = { ok: false, hint: 'Doppelgeist is not running any more. Open it again from VS Code.' }; }
  if (mine !== asked) return; // A newer request is on its way
  note = a.ok ? '' : a.hint ?? 'Not connected'; if (a.ok) { tools = a.tools ?? []; feeds = { ...feeds, ...a.feeds }; chats = { ...chats, ...a.chats }; outputs = { ...outputs, ...a.outputs }; reviewed = { ...reviewed, ...a.reviews }; loaded = true; } draw(); if (a.ok) void colour(a.colors ?? {});
}
/** The names each session's project wants coloured (colors.ts). Asked for again only when its file has changed. */
const coloured = new Map<string, { stamp: string; namer: Namer | null }>();
async function colour(stamps: Record<string, string>): Promise<void> {
  for (const [id, stamp] of Object.entries(stamps)) {
    const was = coloured.get(id); if ((was?.stamp ?? '') === stamp) continue;
    coloured.set(id, { stamp, namer: was?.namer ?? null }); // Asked once, also while the answer is on its way
    let r: { kinds?: Kind[]; hint?: string } = {}; if (stamp) try { r = await (await fetch('api/ghosts/colors', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ id }) })).json() as typeof r; } catch { coloured.delete(id); continue; }
    coloured.set(id, { stamp, namer: r.kinds?.length ? namer(r.kinds) : null }); if (r.hint) tell(r.hint); else draw();
  }
}
/** What a session said, with its project's names in their colours. */
const painted = <T extends HTMLElement>(id: string, e: T): T => { const n = coloured.get(id)?.namer; return n ? paint(e, n) : e; };
/** Reads a session of another page once, so that turning to it shows it at once. */
async function warm(): Promise<void> {
  const id = listed().find((x) => !feeds[x] && find(x)); if (!id) return;
  try { const a = await (await fetch(`api/ghosts/watch?ids=${encodeURIComponent(id)}`)).json() as Watched; if (a.ok && !feeds[id]) { feeds = { ...a.feeds, ...feeds }; chats = { ...a.chats, ...chats }; outputs = { ...a.outputs, ...outputs }; reviewed = { ...a.reviews, ...reviewed }; } } catch { /* it is read when its page is turned to */ }
}
async function poll(): Promise<void> { if (!document.hidden) { await load(); await warm(); } window.setTimeout(() => void poll(), 2000); }
/** One request to the server. What went wrong is said at the top. */
async function ask(path: string, body: object, doing = ''): Promise<Answer> {
  told = doing; $('sum').textContent = doing; let a: Answer;
  try { a = await (await fetch(`api/ghosts/${path}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })).json() as Answer; } catch { a = { ok: false, hint: 'Doppelgeist is not running any more. Open it again from VS Code.' }; }
  told = a.ok ? '' : a.hint ?? 'That did not work.'; $('sum').textContent = told; void load(); return a;
}
let told = '';
const review = reviews({
  lines: async (id, file) => { try { const a = await (await fetch('api/ghosts/review', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ id, file, what: 'lines' }) })).json() as Answer & Lines; return a.ok ? a : null; } catch { return null; } },
  test: (id) => void ask('review', { id, what: 'test' }), say: (id, end, what, text) => void ask('review', { id, end, what, ...(what === 'keep' ? { text } : {}) }), write: (id, text) => box.write(id, text), redraw: () => draw() });
/** A new session has no id until its first message: its place in the window then becomes the session's. */
const box = chatBox(solo ? (path, body, doing) => ask(path, path === 'say' ? { ...body, design: true } : body, doing) : ask, (was, id) => {
  if (solo) { if (solo !== was) return; solo = id; if (full === was) full = id; around({ id }); draw(); void load(); return; }
  if (full === was) { full = id; sessionStorage.setItem(FULL, id); } change(watched().map((x) => (x === was ? id : x)));
});
const pad = notePanel((id, text) => box.write(id, text), (text) => tell(text), (id, files) => box.attach(id, files)), grip = el('div', 'grip');
/** A diagram in a reply: a card that shows it beside the chat, on full screen. */
const draws = (id: string): Draws => (text, heading) => {
  const d = { title: titleOf(text, heading), text }, b = button('', () => { if (full !== id) setFull(id); side.diagram(d); }, 'made');
  b.dataset.k = `draw ${id} ${keyOfDrawing(text)}`; b.append(el('span', '', el('b', '', d.title), el('small', '', 'Diagram')), el('span', 'open', 'Show beside')); return b;
};
const side = beside({ pad, write: (id, text) => box.write(id, text), say: (text) => tell(text), open: (id, file) => void ask('file', { id, path: file }), opens: (id) => opener(id), draws });
/** What you select in a file beside the chat can go into a note. */
const pick = el('div', 'float'); pick.hidden = true; document.body.append(pick);
document.addEventListener('mouseup', (e) => {
  if (pick.contains(e.target as Node)) return; pick.hidden = true;
  const s = getSelection(), from = (s?.anchorNode instanceof Element ? s.anchorNode : s?.anchorNode?.parentElement)?.closest('.beside .paper'); if (!full || !s || s.isCollapsed || !from) return;
  const range = s.getRangeAt(0), r = range.getBoundingClientRect(), name = from.closest('.view')?.querySelector('.viewbar b')?.textContent ?? '', add = button('Add to note', () => { const c = range.commonAncestorContainer, table = (c instanceof Element ? c : c.parentElement)?.closest('table'); pad.put(`From ${name}`, table ? table.outerHTML : el('div', '', range.cloneContents()).innerHTML); /* cells alone are no table */ s.removeAllRanges(); pick.hidden = true; }, 'flat');
  add.onmousedown = (x) => x.preventDefault(); pick.replaceChildren(add); pick.hidden = false; pick.style.left = `${Math.max(8, r.left)}px`; pick.style.top = `${Math.max(8, r.top - pick.offsetHeight - 6)}px`;
});
document.addEventListener('keydown', (e) => { if (full && e.ctrlKey && e.code === 'Backquote') { e.preventDefault(); side.flip(); } });
/* A pin of a chat that is not on screen brings it there, in the place of the one you were reading */
const pins = pinning({ say: (text) => tell(text), open: (session, from) => { if (solo) return tell('That pin is in another chat. Open it in Sessions.'); const l = watched(); change(l.includes(session) ? l : l.includes(from) ? l.map((x) => (x === from ? session : x)) : [session, ...l], session); if (full) setFull(session); } });
/** What a reply says can be taken over into a note, and each of its tables on its own. */
function takes(id: string, x: Item, said: HTMLElement): HTMLElement {
  const under = (...kids: [string, string, () => void][]): HTMLElement => el('div', 'under', ...kids.map(([text, k, act]) => { const b = button(text, act); b.dataset.k = `${k} ${id} ${x.at}`; return b; }));
  for (const [i, wide] of [...said.querySelectorAll('.wide')].entries()) { const table = wide.querySelector('table')!; wide.after(under(['Put table in note →', `take ${i}`, () => pad.put('', table.outerHTML)], ['Copy table', `copy ${i}`, () => pad.copyTable(table)])); }
  said.append(under(['Put answer in note →', 'take', () => pad.put('', fromReply(x.text))])); return said;
}

const show = (id: string, o: Output): void => { if (o.kind === 'pdf') void ask('open', { id, file: o.file }); else if (o.kind === 'text' && /\.(md|markdown)$/i.test(o.file)) { if (full !== id) setFull(id); side.file(o); } else view(id, o); };
const KIND = { page: 'Page', picture: 'Picture', pdf: 'PDF', text: 'Document' };
function card(id: string, o: Output): HTMLElement { const b = button('', () => show(id, o), 'made'); b.dataset.k = `made ${id} ${o.file}`; b.dataset.file = o.file; b.title = o.file; b.append(el('span', '', el('b', '', o.name), el('small', '', `${KIND[o.kind]} · changed ${ago(o.at)}`)), el('span', 'open', /\.(md|markdown)$/i.test(o.file) ? 'Show beside' : 'Open')); return b; }
/** Up to three cards stand by themselves. More go into one box, a line each; from five on, three show until you ask. */
const SHOWN = 3, MANY = { page: 'page', picture: 'picture', pdf: 'PDF', text: 'document' };
function cards(id: string, list: Output[], at: number): HTMLElement[] {
  if (list.length <= SHOWN) return list.map((o) => card(id, o));
  const key = `${id} files ${at}`, box = el('div', 'madebox'), fill = (): void => {
    const fits = list.length === SHOWN + 1, all = fits || opened.has(key), rest = list.slice(SHOWN), /* a button for one line saves nothing */ kinds = (Object.keys(MANY) as Output['kind'][]).flatMap((k) => { const n = rest.filter((o) => o.kind === k).length; return n ? [`${n} ${MANY[k]}${n > 1 ? 's' : ''}`] : []; });
    const more = button(all ? '▴ Show less' : `▾ ${rest.length} more: ${kinds.join(', ')}`, () => { if (all) opened.delete(key); else opened.add(key); fill(); (box.lastElementChild as HTMLElement).focus(); }, 'more'); more.dataset.k = key; more.setAttribute('aria-expanded', String(all));
    box.replaceChildren(el('b', '', `${list.length} files`), ...(all ? list : list.slice(0, SHOWN)).map((o) => card(id, o)), ...(fits ? [] : [more]));
  };
  fill(); return [box];
}
/** The chat was compacted, by itself or with /compact: Claude Code summed it up and went on from there. Nobody wrote that: a line that opens. */
function summary(id: string, x: Item): HTMLElement {
  const key = `${id} sum ${x.at}`, d = el('details', 'steps sum', el('summary', '', 'Chat compacted: Claude summed up everything above')) as HTMLDetailsElement; (d.firstElementChild as HTMLElement).dataset.k = key;
  const fill = (): void => { if (d.open && d.children.length < 2) d.append(painted(id, words(x.text, opener(id)))); }; d.open = opened.has(key); fill(); d.ontoggle = () => { if (d.open) opened.add(key); else opened.delete(key); fill(); }; return d;
}
/** Another Claude session wrote to this one: one line with its name and its first words, which opens. */
function peer(id: string, x: Item): HTMLElement {
  const key = `${id} peer ${x.at}`, all = x.text.includes('\n') || x.text.length > 60, name = el('b', '', x.from ?? 'Another session'), about = x.waits ? 'Not read yet' : ''; if (!all) return el('div', 'peer', el('span', 'line', name, el('span', '', x.text), ...(about ? [el('small', '', about)] : [])));
  const d = el('details', 'peer', el('summary', 'line', name, el('span', '', x.text.split('\n')[0]!), ...(about ? [el('small', '', about)] : [])), el('div', 'whole', ...linked(x.text))) as HTMLDetailsElement; (d.firstElementChild as HTMLElement).dataset.k = key; d.open = opened.has(key); d.ontoggle = () => { if (d.open) opened.add(key); else opened.delete(key); }; return d;
}
/** The report of a helper this session sent out: one line that opens, with the report as it is meant to be read. */
function agent(id: string, x: Item): HTMLElement {
  const key = `${id} agent ${x.at}`, first = x.text.split('\n').find((l) => l.trim())?.replace(/^[#>\s-]+|[*`]/g, '') ?? '', d = el('details', 'peer agent', el('summary', 'line', el('i', '', 'Helper'), ...(x.from ? [el('b', '', x.from)] : []), el('span', '', first), ...(x.waits ? [el('small', '', 'Not read yet')] : []))) as HTMLDetailsElement; (d.firstElementChild as HTMLElement).dataset.k = key;
  const fill = (): void => { if (d.open && d.children.length < 2) { const w = painted(id, words(x.text, opener(id), draws(id))); w.classList.add('whole'); w.dataset.scroll = key; d.append(w); } }; d.open = opened.has(key); fill(); d.ontoggle = () => { if (d.open) opened.add(key); else opened.delete(key); fill(); }; return d;
}
/** What a link in a chat opens: something the session made, here; another file of its project, in VS Code. */
const opener = (id: string): Opens => (p, link) => { const o = outputAt(p, outputs[id] ?? []); if (o) return () => show(id, o); return link && !p.startsWith('#') && !/^(?!file:)[a-z][a-z+.-]+:/i.test(p) ? () => void ask('file', { id, path: p }) : undefined; };
/** A message can be pinned, so it says when it was written and what it is. */
function item(id: string, x: Item): HTMLElement {
  const e = built(id, x); if (x.kind !== 'step') { e.dataset.at = String(x.at); e.dataset.kind = x.kind; } return e;
}
function built(id: string, x: Item): HTMLElement {
  if (x.kind === 'sum') return summary(id, x); if (x.kind === 'peer') return peer(id, x); if (x.kind === 'agent') return agent(id, x);
  if (x.kind === 'you') return mine(id, x); if (x.kind !== 'step') { const e = el('div', x.kind, x.kind === 'said' ? painted(id, words(x.text, opener(id), draws(id))) : x.text); return full && x.kind === 'said' ? takes(id, x, e) : e; }
  const e = el('div', x.failed ? 'step failed' : 'step', el('span', '', x.failed ? `${x.text} (failed)` : x.open ? `Not done yet: ${x.text}` : x.text)); if (x.command) e.append(el('pre', '', x.command)); if (x.output) e.append(el('pre', '', ...linked(x.output))); return e;
}
/** A mockup or picture, large. Its page runs in a sandbox, cut off from this one (dev/outputs.mjs). */
function view(id: string, o: Output): void {
  const d = $<HTMLDialogElement>('view'), src = `api/ghosts/view/${id}/${o.file.split('/').map(encodeURIComponent).join('/')}?${o.at}`; let show: HTMLElement;
  if (o.kind === 'page') { const f = el('iframe') as HTMLIFrameElement; f.setAttribute('sandbox', 'allow-scripts'); f.title = o.name; f.src = src; show = f; } else if (o.kind === 'text') { show = el('div', 'doc', el('p', '', 'Loading…')); show.tabIndex = 0; const e = show; void fetch(src).then(async (r) => { if (!r.ok) throw r; e.replaceChildren(words((await r.text()).slice(0, 1e6))); }).catch(() => e.replaceChildren(el('p', '', 'That document could not be read.'))); } else { const i = el('img') as HTMLImageElement; i.alt = o.name; i.src = src; show = el('div', 'pic', i); }
  const say = button('Write about it', () => { d.close(); box.write(id, `About ${o.file}: `); });
  d.replaceChildren(el('div', 'top', el('div', '', el('h1', '', o.name), el('div', 'folder', `${o.file} · changed ${ago(o.at)}`)), button(o.kind === 'text' ? 'Open the file' : 'Open in browser', () => void ask('open', { id, file: o.file })), say, button('Close', () => d.close(), 'main')), show); d.onclose = () => d.replaceChildren(); d.showModal();
}
/** What you wrote. A long one, such as something pasted, shows its start and opens on request. Copying gives all of it, as written. */
function mine(id: string, x: Item): HTMLElement {
  const shown = x.text.replace(/\n([ \t]*\n){2,}/g, '\n\n'), lines = shown.split('\n').length, long = lines > 10 || shown.length > 700;
  const e = el('div', 'you', el('div', 'text', ...linked(shown)), ...(x.pictures && x.text !== 'Sent a picture' ? [el('small', '', x.pictures === 1 ? 'With a picture' : `With ${x.pictures} pictures`)] : []), ...(x.waits ? [el('small', '', 'Sent. It reads this after the step it is on.')] : []));
  const copy = copier(() => x.text, 'Copy your message'); copy.dataset.k = `copy ${id} ${x.at}`; if (!long) { e.append(copy); return e; }
  const key = `${id} you ${x.at}`, more = button('', () => { if (opened.has(key)) opened.delete(key); else opened.add(key); fill(); }, 'more'); more.dataset.k = key;
  const fill = (): void => { const all = opened.has(key); e.classList.toggle('short', !all); more.dataset.label = all ? '▴ Show less' : lines > 10 ? `▾ Show all ${lines} lines` : '▾ Show all'; more.ariaLabel = all ? 'Show less of your message' : 'Show all of your message'; more.setAttribute('aria-expanded', String(all)); };
  e.classList.add('long'); e.append(el('div', 'foot', more, copy)); fill(); return e;
}
/** Which folded steps are open, so they stay open when the column is built again. */
const opened = new Set<string>();
function folded(id: string, feed: Told[]): HTMLElement[] {
  return fold(feed).flatMap((p) => {
    const items = ('item' in p ? [p.item] : p.steps) as Told[], under = cards(id, items.flatMap((x) => x.cards), items[0]!.at); if ('item' in p) return [item(id, p.item), ...under]; const key = `${id} ${p.key}`, d = el('details', 'steps', el('summary', '', p.sum, ...(p.failed ? [el('span', 'bad', `, ${p.failed} failed`)] : []))) as HTMLDetailsElement;
    (d.firstElementChild as HTMLElement).dataset.k = key; const fill = (): void => { if (d.open && d.children.length < 2) d.append(...p.steps.map((x) => item(id, x))); }; d.open = opened.has(key); fill(); d.ontoggle = () => { if (d.open) opened.add(key); else opened.delete(key); fill(); }; return [d, ...under];
  });
}
/** The line under the last message while it works: its ghost floats, and the letters bob one after the other. */
function mood(id: string, look: string, does: Doing): HTMLElement { const e = el('div', 'mood', portrait(look, does === 'think' ? 'read' : does), el('span', 'word')); e.setAttribute('aria-hidden', 'true'); e.dataset.id = id; e.dataset.does = does; haunt(e); return e; }
function haunt(e: HTMLElement): void {
  const word = wordAt(e.dataset.does as Doing, e.dataset.id!, Date.now()); if (e.dataset.word === word) return; e.dataset.word = word;
  e.lastElementChild!.replaceChildren(...[...word, '.', '.', '.'].map((c, i) => { const l = el('i', '', c === ' ' ? '\u00a0' : c); l.style.animationDelay = `${i * 40}ms, ${i * 70}ms`; return l; }));
}
/** How long the thing that runs now has been running, counted every second. */
function tick(at: ParentNode = document): void { for (const c of at.querySelectorAll<HTMLElement>('[data-since]')) { const s = Math.max(0, Math.floor((Date.now() - Number(c.dataset.since)) / 1000)); c.textContent = !c.dataset.since ? '' : s < 60 ? `${s} s` : `${Math.floor(s / 60)} min ${s % 60} s`; } }
window.setInterval(beat, BEAT);
window.setInterval(() => { if (document.hidden) return; tick(); for (const e of document.querySelectorAll<HTMLElement>('.mood')) haunt(e); }, 1000);
function column(id: string): HTMLElement {
  const big = button(full ? (solo ? '⤡ Chat only' : '⤡ Exit full screen') : '⤢', () => setFull(full ? '' : id)); big.dataset.k = `full ${id}`; big.title = full ? (solo ? 'Put the document away (Esc)' : 'Back to the sessions side by side (Esc)') : 'Full screen, with your notes beside it'; big.ariaLabel = full ? (solo ? 'Chat only' : 'Exit full screen') : 'Full screen';
  const close = button('Close', () => (solo ? around({ close: true }) : change(watched().filter((x) => x !== id)))); close.dataset.k = `close ${id}`; const swap = button('Change', () => toggle({ swap: id })); swap.dataset.k = `change ${id}`; swap.title = 'Put another session here'; if (id.startsWith(NEW)) { const t = tools.find((x) => x.key === id.slice(NEW.length)); return el('section', 'col', el('div', 'top', ...(t ? [portrait(t.look, 'read')] : []), el('div', '', el('h1', '', 'New session'), el('div', 'state', t?.name ?? '')), ...(solo ? (full ? [big] : []) : [swap, big]), close), el('div', 'feed', el('p', 'step', solo ? 'It starts with your first message. It can propose changes to the architecture, and you approve them.' : 'It starts with your first message, in this tool’s folder.'))); }
  const got = find(id);
  if (!got) return el('section', 'col', el('div', 'top', el('div', '', el('h1', '', loaded ? 'This session is gone' : 'Loading…')), ...(solo ? [] : [swap]), ...(full ? [big] : []), close));
  const [t, s] = got, feed = feeds[id] ?? [], works = s.state !== 'needs' && s.state !== 'rest', now = works ? feed.filter((x) => x.open).at(-1) : undefined; close.ariaLabel = `Close ${s.title}`;
  const out = el('section', `col ${s.state}`, el('div', 'top', mini(t.look, s.state), el('div', '', el('div', 'titled', el('h1', '', s.title), pen(s, (name) => ask('rename', { id: s.id, name }))), el('div', 'state', `${t.name} · `, el('span', works ? 'go' : '', line(s)))), pins.button(id), ...(solo ? (full ? [big] : []) : [swap, big]), close)); out.ariaLabel = `${t.name}: ${s.title}`;
  if (works) { // Nothing is written down while it thinks or writes, so say that instead of the last step
    const at = now ? now.at : s.last ?? 0, clock = el('span', 'clock'); clock.dataset.since = String(at || ''); const box = el('div', 'now', el('b', '', el('span', '', 'Running now'), clock), now ? now.text : 'Thinking or writing'); if (now?.command) box.append(el('pre', '', now.command)); out.append(box); tick(out);
  }
  const list = el('div', 'feed', ...folded(id, withCards(feed.filter((x) => x !== now), outputs[id] ?? []))); list.dataset.scroll = id; list.tabIndex = 0; if (!feed.length) list.append(el('p', 'step', feeds[id] ? 'Nothing said yet.' : 'Loading…'));
  if (works) list.append(mood(id, t.look, s.thinks ? 'think' : s.state as Doing));
  const r = reviewed[id]; if (r && !works && !s.question) { const o = toOpen(r, outputs[id] ?? []); list.append(review.card(id, r, o && (() => show(id, o)))); }
  if (s.question && !s.chat) list.append(el('div', 'ask', el('b', '', 'It asks you'), el('p', '', s.question.text), el('ul', '', ...s.question.options.map((o) => el('li', '', o)))));
out.append(list); return out;
}
/** The open menu: the sessions of one tool, or every session, to put in the place of `swap`; `add` is the one for new and hidden ghosts, `retire` the last question before one goes. */
let menu: { key?: string; swap?: string; add?: boolean; retire?: { gold: number; xp: number } } | null = null;
const opens = (): string => (menu?.add ? 'add project' : menu?.key ? `tool ${menu.key}` : `change ${menu?.swap}`);
/** Says for a moment what was done. */
function tell(text: string): void { told = text; draw(); window.setTimeout(() => { if (told === text) { told = ''; draw(); } }, 7000); }
/** Makes the folder of a new project, or without a name lets the person choose one in the computer's own window. It opens with its first message. */
async function addProject(name?: string): Promise<void> {
  if (adding) return; adding = true; if (name === undefined) menu = null; draw(); const a = await ask('add', { name }, name === undefined ? 'Choose the folder of your project in the window that opened…' : ''); adding = false; if (a.ok && name !== undefined) { menu = null; typed = ''; } await load(); if (!a.ok || !a.key) { draw(); return; }
  const id = NEW + a.key, ids = watched(), t = tools.find((x) => x.key === a.key); if (!t?.sessions.length && !ids.includes(id) && ids.length < MOST) { begun(id); change([...ids, id], id); } tell(`${a.name} is here.`);
}
let adding = false, typed = '', where = '';
/** Where new projects go; `change` lets the person choose another place. */
async function place(change = false): Promise<void> { if (adding) return; adding = change; const a = await ask('add/where', { change }, change ? 'Choose where new projects go in the window that opened…' : ''); adding = false; if (a.ok) where = a.where ?? ''; draw(); }
/** Hides or retires a ghost, and takes its sessions out of this window. */
async function part(t: Tool, path: string, body: object, text: string): Promise<void> {
  const own = new Set([NEW + t.key, ...t.sessions.map((s) => s.id)]); if (!(await ask(path, { key: t.key, ...body })).ok) return;
  menu = null; tools = tools.filter((x) => x.key !== t.key); change(watched().filter((x) => !own.has(x))); tell(text);
}
/** Under the sessions of a ghost: taking it off the bar, for now or for good. */
function goodbye(t: Tool): HTMLElement[] {
  const b = (text: string, k: string, f: () => void, cls = ''): HTMLButtonElement => { const x = button(text, f, cls); x.dataset.k = `${k} ${t.key}`; return x; };
  if (!menu?.retire) {
    const busy = t.sessions.some((s) => runs(s.state)), r = b('Retire…', 'retire', () => { void ask('worth', { key: t.key }).then((a) => { if (a.ok && menu?.key === t.key) { menu = { key: t.key, retire: { gold: a.gold ?? 0, xp: a.xp ?? 0 } }; draw(); } }); }); r.disabled = busy; if (busy) r.title = 'It is still working';
    return [el('div', 'more part', b('Hide', 'hide', () => void part(t, 'change', { hidden: true }, `${t.name} is hidden. “Add” shows it again.`)), r)];
  }
  const { gold, xp } = menu.retire;
  return [el('h2', '', `Retire ${t.name}?`), el('ul', 'facts', el('li', '', `It gets a place in the Trophy Hall, at level ${levelOf(xp).level}.`), ...(gold ? [el('li', '', `Its gear is sold for ${gold.toLocaleString('en-US')} gold, half of what it cost.`)] : []), el('li', '', 'Your project and its chats stay as they are.'), el('li', '', 'Work in it again and it comes back with its level.')),
    el('div', 'more', b('Retire it', 'sure', () => void part(t, 'retire', {}, `${t.name} is in the Trophy Hall now.`), 'main'), b('Keep it', 'keep', () => { menu = { key: t.key }; draw(); }))];
}
/** New projects, and the ghosts that are hidden. */
function newcomers(): HTMLElement[] {
  const pick = button('Choose a folder…', () => void addProject()), hid = tools.filter((t) => t.hidden); pick.dataset.k = 'folder';
  const name = el('input') as HTMLInputElement, make = el('button', 'main', 'Create') as HTMLButtonElement, other = button('Change…', () => void place(true), 'link'), form = el('form', 'new', name, make) as HTMLFormElement; other.dataset.k = 'where';
  name.value = typed; name.placeholder = 'Name'; name.ariaLabel = 'Name of the new project'; name.maxLength = 80; name.dataset.k = 'name'; name.oninput = () => { typed = name.value; }; form.onsubmit = (e) => { e.preventDefault(); void addProject(name.value); };
  return [el('h2', '', 'New project'), form, el('p', 'hint', where ? `Makes a folder in ${where} ` : 'Makes a folder for it ', other), el('h2', '', 'A folder you already have'), el('div', 'more', pick), ...(hid.length ? [el('h2', '', 'Hidden')] : []), ...hid.map((t) => { const b = button('', () => { void ask('change', { key: t.key, hidden: false }).then((a) => { if (a.ok) tell(`${t.name} is back.`); }); }, 'row'); b.dataset.k = `back ${t.key}`; b.title = t.folder; b.append(portrait(t.look, 'rest'), el('b', '', t.name), el('span', '', 'Show again')); return b; })];
}
const unfolded = new Set<string>(), visible = (): Tool[] => tools.filter((t) => !t.hidden);
function toggle(m: { key?: string; swap?: string }): void { menu = menu && !menu.add && menu.key === m.key && menu.swap === m.swap ? null : m; draw(); }
function choose(id: string): void {
  const ids = watched(), old = menu?.swap; if (!old && ids.includes(id)) { if (inView().includes(id)) change(ids.filter((x) => x !== id)); else { menu = null; change(ids, id); } return; }
  if (old && full === old) { full = id; sessionStorage.setItem(FULL, id); }
  if (id.startsWith(NEW)) begun(id);
  const next = old ? ids.map((x) => (x === old ? id : x)) : [...ids, id]; if (old || next.length % SIDE === 0) menu = null; change(next, id);
}
/** One tool's sessions: the open ones, the closed ones on request, and a new one. */
function sessionsOf(t: Tool, ids: string[]): HTMLElement[] {
  const swap = !!menu?.swap, full = !swap && ids.length >= MOST, closed = t.sessions.filter((s) => !s.live && !ids.includes(s.id)), open = unfolded.has(t.key), out = [el('h2', '', t.name)]; if (!t.sessions.length) out.push(el('p', 'hint', 'No session yet.'));
  for (const s of t.sessions.filter((x) => x.live || open || ids.includes(x.id))) {
    const on = ids.includes(s.id), b = button('', () => choose(s.id), `row ${s.state}`); b.dataset.k = `row ${s.id}`; b.setAttribute('aria-pressed', String(on)); b.disabled = swap ? on : full && !on;
    b.append(portrait(t.look, s.state), el('b', '', s.title, el('span', '', line(s)))); if (on) b.append(el('span', '', inView().includes(s.id) ? 'in view' : `page ${pageOf(ids, s.id) + 1}`)); out.push(b);
  }
  const more = el('div', 'more'), fresh = button('New session', () => choose(NEW + t.key)); fresh.dataset.k = `new ${t.key}`; fresh.disabled = full || ids.includes(NEW + t.key); more.append(fresh);
  if (closed.length || open) { const b = button(open ? 'Hide closed' : `${closed.length} closed`, () => { if (open) unfolded.delete(t.key); else unfolded.add(t.key); draw(); }); b.dataset.k = `closed ${t.key}`; b.setAttribute('aria-expanded', String(open)); more.append(b); } out.push(more); return out;
}
/** The arrows at the sides, only where there is another page: how many sessions are there, and orange when one needs you. */
function drawTurns(ids: string[]): void {
  for (const [at, by, there] of [['before', -1, ids.slice(0, page * SIDE)], ['after', 1, ids.slice((page + 1) * SIDE)]] as const) {
    const b = $<HTMLButtonElement>(at), l = there.map((id) => find(id)?.[1]), n = l.filter((s) => s?.state === 'needs').length; b.hidden = !there.length; b.classList.toggle('needs', n > 0); b.onclick = () => turnTo(page + by);
    const text = `${there.length} more ${there.length === 1 ? 'session' : 'sessions'}${n ? `, ${n} ${n === 1 ? 'needs' : 'need'} you` : ''}`; b.ariaLabel = `${by < 0 ? 'Previous' : 'Next'} page: ${text}`; b.title = `${text}\n${l.map((s) => s?.title ?? 'New session').join('\n')}`; b.lastElementChild!.textContent = String(there.length);
  }
  $('cols').classList.toggle('pages', ids.length > SIDE);
}
/** Builds a part again only when it says something new, and keeps the focus and the scrolling. */
const drawn = new Map<HTMLElement, string>();
function again(at: HTMLElement, is: unknown, build: () => Node[]): void {
  const now = JSON.stringify(is); if (drawn.get(at) === now) return; drawn.set(at, now); const f = document.activeElement as HTMLElement | null, k = f && at.contains(f) ? f.dataset.k : undefined, x = at.scrollLeft, y = at.scrollTop;
  at.replaceChildren(...build()); at.scrollLeft = x; at.scrollTop = y; if (k) [...at.querySelectorAll<HTMLElement>('[data-k]')].find((e) => e.dataset.k === k)?.focus();
}
function drawChoice(ids: string[], minute: number): void {
  const l = visible().map((t) => ({ t, open: t.sessions.filter((s) => s.live).length, busy: t.sessions.filter((s) => runs(s.state)).length })).sort((a, b) => Number(b.open > 0) - Number(a.open > 0));
  const hid = tools.filter((t) => t.hidden).length, plus = (): HTMLElement => { const b = button('', () => { menu = menu?.add ? null : { add: true }; draw(); if (menu) { document.querySelector<HTMLElement>('#menu input')?.focus(); void place(); } }, 'plus'); b.dataset.k = 'add project'; b.title = 'Add a project, or show a hidden ghost'; b.disabled = adding; b.setAttribute('aria-expanded', String(!!menu?.add)); b.append('+ Add'); if (hid) b.append(el('i', '', `${hid} hidden`)); return b; };
  again($('tools'), [l.map(({ t, open, busy }) => [t.key, t.name, t.look, t.state, t.needs, open, busy]), menu, hid, loaded, adding], () => [...l.map(({ t, open, busy }) => {
    const b = button('', () => toggle({ key: t.key })); b.dataset.k = `tool ${t.key}`; b.title = t.folder; b.setAttribute('aria-expanded', String(menu?.key === t.key)); b.append(portrait(t.look, t.state), t.name); if (t.needs) b.append(el('i', 'hot', `${t.needs} ${t.needs === 1 ? 'needs' : 'need'} you`)); else if (busy) b.append(el('i', '', `${busy} running`)); else if (open) b.append(el('i', '', `${open} open`)); return b;
  }), ...(loaded ? [plus()] : [])]);
  const m = $('menu'), from = menu && (menu.key ? visible().filter((t) => t.key === menu!.key) : visible()); m.hidden = !menu?.add && !from?.length; if (m.hidden) { drawn.delete(m); return; }
  again(m, [menu, ids, page, menu!.add ? [where, tools.filter((t) => t.hidden).map((t) => [t.key, t.name])] : from, [...unfolded], menu!.add ? 0 : minute], () => (menu!.add ? newcomers() : menu!.retire ? goodbye(from![0]!) : [...(menu!.key && ids.length >= MOST ? [el('p', 'hint', `${MOST} are open. Click one that is in view to take it out, or use Change on a column.`)] : []), ...from!.flatMap((t) => [...sessionsOf(t, ids), ...(menu!.key ? goodbye(t) : [])])]));
  const by = [...document.querySelectorAll<HTMLElement>('[data-k]')].find((e) => e.dataset.k === opens())?.getBoundingClientRect(); if (!by) return;
  m.style.top = `${by.bottom + 6}px`; m.style.left = `${Math.max(8, Math.min(menu!.key || menu!.add ? by.left : by.right - m.offsetWidth, innerWidth - m.offsetWidth - 8))}px`; m.style.maxHeight = `${innerHeight - by.bottom - 20}px`;
}
document.addEventListener('click', (e) => { const t = e.target as HTMLElement; if (menu && t.isConnected && !t.closest('#menu, #tools, [data-k^="change "]')) { menu = null; draw(); } });
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape' || menu || !full || e.defaultPrevented || $<HTMLDialogElement>('view').open) return;
  const at = document.activeElement as HTMLElement | null; if (at?.isContentEditable || /^(TEXTAREA|INPUT|SELECT)$/.test(at?.tagName ?? '')) return; setFull('');
});
document.addEventListener('keydown', (e) => { if (e.key !== 'Escape' || !menu) return; const k = opens(); menu = null; draw(); [...document.querySelectorAll<HTMLElement>('[data-k]')].find((x) => x.dataset.k === k)?.focus(); });
window.addEventListener('resize', () => { if (menu) { menu = null; draw(); } });
const free = (): HTMLElement => el('section', 'col add', loaded && !tools.length ? emptyStart('Your chats with Claude appear here.') : el('p', '', !loaded ? 'Loading…' : visible().length ? 'Click a ghost above to add one of its sessions.' : 'All your ghosts are hidden. “Add” above shows one again.'));

const shown = new Map<string, string>(), ends = new Map<string, number>();
let tookMode = false;
if (solo.startsWith(NEW)) begun(solo, asked_.get('auto') === '1' || undefined);
/** Inside an editor tab a page may not open windows: the server does it. */
if (window.top !== window) document.addEventListener('click', (e) => { const a = (e.target as HTMLElement).closest<HTMLAnchorElement>('a.web'); if (a) { e.preventDefault(); void ask('link', { url: a.href }); } });
function draw(): void {
  const cols = $('cols'), all = listed(); if (full && !all.includes(full)) { full = ''; if (!solo) sessionStorage.removeItem(FULL); } page = pageOf(all, full || null, page); const ids = inView(), keys = full ? [full] : ids.length < 2 && !solo ? [...ids, 'add'] : ids, minute = Math.floor(Date.now() / 60000); $('sum').textContent = note || told;
  for (const c of [...cols.children] as HTMLElement[]) if (c.dataset.id && !keys.includes(c.dataset.id)) { c.remove(); shown.delete(c.dataset.id!); ends.delete(c.dataset.id!); }
  const low = [...cols.querySelectorAll<HTMLElement>('.col:not(.add) .feed')].filter((f) => f.scrollHeight - f.scrollTop - f.clientHeight < 40).map((f) => f.dataset.scroll);
  for (const k of ids) box.update(k, find(k)?.[1], chats[k]); // The message box stays while the rest is built again: what you type is yours
  keys.forEach((k, i) => { // Only a column that says something new is built again: its scrolling and focus stay
    const is = JSON.stringify(k === 'add' ? [loaded, visible().length > 0] : [find(k)?.[1], find(k)?.[0].name, find(k)?.[0].look, feeds[k], outputs[k], reviewed[k], review.stamp(k), loaded, minute, !!full, coloured.get(k)?.namer ? coloured.get(k)!.stamp : '']), old = ([...cols.children] as HTMLElement[]).find((c) => c.dataset.id === k);
    if (old && shown.get(k) === is) return; shown.set(k, is); const c = k === 'add' ? free() : column(k); c.dataset.id = k;
    const was = old?.querySelector<HTMLElement>('[data-scroll]'), y = was?.scrollTop ?? 0, end = !was || !ends.has(k) || was.scrollHeight - was.scrollTop - was.clientHeight < 40, focus = (document.activeElement as HTMLElement | null)?.dataset.k;
    if (old) { old.className = c.className; old.ariaLabel = c.ariaLabel; for (const x of [...old.children]) if (!x.classList.contains('compose')) x.remove(); old.prepend(...c.childNodes); } else { if (k !== 'add') c.append(box.of(k)); cols.insertBefore(c, cols.children[i] ?? null); }
    const at = old ?? c, now = at.querySelector<HTMLElement>('[data-scroll]'); if (now) now.scrollTop = k !== 'add' && end ? now.scrollHeight : y; if (feeds[k]) ends.set(k, 1);
    if (focus && document.activeElement === document.body) [...at.querySelectorAll<HTMLElement>('[data-k]')].find((x) => x.dataset.k === focus)?.focus();
  });
  for (const f of cols.querySelectorAll<HTMLElement>('.col:not(.add) .feed')) if (low.includes(f.dataset.scroll)) f.scrollTop = f.scrollHeight; // A request below makes the text shorter: its end stays in view
  if (!solo) { drawTurns(all); drawChoice(all, minute); } pins.mark();
  if (solo && chats[solo]?.mode === 'auto' && !tookMode) { tookMode = true; begun(solo, true); } // It asks nothing now: what you send keeps it so
  document.body.classList.toggle('full', !!full);
  if (!full) { pad.close(); side.close(); pick.hidden = true; } else {
    const t = find(full)?.[0] ?? (full.startsWith(NEW) ? tools.find((x) => x.key === full.slice(NEW.length)) : undefined); if (t) pad.open(full, t.name, t.key);
    side.show(full, outputs[full] ?? [], feeds[full]?.filter((x) => x.kind === 'said').map((x) => x.text));
  }
}
window.addEventListener('storage', (e) => { if (!solo && (e.key === WATCH || e.key === SHOW)) { page = pageOf(watched(), localStorage.getItem(SHOW), page); draw(); void load(); } });
document.addEventListener('visibilitychange', () => { if (!document.hidden) void load(); });
/** In a window of its own there is nothing but the sessions; in the main one the bar leads to the other modes. */
if (solo) {
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !full && !e.defaultPrevented && !$<HTMLDialogElement>('view').open) around({ close: true }); });
} else if (window.name === OWN) { localStorage.setItem(OWNED, '1'); window.addEventListener('pagehide', () => localStorage.removeItem(OWNED)); window.addEventListener('pageshow', () => localStorage.setItem(OWNED, '1')); } else {
  document.title = 'Doppelgeist'; rail({ mode: 'talk', busy: () => !!menu || !!full });
  const own = $<HTMLButtonElement>('own'); own.hidden = window.top !== window && window.name !== OVER; own.onclick = () => { const w = ownWindow(); if (w) { w.focus(); location.href = 'ghosts.html'; } };
}
/* The line between the chat and the notes can be dragged */
$('cols').append(grip, side.root); grip.title = 'Drag to make one side wider';
const wide = (percent: number): void => { if (percent >= 25 && percent <= 75) $('cols').style.setProperty('--chat', `${percent}%`); };
wide(Number(localStorage.getItem(WIDE)));
grip.onpointerdown = (e) => { const all = $('cols').getBoundingClientRect(); let now = 0; grip.setPointerCapture(e.pointerId); grip.onpointermove = (m) => { now = Math.round(Math.max(25, Math.min(75, (m.clientX - all.left) / all.width * 100))); wide(now); }; grip.onpointerup = () => { grip.onpointermove = null; if (now) localStorage.setItem(WIDE, String(now)); }; };
draw(); void pins.load(); void poll();
