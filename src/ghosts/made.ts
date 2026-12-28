/** Where a session's mockups and pictures belong in its chat: under the message that links them, or where they were saved. */
import type { Item } from './fold';
import { codes, links } from './words';

/** Something the session made for you to look at. */
export type Output = { file: string; name: string; at: number; kind: 'page' | 'picture' | 'pdf' | 'text' };
/** The output a written path means. It can be whole, start in another folder, or be only the name. */
export function outputAt(path: string, made: Output[]): Output | undefined {
  if (/^https?:/i.test(path)) return undefined; let p = path; try { p = decodeURIComponent(p); } catch { /* as it is */ }
  p = p.replace(/\\/g, '/').replace(/[?#].*$/, '').replace(/(\.\w+):\d.*$/, '$1').replace(/^(\.\.?\/)+/, '').toLowerCase(); if (!p) return undefined;
  return made.find((o) => { const f = o.file.toLowerCase(); return p === f || p.endsWith(`/${f}`) || f.endsWith(`/${p}`); });
}
export type Told = Item & { cards: Output[] };
/** The feed with its cards. What no message links or names gets a card after the last thing that happened before it was saved. */
export function withCards(feed: Item[], made: Output[]): Told[] {
  const out: Told[] = feed.map((x) => ({ ...x, cards: x.kind === 'said' ? [...new Set([...links(x.text), ...codes(x.text)].flatMap((p) => outputAt(p, made) ?? []))] : [] })), told = new Set(out.flatMap((x) => x.cards));
  for (const o of [...made].sort((a, b) => a.at - b.at)) { if (told.has(o) || !out.length || o.at < out[0]!.at) continue; let i = out.length - 1; while (i > 0 && out[i]!.at > o.at) i--; out[i]!.cards.push(o); }
  return out;
}
