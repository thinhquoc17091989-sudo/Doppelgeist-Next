/** What the ghosts page and the watch window share. */
import { portrait, type State } from './sprite';

export type Session = { id: string; title: string; live: boolean; chat?: boolean; app?: string; since: number; state: State; asked: string; steps: string[]; said: string; question: { text: string; options: string[] } | null; /** It stopped in the middle, for an answer. */ asks?: boolean; thinks?: boolean; last?: number; model?: string; effort?: string };
export type Tool = { key: string; name: string; folder: string; look: string; state: State; needs: number; hidden: boolean; here: boolean; sessions: Session[]; project?: { arch: Arch; /** A proposal with a drawing waits. */ waits?: boolean; drawing: boolean; next: number; ideas: number; check: number; reqs?: { n: number; need: number } } };
/** Whether a project has an architecture: approved, waiting to be looked at, or none. */
export type Arch = 'on' | 'check' | 'no';
export type Answer = { ok: boolean; hint?: string; tools?: Tool[]; looks?: string[]; id?: string; files?: string[]; text?: string; key?: string; name?: string; gold?: number; xp?: number; where?: string };

export const $ = <T extends HTMLElement>(id: string): T => document.getElementById(id) as T;
/** Everything shown comes from transcripts, so it only ever goes in as text. */
export const el = (tag: string, cls = '', ...kids: (Node | string)[]): HTMLElement => { const e = document.createElement(tag); if (cls) e.className = cls; e.append(...kids); return e; };
export const button = (text: string, act: () => void, cls = ''): HTMLButtonElement => { const b = el('button', cls, text) as HTMLButtonElement; b.type = 'button'; b.onclick = act; return b; };
export const DOES: Record<State, string> = { needs: 'Needs you', test: 'Testing', build: 'Building', read: 'Reading', rest: 'Resting' };
export const ago = (t: number): string => { const m = Math.floor((Date.now() - t) / 60000); return m < 1 ? 'just now' : m < 60 ? `${m} min ago` : m < 1440 ? `${Math.floor(m / 60)} h ago` : `${Math.floor(m / 1440)} d ago`; };
const since = (t: number): string => { const m = Math.floor((Date.now() - t) / 60000); return m < 1 ? '' : m < 60 ? ` · at work for ${m} min` : ` · at work for ${Math.floor(m / 60)} h ${m % 60} min`; };
/** What a session does and since when, in one line. */
export const line = (s: Session): string => (s.state === 'needs' || s.state === 'rest' ? `${doing(s)} · ${ago(s.since)}` : `${doing(s)}${since(s.since)}`);
export const doing = (s: Session): string => s.state === 'needs' ? (s.question ? 'Has a question' : 'Finished, waiting for you') : s.state === 'rest' ? (s.live ? 'Resting' : 'Closed') : s.thinks ? 'Thinking' : DOES[s.state];

export const runs = (st: State): boolean => st !== 'needs' && st !== 'rest';
/** The maps asked for from this window, each with the session that draws it: the window shows each when it is drawn. */
const MAPPING = 'doppelgeist.mapping';
export function mapsAsked(): [string, string][] { try { const l: unknown = JSON.parse(sessionStorage.getItem(MAPPING) ?? '[]'); return Array.isArray(l) ? l.filter((x): x is [string, string] => Array.isArray(x) && typeof x[0] === 'string' && typeof x[1] === 'string') : []; } catch { return []; } }
export function awaitMap(key: string, id: string): void { const rest = mapsAsked().filter(([k]) => k !== key); sessionStorage.setItem(MAPPING, JSON.stringify(id ? [...rest, [key, id]] : rest)); }
/** The most active first: what runs, what needs you, what is open, and then the latest. */
export const active = (l: Session[]): Session[] => { const rank = (s: Session): number => (runs(s.state) ? 0 : s.state === 'needs' ? 1 : s.live ? 2 : 3); return [...l].sort((a, b) => rank(a) - rank(b) || b.since - a.since); };
/** A small ghost. One that runs uses its tool and hops along a moving road; every other one stands still. */
export const mini = (look: string, st: State): HTMLElement => (runs(st) ? el('span', 'mini runs', portrait(look, st), portrait(look, st, 1)) : el('span', 'mini', portrait(look, st)));

