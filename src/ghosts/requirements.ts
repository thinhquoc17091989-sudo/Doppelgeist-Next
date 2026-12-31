/** The requirements of one project: a line for each, where it stands, and on the right all of the picked one. */
import { $, again, button, drawn, el, openWatch, typing, type Answer, type Tool } from './common';
import { wordDiff } from '../core/compare';
import { begun, startMode } from './how';
import { openProject } from './setup';
import { rail } from './rail';
import { emptyStart } from './start';
import { portrait } from './sprite';

type State = 'changed' | 'draft' | 'agreed' | 'building' | 'untested' | 'works';
type Work = { id: string; title: string; runs: boolean; asks: boolean; step: string; said: string; known: boolean };
type Req = { id: string; title: string; feature: string; words: string; checks: { text: string; test: string; ok: boolean }[]; code: string[]; block: string; from: string; open: string[]; decided: string[]; change: { was: string; now: string; why: string; gone?: boolean } | null; state: State; session: Work | null };
type Got = Answer & { file?: string; features?: { name: string; about: string }[]; items?: Req[]; ideas?: { id: string; title: string; kind: string }[]; drafting?: Work | null; req?: string };
const WORD: Record<State, string> = { changed: 'Change to check', draft: 'Draft', agreed: 'Ready to build', building: 'Being built', untested: 'Built, not all tested', works: 'Works' };
const needs = (r: Req): boolean => r.state === 'changed' || r.state === 'draft' || !!r.session?.asks;
const FILTERS: [string, (r: Req) => boolean][] = [['All', () => true], ['Need you', needs], ['Ready to build', (r) => r.state === 'agreed'], ['Not all tested', (r) => r.state === 'untested'], ['Works', (r) => r.state === 'works']];
const GONE = 'Doppelgeist is not running any more. Open it again from VS Code.', LAST = 'doppelgeist.reqs';

let tools: Tool[] = [], got: Got = { ok: true }, only = new URLSearchParams(location.search).get('tool') ?? localStorage.getItem(LAST) ?? '', picked = '', filter = 0, find = '', editing = false, sure = false, choosing = false, offline = false, shown = '', turn = 0, busy = false;
const items = (): Req[] => got.items ?? [], one = (): Req | undefined => items().find((r) => r.id === picked), tool = (): Tool | undefined => tools.find((t) => t.key === only);

let timer = 0;
function toast(s: string): void { const t = $('toast'); t.textContent = s; t.hidden = !s; clearTimeout(timer); timer = window.setTimeout(() => { t.hidden = true; }, 6000); }
async function call(path: string, body?: object): Promise<Got> { try { return await (await fetch(`api/ghosts/${path}`, body ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) } : {})).json() as Got; } catch { return { ok: false, hint: GONE }; } }
async function load(force = false): Promise<void> {
  const at = ++turn, key = only, a = await call(`reqs?tool=${encodeURIComponent(key)}`); if (at !== turn) return; offline = !a.ok;
  if (a.ok) { tools = a.tools ?? []; if (!tools.some((t) => t.key === only && !t.hidden)) { const l = tools.filter((t) => !t.hidden), t = l.find((x) => x.project?.reqs?.n) ?? l[0]; only = t?.key ?? ''; if (only && only !== key) return load(true); } got = a; shown = only; bar.take(tools); } draw(force);
}
async function act(what: string, body: object, doing = ''): Promise<Got> {
  if (busy) return { ok: false }; busy = true; if (doing) toast(doing); turn++; const a = await call(`reqs/${what}`, { key: only, mode: startMode(), ...body }); busy = false; if (a.ok && a.id) begun(a.id); if (!a.ok) toast(a.hint ?? 'That did not work.'); await load(a.ok); return a;
}
async function poll(): Promise<void> { if (!document.hidden && !busy) await load(); window.setTimeout(() => void poll(), 3000); }
function show(key: string): void { only = key; picked = find = ''; filter = 0; editing = sure = choosing = false; $<HTMLInputElement>('find').value = ''; localStorage.setItem(LAST, key); history.replaceState(null, '', `requirements.html?tool=${encodeURIComponent(key)}`); void load(true); }
function pick(id: string): void { picked = picked === id ? '' : id; editing = sure = false; draw(true); if (picked) $('one').scrollTop = 0; }
const chat = (id: string): void => openWatch(id, toast);

