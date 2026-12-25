/** The Architecture mode: the maps of all your projects, and each project's own page, filling the window. */
import { $, active, ago, architectureOf, button, el, openWatch, runs, type Answer, type Tool } from './common';
import { card, type MapOf } from './map';
import { rail } from './rail';
import { emptyStart } from './start';
import { setUp } from './setup';
import { portrait } from './sprite';

type Got = Answer & { url?: string; maps?: MapOf[] };
const GONE = 'Doppelgeist is not running any more. Open it again from VS Code.', asked = new URLSearchParams(location.search);
/** `?here` is the project this page is served for, whether it has a ghost or not; `?draw` opens a project that has no map yet. */
let own = asked.has('here'), key = asked.get('tool') ?? '', draws = asked.has('draw'), tools: Tool[] = [], loaded = false, offline = false, shown = '', drawn = '', full = false, frame: HTMLIFrameElement | null = null, failed = '', maps: MapOf[] | null = null;

let toastTimer = 0;
function toast(s: string): void { const t = $('toast'); t.textContent = s; t.hidden = !s; clearTimeout(toastTimer); toastTimer = window.setTimeout(() => { t.hidden = true; }, 6000); }
async function call(path = '', body?: object): Promise<Got> { try { return await (await fetch(`api/ghosts${path}`, body ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) } : {})).json() as Got; } catch { return { ok: false, hint: GONE }; } }
const act = async (path: string, body: object, doing = ''): Promise<Got> => { if (doing) toast(doing); const a = await call(`/${path}`, body); if (!a.ok) toast(a.hint ?? 'That did not work.'); return a; };

