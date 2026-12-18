/**
 * Where an architecture part, or one of its requirements, is in the code (docs/open-code-from-link.md).
 *
 * One finder for the export (`model.json`'s `where` and `reqWhere`) and for the extension's links, so
 * both land on the same lines. Many projects had code before Doppelgeist mapped it: no `@doppel`
 * markers, only the code map's file patterns. So the finder tries the surest way first and says which
 * way found the place (`how`), for whoever shows it to say how sure it is:
 *
 *   marker  the block's @doppel:begin/end region; for a requirement, its @doppel:req lines
 *   anchor  a `%% at:` line one of the block's behaviour views names
 *   symbol  the block's name as the code would spell it, where it is defined
 *   phrase  a requirement's words, on the line that says most of them: a guess, and named as one
 *   file    the block's files, whole: nothing better was found
 *
 * It stops at the first way that finds something. Every place is in the block's own files: a line
 * elsewhere is never returned. The matching is codemap.ts's (findAnchor, findDefinition, findPhrase)
 * and markers.ts's; nothing here decides what a line means.
 */
import { CODE_FILE, COMMENT_LINE, findAnchor, findDefinition, findPhrase, symbolIn } from './codemap.ts';
import { scanMarkers } from './markers.ts';

export type How = 'marker' | 'anchor' | 'symbol' | 'phrase' | 'file';

/** A place in the code: lines `from` to `to` (1-based, inclusive) of `file`. */
export interface Place {
  file: string;
  from: number;
  to: number;
  how: How;
  /** The first line found, trimmed (at most 200 characters): findAnchor finds it again after lines above it move. */
  at: string;
}

/** A `%% at:` line of one of the block's behaviour views, with the requirements its step serves. */
export interface Anchor { at: string; req?: readonly string[] }

export interface LocateTarget {
  block: string;
  /** A requirement of the block: then only places for it, and no `symbol` or `file` fallback. */
  req?: string;
  /** The block's name as the view shows it. */
  name?: string;
  anchors?: readonly Anchor[];
  /** The requirement's words, for `phrase`. */
  reqText?: string;
}

export interface Located {
  places: Place[];
  /** Marker problems in the block's files (an unbalanced region, say), one sentence each. */
  warnings: string[];
}

type SourceFile = { path: string; text: string };

const MAX_AT = 200;
const clip = (s: string) => s.trim().slice(0, MAX_AT);

/** The first line at or after `from` (0-based) that is code: not blank, not a comment, not a marker. */
function codeLine(lines: readonly string[], from: number): number {
  for (let i = from; i < lines.length; i++) {
    const l = lines[i]!;
    if (l.trim() && !COMMENT_LINE.test(l) && !l.includes('@doppel:')) return i;
  }
  return -1;
}

const order = (a: Place, b: Place) => (a.file < b.file ? -1 : a.file > b.file ? 1 : a.from - b.from || a.to - b.to);
const done = (places: Place[], warnings: string[]): Located => ({ places: places.sort(order), warnings });

/**
 * The names the code may give a block called `name` (id `id`): a call or snake_case name the label
 * holds (codemap's symbolIn), the name itself when it is one word of code, then its words joined as
 * code joins them (`Dock network`: DockNetwork, dockNetwork, dock_network). findDefinition decides
 * where each is defined.
 */
export function namesOf(name: string | undefined, id: string): string[] {
  const out: string[] = [];
  const add = (s: string | null | undefined) => { if (s && /^[A-Za-z_]\w*$/.test(s) && !out.includes(s)) out.push(s); };
  for (const label of [name, id]) {
    if (!label) continue;
    add(/^[A-Za-z_]\w*$/.test(label.trim()) ? label.trim() : null);
    add(symbolIn(label));
  }
  const words = (name || id).split(/[^A-Za-z0-9]+/).filter(Boolean);
  if (words.length > 1 && /^[A-Za-z]/.test(words[0]!)) {
    const cap = (w: string) => w[0]!.toUpperCase() + w.slice(1).toLowerCase();
    add(words.map(cap).join(''));
    add(words[0]!.toLowerCase() + words.slice(1).map(cap).join(''));
    add(words.map((w) => w.toLowerCase()).join('_'));
  }
  return out;
}