const bar = rail({ mode: 'reqs', tool: () => only, busy: () => !!picked, feeds: true });
function draw(force = false): void {
  if (picked && !one()) { picked = ''; editing = false; } bar.draw(); const here = shown === only && !!got.file, l = items();
  again($('tools'), [tools.map((t) => [t.key, t.name, t.look, t.state, t.hidden, t.project?.reqs]), only], () => tools.filter((t) => !t.hidden).map((t) => { const q = t.project?.reqs, b = button('', () => show(t.key), q?.n ? 'tab' : 'tab none'); b.dataset.k = `tab ${t.key}`; b.title = t.folder; b.setAttribute('aria-pressed', String(t.key === only)); b.append(portrait(t.look, t.state), t.name); if (q?.need) { const i = el('i', '', String(q.need)); i.title = `${q.need} need you`; b.append(i); } return b; }));
  $('tools').parentElement!.hidden = shown === only && !tools.length; $('bar').hidden = !here && !choosing; $('filters').hidden = $('find').hidden = !l.length;
  again($('filters'), [filter, FILTERS.map(([, f]) => l.filter(f).length)], () => FILTERS.map(([n, f], i) => { const b = button(n, () => { filter = i; draw(true); }, i === 1 ? 'hot' : ''); b.dataset.k = `filter ${n}`; b.setAttribute('aria-pressed', String(i === filter)); b.append(el('b', '', String(l.filter(f).length))); return b; }));
  again($('list'), [got, picked, filter, find, choosing, offline, shown === only, tool()?.name], list, force);
  const box = $('one'), r = one(); box.hidden = !r; if (!r) { drawn.delete(box); box.replaceChildren(); return; } if (force || !typing(box)) again(box, [r, editing, sure, got.features], () => (editing ? form(r) : panel(r)), force);
}

function list(): Node[] {
  if (offline) return [el('p', 'empty', GONE)]; if (shown !== only) return [el('p', 'empty', 'Loading…')]; const t = tool(); if (!t) return [tools.length ? el('p', 'empty', 'All your ghosts are hidden. Show one again under All ghosts.') : emptyStart('What each project must do stands here.')];
  const d = got.drafting, out: Node[] = d ? [el('div', 'note', el('span', '', el('b', '', d.asks ? 'The session that writes them asks you something. ' : 'A session is writing the requirements. '), d.asks ? '' : d.step), keyed(button(d.asks ? 'Answer it' : 'Watch', () => chat(d.id)), 'drafting'))] : [];
  if (!items().length) return [...out, ...(d ? [] : [begin(t)])];
  const l = items().filter((r) => FILTERS[filter]![1](r) && `${r.id} ${r.title} ${r.words}`.toLowerCase().includes(find.toLowerCase())); if (!l.length) return [...out, el('p', 'empty', 'None of them fits. Choose All to see every one.')];
  const names = [...new Set([...(got.features ?? []).map((f) => f.name), ...l.map((r) => r.feature)])], body = el('tbody');
  for (const n of names) { const mine = l.filter((r) => r.feature === n); if (!mine.length) continue; if (n) { const c = el('td', '', n, el('small', '', got.features?.find((f) => f.name === n)?.about ?? '')) as HTMLTableCellElement; c.colSpan = 5; body.append(el('tr', 'part', c)); } body.append(...mine.map(row)); }
  return [...out, el('table', '', el('thead', '', el('tr', '', ...['Requirement', 'State', 'Block', 'Code', 'Tested'].map((h) => el('th', '', h)))), body)];
}
const keyed = <T extends HTMLElement>(e: T, k: string): T => { e.dataset.k = k; return e; };
const state = (r: Req): HTMLElement => el('span', `st ${r.session?.asks && r.state === 'building' ? 'changed' : r.state}`, r.session?.asks && r.state === 'building' ? 'Asks you something' : WORD[r.state]);
function row(r: Req): HTMLElement {
  const n = r.checks.filter((c) => c.ok).length, all = r.checks.length, built = r.state !== 'draft' && r.state !== 'agreed', name = keyed(button('', () => pick(r.id), 'name'), `req ${r.id}`); name.append(el('span', 'id', r.id), r.title); name.setAttribute('aria-pressed', String(r.id === picked));
  const e = el('tr', r.id === picked ? 'req on' : 'req', el('td', '', name, el('small', '', r.words)), el('td', '', state(r)), el('td', '', r.block), el('td', '', ...(r.code.length ? [el('code', '', r.code[0]!), ...(r.code.length > 1 ? [el('small', '', `and ${r.code.length - 1} more`)] : [])] : [])), el('td', '', !all ? (built ? el('span', 'hot', 'No checks') : '') : built || n ? el('span', n < all ? 'hot' : '', `${n} of ${all}`) : ''));
  e.onclick = (x) => { if (!(x.target as HTMLElement).closest('button') && !getSelection()?.toString()) pick(r.id); }; return e;
}
/** A project without any: they are a choice, and nothing is written before the person makes it. */
function begin(t: Tool): HTMLElement {
  const way = (name: string, about: string, f: () => void): HTMLElement => { const b = keyed(button(name, f), `way ${name}`); b.append(el('small', '', about)); return b; }, ideas = got.ideas ?? [];
  if (choosing) return el('div', 'begin', el('h1', '', 'Which ones shall it do for sure?'), el('p', '', 'Each becomes a draft, and stays in the backlog too.'), el('div', 'ways ideas', ...ideas.map((i) => keyed(button(i.title, () => void add({ item: i.id })), `idea ${i.id}`))), el('div', 'does', keyed(button('Back', () => { choosing = false; draw(true); }), 'back')));
  return el('div', 'begin', portrait(t.look, 'read'), el('h1', '', `${t.name} has no requirements yet`), el('p', '', 'You don’t need them. They help when several sessions work on one project and must agree on what it should do. They are kept in the project, in requirements.md.'),
    el('div', 'ways', way('Let a session read the project', 'It writes down what the project does today, and changes no code. You agree to each one or delete it.', () => void act('draft', {}, 'Starting a session…').then((a) => { if (a.ok) toast('It has started. Its drafts appear here.'); })),
      ...(ideas.length ? [way('Start from the backlog', 'Choose what you already planned.', () => { choosing = true; draw(true); })] : []), way('Write the first one myself', 'One sentence is enough.', () => { $('bar').hidden = false; $('words').focus(); })));
}
async function add(body: object): Promise<boolean> { const a = await act('add', body); if (!a.ok) return false; choosing = false; filter = 0; find = $<HTMLInputElement>('find').value = ''; picked = a.req ?? ''; editing = sure = false; draw(true); $('list').querySelector('.on')?.scrollIntoView({ block: 'nearest' }); return true; }