const bar = rail({ mode: 'arch', feeds: true, tool: () => (own ? tools.find((t) => t.here)?.key ?? '' : key), busy: () => full || own || !!key, full: () => setFull(true) });
/** One project's map, or all of them without a key. The browser's Back button follows. */
function go(k: string, here = false): void { own = here; draws = false; key = k; failed = ''; history.pushState(null, '', here ? 'architecture.html?here' : k ? architectureOf(k) : 'architecture.html'); draw(); void load(); }
const toMaps = (): void => { setFull(false); go(''); };
window.addEventListener('popstate', () => { const q = new URLSearchParams(location.search); own = q.has('here'); key = q.get('tool') ?? ''; draws = q.has('draw'); failed = ''; draw(); });
async function show(id: string, get: () => Promise<Got>): Promise<void> {
  if (shown === id) return; shown = id; drawn = ''; frame = null; $('map').replaceChildren(el('p', 'none', 'Opening the architecture…')); const a = await get(); if (shown !== id) return;
  if (!a.ok || !a.url) { shown = ''; failed = a.hint ?? 'Its page could not be opened.'; draw(); return; }
  const f = el('iframe') as HTMLIFrameElement, url = new URL(a.url === './' ? 'index.html' : a.url, location.href); url.searchParams.set('in', '1'); f.title = 'Architecture'; f.allow = 'clipboard-read; clipboard-write'; f.src = url.href; f.onload = () => tell(); frame = f; document.body.classList.add('mapped'); $('map').replaceChildren(f);
}
function draw(): void {
  bar.draw(); if (own) { void show('own', () => Promise.resolve({ ok: true, url: './' })); return; } if (!loaded && !offline) return;
  const t = tools.find((x) => x.key === key), p = t?.project; if (t && p && !failed && (p.arch !== 'no' || draws)) { void show(t.key, () => call('/project', { key: t.key })); return; }
  if (offline && frame) return; // The drawing stays, and says itself what it cannot do
  setFull(false); shown = ''; frame = null; document.body.classList.remove('mapped'); const box = $('map'), now = JSON.stringify([key, tools.map((x) => [x.key, x.name, x.look, x.hidden, x.project?.arch, x.project?.drawing]), maps, failed, offline, Math.floor(Date.now() / 60000)]); if (now === drawn) return; drawn = now;
  if (offline || failed) { const does = el('div', 'does', button('Try again', () => { failed = ''; void load(); }, 'main')); if (failed) does.append(button('All maps', toMaps)); box.replaceChildren(el('div', 'none', el('h1', '', offline ? 'Not connected' : 'That did not work'), el('p', '', offline ? GONE : failed), does)); return; }
  const f = document.activeElement as HTMLElement | null, k = f && box.contains(f) ? f.dataset.k : undefined, y = box.firstElementChild?.scrollTop ?? 0; box.replaceChildren(gallery()); box.firstElementChild!.scrollTop = y; if (k) [...box.querySelectorAll<HTMLElement>('[data-k]')].find((e) => e.dataset.k === k)?.focus();
}
/** Every map as a picture, and below them the tools without one, which is fine. */
function gallery(): HTMLElement {
  const l = tools.filter((t) => !t.hidden), has = l.filter((t) => t.project && t.project.arch !== 'no').sort((a, b) => Number(b.project!.arch === 'check') - Number(a.project!.arch === 'check')), none = l.filter((t) => !has.includes(t)), named = <T extends HTMLElement>(e: T, k: string): T => { e.dataset.k = k; return e; };
  const says = (m?: MapOf): string => (m ? `${m.count === 1 ? '1 diagram' : `${m.count} diagrams`}, changed ${ago(m.at)}` : ''), extra = (maps ?? []).filter((m) => m.own);
  const cards = [...has.map((t) => { const m = maps?.find((x) => x.key === t.key), hot = t.project!.arch === 'check'; return named(card(m, t.name, hot ? 'New: look at it and approve it' : says(m), hot, [portrait(t.look, hot ? 'needs' : 'read')], () => go(t.key)), `map ${t.key}`); }), ...extra.map((m) => named(card(m, m.name, says(m), false, [], () => go('', true)), 'map own'))];
  const bare = (t: Tool): HTMLElement => { const draws = !!t.project?.drawing, run = (): Tool['sessions'][number] | undefined => active(t.sessions).find((x) => runs(x.state)); return el('div', draws ? 'bare' : 'bare off', portrait(t.look, draws ? 'build' : 'rest'), el('span', '', el('b', '', t.name), el('small', draws ? 'go' : '', draws ? 'Its map is being drawn' : 'No map')),
    named(draws ? button('Watch it', () => openWatch(run()?.id ?? '', toast)) : button('Set up…', () => setUp({ key: t.key, name: t.name, look: t.look, busy: run()?.title }, act, () => void load())), `set ${t.key}`)); };
  return el('div', 'gallery', el('h1', '', 'Architecture'), ...(cards.length ? [el('div', 'maps', ...cards)] : [loaded && !tools.length ? emptyStart('A map of each project appears here.') : el('p', '', 'No project has a map yet. A map shows the parts of a project and how they work together. You approve it, and later you see when the code moves away from it.')]),
    ...(none.length ? [el('h2', '', cards.length ? 'Without a map. They work just as well.' : 'Your projects'), el('div', 'maps', ...none.map(bare))] : []));
}
async function load(): Promise<void> { const a = await call(); offline = !a.ok; if (a.ok && a.tools) { tools = a.tools; loaded = true; bar.take(tools); } draw(); if (a.ok && !own && !key) await pictures(); }
/** The pictures, read again when a map appears or goes, and now and then. */
let read = 0, known = '';
async function pictures(): Promise<void> { const now = JSON.stringify(tools.map((t) => [t.key, t.project?.arch])); if (now === known && Date.now() - read < 15000) return; known = now; read = Date.now(); const a = await call('/maps'); if (a.ok && a.maps) { maps = a.maps; draw(); } }
async function poll(): Promise<void> { if (!document.hidden) await load(); window.setTimeout(() => void poll(), 3000); }

/** Full screen: the drawing alone. Its own page takes its bars away when it is told to. */
const tell = (): void => frame?.contentWindow?.postMessage({ doppel: 'full', on: full }, new URL(frame.src).origin);
function setFull(on: boolean): void { if (full === on || (on && !frame)) return; full = on; document.body.classList.toggle('full', on); $('out').hidden = !on; tell(); if (on) $('out').focus(); }
$('out').onclick = () => setFull(false);
window.addEventListener('keydown', (e) => { if (e.key !== 'Escape' || document.querySelector('dialog[open]')) return; if (full) setFull(false); else if (own || key) toMaps(); });
window.addEventListener('message', (e) => { if (!frame || e.source !== frame.contentWindow) return; const m = e.data as { doppel?: string; id?: unknown } | null, d = m?.doppel; if (d === 'session' && /^[\w-]{8,64}$/.test(String(m!.id))) openWatch(String(m!.id), toast); else if (d === 'back') setFull(false); else if (d === 'maps') toMaps(); });
draw(); void poll();