/**
 * Where `target` is in `files` (the block's own files, with their text), `patterns` being the block's
 * code map. Places are sorted by file, then line. Never throws for code it cannot read.
 */
export function locate(target: LocateTarget, files: readonly SourceFile[], patterns: readonly string[] = []): Located {
  const warnings: string[] = [];
  const own = files.filter((f) => typeof f.text === 'string');
  const lineAt = (f: SourceFile | undefined, line: number) => clip(f?.text.split(/\r?\n/)[line - 1] ?? '');
  const byPath = new Map(own.map((f) => [f.path, f] as const));
  // Names and words are looked for in code only: a stylesheet's `appearance: none` is no definition of Appearance.
  const code = own.filter((f) => CODE_FILE.test(f.path));
  const req = target.req;

  // 1. Markers.
  const marked: Place[] = [];
  for (const f of own) {
    if (!f.text.includes('@doppel:')) continue;
    const scan = scanMarkers(f.text);
    if (f.text.includes(`block=${target.block}`)) for (const p of scan.problems) warnings.push(`${f.path}: ${p}`);
    const lines = f.text.split(/\r?\n/);
    for (const r of scan.regions.filter((x) => x.block === target.block)) {
      if (!req) {
        const first = codeLine(lines, r.start);
        marked.push({ file: f.path, from: r.start, to: r.end, how: 'marker', at: first >= 0 && first < r.end ? clip(lines[first]!) : clip(lines[r.start - 1]!) });
        continue;
      }
      const tags = r.tags.filter((t) => t.req.includes(req));
      for (const t of tags) {
        // The tag is a comment above the code it marks: the place runs to that code's first line.
        const next = codeLine(lines, t.line);
        const to = next >= 0 && next < r.end ? next + 1 : t.line;
        marked.push({ file: f.path, from: t.line, to, how: 'marker', at: clip(lines[to - 1]!) });
      }
      // A region that names the requirement on its begin line, with no tag inside: the region is its place.
      if (!tags.length && r.req.includes(req)) {
        const first = codeLine(lines, r.start);
        marked.push({ file: f.path, from: r.start, to: r.end, how: 'marker', at: first >= 0 && first < r.end ? clip(lines[first]!) : clip(lines[r.start - 1]!) });
      }
    }
  }
  if (marked.length) return done(marked, warnings);

  // 2. A line a behaviour view names.
  for (const a of target.anchors ?? []) {
    if (req && !(a.req ?? []).includes(req)) continue;
    const hit = findAnchor(a.at, own, patterns);
    if (hit && byPath.has(hit.path)) return done([{ file: hit.path, from: hit.line, to: hit.line, how: 'anchor', at: lineAt(byPath.get(hit.path), hit.line) }], warnings);
  }

  if (req) {
    // 4. A requirement's words: a guess. Nothing found, nothing returned: no made-up lines.
    if (!target.reqText?.trim()) return done([], warnings);
    const hit = findPhrase(target.reqText, code, patterns);
    return done(hit && byPath.has(hit.path) ? [{ file: hit.path, from: hit.line, to: hit.line, how: 'phrase', at: lineAt(byPath.get(hit.path), hit.line) }] : [], warnings);
  }

  // 3. The block's name, where the code defines it.
  for (const name of namesOf(target.name, target.block)) {
    const hit = findDefinition(name, code, patterns);
    if (hit && byPath.has(hit.path)) return done([{ file: hit.path, from: hit.line, to: hit.line, how: 'symbol', at: lineAt(byPath.get(hit.path), hit.line) }], warnings);
  }

  // 5. The files, whole.
  return done(own.map((f) => {
    const lines = f.text.split(/\r?\n/);
    const first = codeLine(lines, 0);
    return { file: f.path, from: 1, to: Math.max(1, lines.length - (lines[lines.length - 1] === '' ? 1 : 0)), how: 'file' as const, at: first >= 0 ? clip(lines[first]!) : '' };
  }), warnings);
}
