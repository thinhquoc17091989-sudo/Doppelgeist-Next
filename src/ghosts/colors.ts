/** The names a project wants coloured (dev/colors.mjs), found in what a session said and shown in their kind's colour. */
export type Kind = { name: string; color: string; names: string[]; match: string[] };
export type Namer = (word: string) => Kind | undefined;
export type Mark = { text: string; kind?: Kind };

const plain = (s: string): string => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/** Which kind a name is: one listed exactly comes before one that only fits a pattern. Case counts, as it does in code. */
export function namer(kinds: Kind[]): Namer {
  const exact = new Map<string, Kind>(); for (const k of kinds) for (const n of k.names) if (!exact.has(n)) exact.set(n, k);
  const rules = kinds.flatMap((k) => k.match.map((m) => [new RegExp(`^${m.split(/([*?])/).map((x) => (x === '*' ? '\\w*' : x === '?' ? '\\w' : plain(x))).join('')}$`), k] as const));
  return (word) => exact.get(word) ?? rules.find(([re]) => re.test(word))?.[1];
}
/** The text cut at the names in it; null when it has none. A name is a whole word of letters, digits and underscores. */
export function marks(text: string, kindOf: Namer): Mark[] | null {
  const out: Mark[] = []; let at = 0;
  for (const m of text.matchAll(/\w{2,200}/g)) { const kind = kindOf(m[0]); if (!kind) continue; if (m.index > at) out.push({ text: text.slice(at, m.index) }); out.push({ text: m[0], kind }); at = m.index + m[0].length; }
  if (!out.length) return null; if (at < text.length) out.push({ text: text.slice(at) }); return out;
}
/** Colours the names in a part of the page. Its text stays the same, so copying and pins are not touched. */
export function paint<T extends Node>(root: T, kindOf: Namer): T {
  const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT), found: [Text, Mark[]][] = [];
  for (let n = walk.nextNode(); n; n = walk.nextNode()) { const cut = marks((n as Text).data, kindOf); if (cut) found.push([n as Text, cut]); }
  for (const [node, cut] of found) node.replaceWith(...cut.map((m) => { if (!m.kind) return m.text; const s = document.createElement('span'); s.className = 'named'; s.style.color = m.kind.color; s.title = m.kind.name; s.textContent = m.text; return s; }));
  return root;
}