/** The sessions in the watch window: three to a page. Kept in the browser, so the page and the window agree. SHOW is one on the page in view. */
export const MOST = 12, SIDE = 3, WATCH = 'doppelgeist.watch', SHOW = 'doppelgeist.show';
/** The page a session is on. When it is on none, the page asked for, or the last one there is. */
export function pageOf(ids: string[], id: string | null, page = 0): number { const i = id === null ? -1 : ids.indexOf(id); return i < 0 ? Math.max(0, Math.min(page, Math.ceil(ids.length / SIDE) - 1)) : Math.floor(i / SIDE); }
export function watched(): string[] { try { const l: unknown = JSON.parse(localStorage.getItem(WATCH) ?? '[]'); return Array.isArray(l) ? l.filter((x): x is string => typeof x === 'string').slice(0, MOST) : []; } catch { return []; } }
/** The name of the sessions' own window, and the mark that it is open. */
export const OWN = 'doppelgeist-watch', OWNED = 'doppelgeist.own';
export const ownWindow = (): Window | null => window.open('watch.html', OWN, 'popup,width=1500,height=900');
/** The sessions, with this one added: in their own window when that is open, else in place of this page. */
export function openWatch(id: string, say: (text: string) => void): void {
  const now = watched(); if (id && !now.includes(id)) { if (now.length >= MOST) say(`${MOST} sessions are open there already. Close one first.`); else watch([...now, id]); }
  if (id) localStorage.setItem(SHOW, id);
  const w = localStorage.getItem(OWNED) ? ownWindow() : null; if (w) w.focus(); else location.href = 'watch.html';
}
/** The items of the backlog an address asks for: `backlog.html?tool=<key>`. */
export const backlogOf = (key: string): string => `backlog.html?tool=${encodeURIComponent(key)}`;
/** The architecture of one tool: `architecture.html?tool=<key>`. */
export const architectureOf = (key: string): string => `architecture.html?tool=${encodeURIComponent(key)}`;
/* Building a part of a page again keeps the focus and the scrolling, and happens only when it says something new. */
export const drawn = new Map<HTMLElement, string>();
export function again(at: HTMLElement, is: unknown, build: () => Node[], force = false): void {
  const now = JSON.stringify(is); if (!force && drawn.get(at) === now) return; drawn.set(at, now); const f = document.activeElement as HTMLElement | null, k = f && at.contains(f) ? f.dataset.k : undefined, x = at.scrollLeft, y = at.scrollTop;
  at.replaceChildren(...build()); at.scrollLeft = x; at.scrollTop = y; if (k) [...at.querySelectorAll<HTMLElement>('[data-k]')].find((e) => e.dataset.k === k)?.focus();
}
export const typing = (at: HTMLElement): boolean => { const f = document.activeElement; return !!f && at.contains(f) && /^(TEXTAREA|INPUT|SELECT)$/.test(f.tagName); };
export function watch(ids: string[]): void { localStorage.setItem(WATCH, JSON.stringify([...new Set(ids)].slice(0, MOST))); }

/** Copies; the older way is for an editor panel, where the clipboard is closed to pages. */
export async function copyText(text: string): Promise<boolean> {
  try { await navigator.clipboard.writeText(text); return true; } catch {
    const t = el('textarea') as HTMLTextAreaElement; t.value = text; document.body.append(t); t.select(); const did = document.execCommand('copy'); t.remove(); return did;
  }
}
const SHEETS = '<svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path d="M5.5 5.5h8v8h-8zM3 10.5h-.5v-8h8V3" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/></svg>';
/** A small button that copies, and shows a tick for a moment. It has no words of its own, so a pin of what it stands in does not keep any. */
export function copier(text: () => string, what: string): HTMLButtonElement {
  const b = button('', () => void copyText(text()).then((did) => {
    b.classList.toggle('done', did); b.title = b.ariaLabel = did ? 'Copied' : 'It could not be copied. Select it and press Ctrl+C.';
    window.setTimeout(() => { b.classList.remove('done'); b.title = b.ariaLabel = what; }, 2000);
  }), 'copy');
  b.innerHTML = SHEETS; b.title = b.ariaLabel = what; return b;
}
