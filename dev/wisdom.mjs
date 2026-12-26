/**
 * Wisdom: what the person earns in the Hunt by guiding their sessions well. Only their own decisions give it, or what
 * came of them, never a session that works by itself. Everything counts once, and a day gives only so much. It is kept
 * in the Hunt's file, beside the count of work (dev/hunt.mjs); what was paid with it is part of the game.
 */
import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { DIR, fileOf, readAll } from './requirements.mjs';

/** Agreeing to a requirement, deciding about a change to one, one whose checks all pass, an approved design, one looked at again that is still right, work you committed and so kept, a result you tried that works, one that works after you said what was wrong (or a failing test that passes after your message), and a rule kept from that (or a commit that changes the project's rules). Nobody has to read code for it. */
export const WISE = { agree: 1, decide: 1, proven: 2, approve: 2, confirm: 1, kept: 1, works: 1, fixed: 2, rule: 1 };
/** Little, so that it stands for many good days: a session writes twenty requirements at once, and agreeing to them is twenty clicks. */
export const DAY_MOST = 4;
const obj = (o) => (o && typeof o === 'object' && !Array.isArray(o) ? o : {}), arr = (l) => (Array.isArray(l) ? l : []);
export const readWise = (o) => { const w = obj(o); return { all: Number(w.all) || 0, day: String(w.day ?? ''), today: Number(w.today) || 0, seen: arr(w.seen), open: obj(w.open), last: arr(w.last) }; };

const two = (n) => String(n).padStart(2, '0');
export const dayOf = (now) => { const d = new Date(now); return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`; };
/** The Monday of a day's week. */
export const weekOf = (now) => { const d = new Date(now); return dayOf(new Date(d.getFullYear(), d.getMonth(), d.getDate() - ((d.getDay() + 6) % 7), 12).getTime()); };
/** What something counts as: a proven requirement once for the same words, a word about a result, a rule and a word about requirements once a day in a project, and about its design once a week. */
export const idOf = (what, key, about, now) => createHash('sha256').update(JSON.stringify([what === 'decide' ? 'agree' : what, key, what === 'agree' || what === 'decide' || ['kept', 'works', 'fixed', 'rule'].includes(what) ? dayOf(now) : what === 'approve' || what === 'confirm' ? weekOf(now) : about])).digest('hex').slice(0, 16);

/** Gives Wisdom for one thing. Null when it counted before; else how much it was, 0 once the day is full. */
export function give(s, { key, what, about = '', text = '' }, now) {
  const w = s.wise, id = idOf(what, key, about, now); if (!Object.hasOwn(WISE, what) || w.seen.includes(id)) return null;
  const day = dayOf(now); if (w.day !== day) { w.day = day; w.today = 0; }
  const got = Math.max(0, Math.min(WISE[what], DAY_MOST - w.today)); w.seen = [...w.seen, id].slice(-3000); w.all += got; w.today += got;
  const e = { n: Math.max(now, (s.log.at(-1)?.n ?? 0) + 1), tool: key, title: '', text: String(text).slice(0, 120), what: 'wise', way: what, wise: got, xp: 0 };
  s.log.push(e); w.last = [...w.last, { at: now, tool: key, way: what, text: e.text, wise: got }].slice(-12); return e;
}

const isProven = (r, folder) => r.checks.length > 0 && r.checks.every((c) => { const f = c.test.split(/[\s#:>]/)[0]; return c.ok && !!f && existsSync(join(folder, f)); });
const looked = new WeakMap();
/**
 * Requirements whose checks all pass now. One counts only when it was seen agreed to and not proven before, so what a
 * project had already gives nothing. Looked at twice a minute at most; returns the new events, null when nothing changed.
 */
export function proven(s, tools, { dir = DIR(), now = Date.now(), last = looked, force = false } = {}) {
  if (!force && now - (last.get(proven) ?? 0) < 30_000) return null; last.set(proven, now); const events = [], was = JSON.stringify(s.wise.open);
  for (const t of tools) {
    if (!t.folder) continue; let items; try { if (!fileOf(t.folder).has) continue; items = readAll(t.folder, { dir }).items; } catch { continue; }
    const open = new Set(arr(s.wise.open[t.key]));
    for (const r of items) { if (r.draft || r.change) continue; if (!isProven(r, t.folder)) open.add(r.id); else if (open.delete(r.id)) { const e = give(s, { key: t.key, what: 'proven', about: `${r.id} ${r.words}`, text: r.title }, now); if (e) events.push(e); } }
    s.wise.open[t.key] = [...open].filter((id) => items.some((r) => r.id === id)); if (!s.wise.open[t.key].length) delete s.wise.open[t.key];
  }
  return events.length || JSON.stringify(s.wise.open) !== was ? events : null;
}
