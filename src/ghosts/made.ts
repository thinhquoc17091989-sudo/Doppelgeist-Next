/** Where a session's mockups and pictures belong in its chat: under the message that links them, or where they were saved. */
import type { Item } from './fold';
import { named } from './words';

/** Something the session made for you to look at. */
export type Output = { file: string; name: string; at: number; kind: 'page' | 'picture' | 'pdf' | 'text' };
/** The output a written path means. It can be whole, start in another folder, or be only the name. */
export function outputAt(path: string, made: Output[]): Output | undefined {
  if (/^https?:/i.test(path)) return undefined; let p = path; try { p = decodeURIComponent(p); } catch { /* as it is */ }
  p = p.replace(/\\/g, '/').replace(/[?#].*$/, '').replace(/(\.\w+):\d.*$/, '$1').replace(/^(\.\.?\/)+/, '').toLowerCase(); if (!p) return undefined;
  return made.find((o) => { const f = o.file.toLowerCase(); return p === f || p.endsWith(`/${f}`) || f.endsWith(`/${p}`); });
}
export type Told = Item & { cards: Output[] };
/**
 * The feed with its cards. A file gets one only under the latest answer that names it, in the order named there. One
 * that no answer names goes under the last answer of the turn that saved it, newest first; while that turn has no
 * answer yet, after the last thing that happened before it was saved.
 */
export function withCards(feed: Item[], made: Output[]): Told[] {
  const says = feed.map((x) => (x.kind === 'said' ? [...new Set(named(x.text).flatMap((p) => outputAt(p, made) ?? []))] : [])), last = new Map<Output, number>();
  says.forEach((l, i) => l.forEach((o) => last.set(o, i)));
  const out: Told[] = feed.map((x, i) => ({ ...x, cards: says[i]!.filter((o) => last.get(o) === i) }));
  for (const o of [...made].sort((a, b) => b.at - a.at)) {
    if (last.has(o) || !out.length || o.at < out[0]!.at) continue; let i = out.length - 1; while (i > 0 && out[i]!.at > o.at) i--;
    let to = i; for (let n = i; n < out.length && (n === i || out[n]!.kind !== 'you'); n++) if (out[n]!.kind === 'said') to = n;
    out[to]!.cards.push(o);
  }
  return out;
}
