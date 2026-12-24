/** What the ghosts page and the watch window share. */
import type { State } from './sprite';

export type Session = { id: string; title: string; live: boolean; since: number; state: State; asked: string; steps: string[]; said: string; question: { text: string; options: string[] } | null };
export type Tool = { key: string; name: string; folder: string; look: string; state: State; hidden: boolean; here: boolean; sessions: Session[] };
export type Answer = { ok: boolean; hint?: string; tools?: Tool[]; looks?: string[] };

export const $ = <T extends HTMLElement>(id: string): T => document.getElementById(id) as T;
/** Everything shown comes from transcripts, so it only ever goes in as text. */
export const el = (tag: string, cls = '', ...kids: (Node | string)[]): HTMLElement => { const e = document.createElement(tag); if (cls) e.className = cls; e.append(...kids); return e; };
export const button = (text: string, act: () => void, cls = ''): HTMLButtonElement => { const b = el('button', cls, text) as HTMLButtonElement; b.type = 'button'; b.onclick = act; return b; };
export const DOES: Record<State, string> = { needs: 'Needs you', test: 'Testing', build: 'Building', read: 'Reading', rest: 'Resting' };
export const ago = (t: number): string => { const m = Math.floor((Date.now() - t) / 60000); return m < 1 ? 'just now' : m < 60 ? `${m} min ago` : m < 1440 ? `${Math.floor(m / 60)} h ago` : `${Math.floor(m / 1440)} d ago`; };
export const doing = (s: Session): string => s.state === 'needs' ? (s.question ? 'Has a question' : 'Finished, waiting for you') : s.state === 'rest' ? (s.live ? 'Resting' : 'Closed') : DOES[s.state];

/** The sessions in the watch window, at most three. Kept in the browser, so the page and the window agree. */
export const MOST = 3, WATCH = 'doppelgeist.watch';
export function watched(): string[] { try { const l: unknown = JSON.parse(localStorage.getItem(WATCH) ?? '[]'); return Array.isArray(l) ? l.filter((x): x is string => typeof x === 'string').slice(0, MOST) : []; } catch { return []; } }
export function watch(ids: string[]): void { localStorage.setItem(WATCH, JSON.stringify([...new Set(ids)].slice(0, MOST))); }
