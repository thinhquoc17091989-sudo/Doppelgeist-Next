/**
 * The bar on the left of every page: the seven modes and nothing else. It is thin, and lies over the page
 * with names and large icons while the pointer or the keyboard is on it, so the page never moves.
 */
import { architectureOf, awaitMap, backlogOf, button, el, mapsAsked, runs, watched, type Tool } from './common';

export type Mode = 'ghosts' | 'camp' | 'talk' | 'board' | 'reqs' | 'arch' | 'stats';
const MODES: [Mode, string, string, string][] = [
  ['ghosts', 'All ghosts', 'Who needs you', 'M4 20V11a8 8 0 0 1 16 0v9l-2.700-2-2.600 2-2.700-2-2.700 2-2.600-2zM9 11h.01M15 11h.01'],
  ['camp', 'Camp', 'Ghosts talk together', 'M12 3c1 3 5 5 5 9a5 5 0 0 1-10 0c0-2 1-3 2-4 0 2 1 3 2 3 1-2-1-5 1-8zM4 21l16-3M20 21L4 18'],
  ['talk', 'Sessions', 'Watch and chat', 'M4 5h16v11H11l-4 4v-4H4z'],
  ['board', 'Backlog', 'What comes next', 'M4 5h4v14H4zM10 5h4v9h-4zM16 5h4v12h-4z'],
  ['reqs', 'Requirements', 'What it must do', 'M6 3h9l4 4v14H6zM15 3v4h4M9 12l1.500 1.500L13 11M9 17l1.500 1.500L13 16M15.500 12.500h.5M15.500 17.500h.5'],
  ['arch', 'Architecture', 'Your projects’ maps', 'M8 4h8v5H8zM3 15h7v5H3zM14 15h7v5h-7zM12 9v3M6.500 15v-3h11v3'],
  ['stats', 'Stats', 'What you asked', 'M4 20h16M7 20v-7M12 20V5M17 20v-10'],
];
/** The number keys. The camp came last, so it has the last number and the others keep theirs. */
const KEYS: Mode[] = ['ghosts', 'talk', 'board', 'reqs', 'arch', 'stats', 'camp'];
const FULL = 'M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5';
/** Where a mode is. The backlog and the requirements keep to the tool in view; Architecture always starts with all maps. */
export const pageOfMode = (m: Mode, tool = ''): string => (m === 'board' ? (tool ? backlogOf(tool) : 'backlog.html') : m === 'reqs' ? `requirements.html${tool ? `?tool=${encodeURIComponent(tool)}` : ''}` : m === 'arch' ? 'architecture.html' : m === 'talk' ? 'watch.html' : m === 'stats' ? 'stats.html' : m === 'camp' ? 'camp.html' : 'ghosts.html');
/** What waits for you in a mode: finished work to look at, requirements to agree to, or sessions that ask. */
export const waiting = (m: Mode, tools: Tool[]): number => tools.reduce((n, t) => n + (t.hidden ? 0 : m === 'board' ? t.project?.check ?? 0 : m === 'reqs' ? t.project?.reqs?.need ?? 0 : m === 'talk' ? t.needs : 0), 0);

/**
 * The projects whose map is now there to look at: one asked for from this window, once its session is done with it, or
 * one that appeared while the page was open. `seen` keeps how each project stood.
 */
export function newMaps(tools: Tool[], seen: Map<string, string>, asked: [string, string][]): Tool[] {
  return tools.filter((t) => {
    const arch = t.project?.arch, was = seen.get(t.key); if (arch) seen.set(t.key, arch); if (arch !== 'check') return false;
    const id = asked.find(([k]) => k === t.key)?.[1]; if (!id) return was === 'no';
    const s = t.sessions.find((x) => x.id === id); return !s || (!runs(s.state) && !s.asks);
  });
}

/** The frame a page shows another mode in, over itself, so that it stays as it is underneath (architecture.ts). */
export const OVER = 'doppel-over';

const KEEP = 'doppelgeist.rail', STILL = 'doppelgeist.still', SVG = 'http://www.w3.org/2000/svg';
function icon(d: string): SVGElement { const s = document.createElementNS(SVG, 'svg'), p = document.createElementNS(SVG, 'path'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); p.setAttribute('d', d); s.append(p); return s; }
const typing = (e: Element | null): boolean => !!e && (/^(INPUT|TEXTAREA|SELECT)$/.test(e.tagName) || (e as HTMLElement).isContentEditable);