/* The panel */
const said = (was: string, now: string): HTMLElement => { const l = wordDiff(was, now); return el('p', 'new', ...l.flatMap((p, i) => [p.kind === 'same' ? p.text : el(p.kind, '', p.text), ...(p.kind === 'del' && l[i + 1]?.kind === 'ins' ? [' '] : [])])); };
const does = (...b: (HTMLElement | false)[]): HTMLElement => el('div', 'does', ...b.filter((x): x is HTMLElement => !!x));
function panel(r: Req): Node[] {
  const b = (text: string, k: string, f: () => void, cls = ''): HTMLButtonElement => keyed(button(text, f, cls), `do ${k}`), go = (what: string, doing = 'Starting a session…') => (): void => void act(what, { id: r.id }, doing).then((a) => { if (!a.ok) return; if (what === 'talk' && a.id) chat(a.id); else toast('A session starts on it.'); });
  const s = r.session, c = r.change, out: Node[] = [el('div', 'top', el('h1', '', el('span', 'id', r.id), r.title), b('Close', 'close', () => pick(r.id))), el('div', 'meta', state(r), ...(r.feature ? [el('span', '', r.feature)] : []), ...(r.from ? [el('span', '', `From ${r.from}`)] : [])), el('p', 'say', c ? c.was : r.words)];
  if (c) out.push(el('div', 'box', el('b', '', c.gone ? 'It was removed from the file' : 'Someone wants to change this'), ...(c.gone ? [el('p', 'why', 'You had agreed to it. Shall it really go?')] : [said(c.was, c.now)]), ...(c.why ? [el('p', 'why', c.why)] : c.gone ? [] : [el('p', 'why small', 'No reason was given.')]),
    does(b(c.gone ? 'Yes, remove it' : 'Agree', 'agree', () => void act('agree', { id: r.id, now: c.now }).then((a) => { if (a.ok) toast(c.gone ? 'Removed.' : 'Agreed. Its checks have to be tested again.'); }), 'main'), b(c.gone ? 'Put it back' : 'Keep the old words', 'keep', () => void act('keep', { id: r.id })), !!s?.known && b('Ask about it', 'why', () => chat(s.id)))));
  for (const q of r.open) { const a = el('input') as HTMLInputElement, f = el('form', 'box', el('b', '', 'Still open'), el('p', '', q), a, does(el('button', 'main', 'Answer'), b('Talk it through', `talk ${q}`, go('talk', 'Opening a chat…')))) as HTMLFormElement; a.ariaLabel = q; a.placeholder = 'Your answer'; a.dataset.k = `answer ${q}`; a.maxLength = 900; f.onsubmit = (e) => { e.preventDefault(); void act('answer', { id: r.id, open: q, text: a.value }); }; out.push(f); }
  if (s?.runs) out.push(el('div', 'box runs', el('b', '', s.asks ? 'It asks you something' : s.title || 'A session is on it'), el('p', '', s.asks ? '' : s.step), does(b(s.asks ? 'Answer it' : 'Watch', 'watch', () => chat(s.id)))));
  out.push(el('h3', '', 'It is done when'), r.checks.length ? el('ul', 'checks', ...r.checks.map((x) => { const n = el('small', '', x.ok ? '✓ Tested' : 'No test yet'); if (x.test) n.title = x.test; return el('li', '', el('span', '', x.text), n); })) : el('p', 'small', 'Nothing yet. Add how you will see that it works.'));
  if (r.decided.length) out.push(el('h3', '', 'Decided'), el('ul', '', ...r.decided.map((x) => el('li', '', x))));
  const none = (x: string): HTMLElement => el('span', 'small', x), at: Node[] = [el('span', '', 'Block'), r.block ? el('span', '', r.block) : none('Not said yet'), tool()?.project?.arch === 'no' ? el('span') : b('Open map', 'map', () => openProject(only))];
  if (r.code.length) r.code.forEach((f, i) => at.push(el('span', '', i ? '' : 'Code'), el('code', '', f), b('Open', `code ${f}`, () => void act('code', { id: r.id, file: f }, 'Opening VS Code…')))); else at.push(el('span', '', 'Code'), none('Nothing yet'), el('span'));
  at.push(el('span', '', 'Session'), s ? el('span', '', s.title || 'A session') : none('None yet'), s?.known && !s.runs ? b('Read', 'read', () => chat(s.id)) : el('span')); out.push(el('h3', '', 'Where it lives'), el('div', 'where', ...at));
  if (!c) out.push(does(r.state === 'draft' ? b('Agree to this', 'agree', () => void act('agree', { id: r.id, now: r.words }).then((a) => { if (a.ok) toast('Agreed.'); }), 'main') : r.state === 'agreed' ? b('Build it with a session', 'build', go('build'), 'main') : r.state === 'untested' && b('Add the missing tests', 'tests', go('tests'), 'main'), b('Edit', 'edit', () => { editing = true; draw(true); $('one').querySelector('textarea')?.focus(); }), !s?.runs && !r.open.length && b('Talk it through', 'talk', go('talk', 'Opening a chat…')),
    r.state === 'agreed' && b('Put in the backlog', 'backlog', () => void act('backlog', { id: r.id }).then((a) => { if (a.ok) toast('It is up next in the backlog.'); })), b(sure ? 'Click again to delete it' : 'Delete', 'delete', () => { if (sure) void act('delete', { id: r.id }).then((a) => { if (a.ok) toast('Deleted.'); }); else { sure = true; draw(true); } }, sure ? 'danger' : ''))); return out;
}
function form(r: Req): Node[] {
  const field = (id: string, label: string, v: string, rows = 0): [HTMLElement, HTMLTextAreaElement] => { const i = el(rows ? 'textarea' : 'input') as HTMLTextAreaElement, l = el('label', '', label) as HTMLLabelElement; if (rows) i.rows = rows; i.value = v; i.id = l.htmlFor = `f-${id}`; return [el('div', '', l, i), i]; };
  const [a, title] = field('title', 'Name', r.title), [w, words] = field('words', 'What it must do', r.words, 3), [c, checks] = field('checks', 'It is done when (one per line)', r.checks.map((x) => x.text).join('\n'), 5), [g, part] = field('part', 'Part of the project', r.feature), known = el('datalist', '', ...(got.features ?? []).map((f) => { const o = el('option') as HTMLOptionElement; o.value = f.name; return o; })); known.id = 'parts'; part.setAttribute('list', 'parts');
  const stop = (): void => { editing = false; draw(true); }, f = el('form', '', el('h1', '', el('span', 'id', r.id), 'Edit'), a, w, c, g, known, el('p', 'small', 'When you change what it must do, its checks have to be tested again.'), does(el('button', 'main', 'Save'), button('Cancel', stop))) as HTMLFormElement;
  f.onsubmit = (e) => { e.preventDefault(); void act('write', { id: r.id, title: title.value, words: words.value, checks: checks.value.split('\n'), feature: part.value }).then((x) => { if (x.ok) stop(); }); }; return [f];
}

const words = $<HTMLInputElement>('words'); $<HTMLFormElement>('add').onsubmit = (e) => { e.preventDefault(); void add({ words: words.value, feature: one()?.feature ?? '' }).then((ok) => { if (ok) words.value = ''; }); };
$<HTMLInputElement>('find').oninput = (e) => { find = (e.target as HTMLInputElement).value; draw(); };
document.addEventListener('keydown', (e) => { if (e.key !== 'Escape' || !picked) return; if (editing) { editing = false; draw(true); } else pick(picked); });
document.addEventListener('visibilitychange', () => { if (!document.hidden) void load(); });
draw(); void poll();