type Options = {
  mode: Mode;
  /** The tool this page shows, '' for all of them. */
  tool?: () => string;
  /** True while Esc belongs to the page: something is open that it closes. */
  busy?: () => boolean;
  /** A page that reads the tools itself hands them over with `take`. */
  feeds?: boolean;
  full?: () => void;
  /** True when the page made the move itself, because it has to stay: it shows that page over itself. */
  away?: (page: string) => boolean;
};
export function rail(o: Options): { draw: () => void; take: (tools: Tool[]) => void; cover: (on: boolean) => void } {
  // Shown over a map that is still being drawn: Architecture is underneath, and is gone back to rather than loaded
  const over = window.name === OVER && window.parent !== window;
  const under = (search = ''): void => window.parent.postMessage({ doppel: 'back', search }, location.origin);
  if (over && o.mode === 'arch') under(location.search);
  let covered = false, drawing = '';
  /** Goes to another mode's page. */
  const move = (page: string): void => { if (over && page.startsWith('architecture.html')) under(new URL(page, location.href).search); else if (!o.away?.(page)) location.href = page; };
  const nav = el('nav'), inner = el('div', 'inner'); nav.id = 'rail'; nav.ariaLabel = 'Doppelgeist'; nav.append(inner); document.body.prepend(nav); document.body.classList.add('railed');
  let tools: Tool[] = [], drawn = ''; try { const l: unknown = JSON.parse(sessionStorage.getItem(KEEP) ?? '[]'); if (Array.isArray(l)) tools = l as Tool[]; } catch { /* nothing kept */ }

  // It opens after a moment, so passing over it does nothing, and stays closed on the page a click in it led to
  let timer = 0, still = sessionStorage.getItem(STILL) === '1'; sessionStorage.removeItem(STILL);
  const set = (open: boolean, after: number): void => { clearTimeout(timer); timer = window.setTimeout(() => nav.classList.toggle('open', open), after); };
  nav.addEventListener('pointerenter', (e) => { if (!still && e.pointerType !== 'touch') set(true, 120); });
  nav.addEventListener('pointerleave', () => { still = false; set(false, 180); });
  document.addEventListener('pointerover', (e) => { if (still && !nav.contains(e.target as Node)) still = false; }, { passive: true });
  nav.addEventListener('focusin', (e) => { if ((e.target as Element).matches(':focus-visible')) set(true, 0); });
  nav.addEventListener('focusout', (e) => { if (!nav.contains(e.relatedTarget as Node | null) && !nav.matches(':hover')) set(false, 0); });
  const shut = (): void => { still = nav.matches(':hover'); clearTimeout(timer); nav.classList.remove('open'); };

  const row = (r: HTMLElement, k: string, pic: Element, name: string, about: string, n: number, end = ''): HTMLElement => {
    r.dataset.k = k; r.title = name; const p = el('span', 'face'); p.append(pic); if (n) { const i = el('i', 'num', String(n)); i.ariaLabel = `${n} waiting for you`; p.append(i); }
    r.append(p, el('span', 'txt', el('b', '', name), ...(about ? [el('small', '', about)] : []))); if (end) r.append(el('kbd', '', end)); return r;
  };
  const draw = (): void => {
    const at = o.tool?.() ?? '', n = MODES.map(([m]) => waiting(m, tools)), now = JSON.stringify([at, n, drawing]); if (now === drawn) return; drawn = now;
    const f = document.activeElement as HTMLElement | null, k = f && nav.contains(f) ? f.dataset.k : undefined, y = inner.scrollTop;
    inner.replaceChildren(...MODES.map(([m, name, about, d], i) => { const a = el('a', 'mode') as HTMLAnchorElement; a.href = pageOfMode(m, at); if (m === o.mode) a.setAttribute('aria-current', 'page'); a.onclick = (e) => { sessionStorage.setItem(STILL, '1'); if (e.ctrlKey || e.metaKey || e.shiftKey) return; if ((over && m === 'arch') || o.away?.(a.getAttribute('href')!)) { e.preventDefault(); shut(); if (over) under(); } }; const busy = m === 'arch' ? drawing : ''; a.classList.toggle('drawing', !!busy); return row(a, `mode ${m}`, icon(d), name, busy || about, n[i]!, String(KEYS.indexOf(m) + 1)); }),
      ...(o.full ? [row(button('', () => { shut(); o.full!(); }, 'mode fit'), 'full', icon(FULL), 'Full screen', 'Only the drawing', 0)] : []));
    inner.scrollTop = y; if (k) [...nav.querySelectorAll<HTMLElement>('[data-k]')].find((x) => x.dataset.k === k)?.focus();
  };
  // A drawn map is shown in this window. Never over something half written or open: then a note says so, and waits.
  const seen = new Map<string, string>(), waited = new Map<string, boolean>(), note = el('div'); note.id = 'mapready'; note.setAttribute('role', 'status'); note.hidden = true; document.body.append(note);
  const holds = (): boolean => !!o.busy?.() || !!document.querySelector('dialog[open], :popover-open') || [...document.querySelectorAll('textarea')].some((t) => !!t.value.trim()) || (typing(document.activeElement) && !!((document.activeElement as HTMLInputElement).value ?? document.activeElement!.textContent ?? '').trim());
  const forget = (key: string): void => { awaitMap(key, ''); if (note.dataset.key === key) note.hidden = true; };
  const showMap = (key: string): void => { forget(key); move(architectureOf(key)); };
  // `go`: it may be shown at once, as a map asked for here or of this window's own project; another tool's only says so.
  const ready = (t: Tool, go: boolean, changed = false): void => {
    if (covered) return; // The page shown over this one says it, or goes there
    if (o.mode === 'arch' && (o.tool?.() === t.key || (t.here && new URLSearchParams(location.search).has('here')))) { forget(t.key); return; } // It is on the screen already
    if (go && !holds()) { showMap(t.key); return; }
    note.dataset.key = t.key; note.hidden = false;
    note.replaceChildren(button(`${changed ? `A change to the map of ${t.name} waits for you` : `The map of ${t.name} is drawn`}. Look at it ▸`, () => showMap(t.key), 'main'), button('✕', () => forget(t.key), 'shut')); note.lastElementChild!.setAttribute('aria-label', 'Later');
  };
  // Told of a proposal at once, also while this window is behind others. Let go when the page is left: a browser
  // keeps only six connections to one address, and a page kept for Back would hold on to its own.
  let events: EventSource | null = null;
  const hear = (e: MessageEvent): void => { let m: { type?: string; waiting?: boolean }; try { m = JSON.parse(String(e.data)) as typeof m; } catch { return; } if (m.type !== 'proposals-changed' || !m.waiting) return;
    void fetch('api/ghosts').then((r) => r.json()).then((a: { ok: boolean; tools?: Tool[] }) => { if (!a.ok || !a.tools) return; take(a.tools); const t = a.tools.find((x) => x.here); if (t && t.project?.arch === 'on') ready(t, false, true); }).catch(() => { /* the next look finds it */ }); };
  const listen = (): void => { events?.close(); events = new EventSource('api/events?shell'); events.onmessage = hear; };
  listen(); window.addEventListener('pagehide', () => { events?.close(); events = null; }); window.addEventListener('pageshow', (e) => { if (e.persisted) listen(); });
  const take = (l: Tool[]): void => { const asked = mapsAsked(); for (const t of newMaps(l, seen, asked)) ready(t, t.here || asked.some(([k]) => k === t.key));
    for (const t of l) { const now = t.project?.waits; if (now && waited.get(t.key) === false && t.project!.arch === 'on') ready(t, false, true); if (now !== undefined) waited.set(t.key, now); } tools = l; try { sessionStorage.setItem(KEEP, JSON.stringify(l.map((t) => ({ needs: t.needs, hidden: t.hidden, project: { check: t.project?.check ?? 0, reqs: { need: t.project?.reqs?.need ?? 0 } } })))); } catch { /* full: the next page waits for its first answer */ } draw(); };

  // Before the page's own keys, so Esc closes what is open first and leaves the mode only after that
  window.addEventListener('keydown', (e) => {
    if (covered || e.ctrlKey || e.altKey || e.metaKey || e.shiftKey || typing(document.activeElement) || document.querySelector('dialog[open], :popover-open')) return;
    const m = KEYS[Number(e.key) - 1] ?? (e.key === 'Escape' && o.mode !== 'ghosts' && !o.busy?.() ? 'ghosts' : undefined); if (m && m !== o.mode) { e.preventDefault(); move(pageOfMode(m, o.tool?.())); }
  }, true);
  const poll = async (): Promise<void> => { if (!document.hidden) try { const a = await (await fetch('api/ghosts')).json() as { ok: boolean; tools?: Tool[] }; if (a.ok && a.tools) take(a.tools); } catch { /* the page says it */ } window.setTimeout(() => void poll(), 5000); };
  // The next start opens where the person was last: told when this page opens, when it shows something else, and when they come back to it
  let told = '';
  const tell = (again = false): void => {
    if (covered) return; // The page over this one is what the person sees
    const now = JSON.stringify({ page: o.mode, tool: o.tool?.() ?? '', here: o.mode === 'arch' && new URLSearchParams(location.search).has('here'), ids: o.mode === 'talk' ? watched() : [] }); if (now === told && !again) return; told = now;
    void fetch('api/ghosts/place', { method: 'POST', headers: { 'content-type': 'application/json' }, body: now, keepalive: true }).catch(() => { told = ''; });
  };
  tell(); window.setInterval(() => { if (!document.hidden) tell(); }, 1000); window.addEventListener('focus', () => tell(true)); window.addEventListener('pagehide', () => tell());
  if (over) window.addEventListener('message', (e) => {
    const m = e.source === window.parent && e.origin === location.origin ? e.data as { doppel?: string; text?: unknown } | null : null; if (m?.doppel === 'drawing') { drawing = String(m.text ?? ''); draw(); }
  });
  // While another page lies over this one, it listens for nothing: a browser keeps only six connections to one address
  const cover = (on: boolean): void => { covered = on; if (on) { events?.close(); events = null; } else { listen(); tell(true); } };
  draw(); if (!o.feeds) void poll(); return { draw, take, cover };
}
