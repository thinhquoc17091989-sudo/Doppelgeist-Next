/**
 * An approved view as a self-contained SVG (.kiro/specs/architecture-export).
 *
 * The page draws the view as the review does and reads it into an `XNode` tree, with each element's
 * computed look already written as presentation attributes (src/ui/export-dom.ts). This turns that
 * tree into the file: block, context and edge ids as data attributes, a legend for lettered
 * connectors, a background, and text that is the same byte for byte for the same drawing. Pure, so
 * it is tested without a browser.
 */

/** One element of the drawing as the page read it. `x-` attributes are the page's notes to this module. */
export interface XNode {
  tag: string;
  attrs: Record<string, string>;
  children: XNode[];
  /** The text of a `<text>` or `<tspan>` with no element children. */
  text?: string;
}

export interface ExportLink { from: string; to: string; label?: string }

export interface ExportInput {
  /** The view's id: its path under architecture/, no extension. */
  view: string;
  title: string;
  /** The drawing, its root's children being what the review drew. */
  root: XNode;
  /** The drawing's bounds, before the margin and the legend. */
  bounds: { x: number; y: number; w: number; h: number };
  theme: 'light' | 'dark';
  /** The page's colours for the frame of the file: background, text, faint text. */
  colors: { background: string; ink: string; faint: string };
  /** Block ids drawn as context pills: blocks of the level above. */
  contexts: ReadonlySet<string>;
  /** A block's name, for the legend. */
  names: ReadonlyMap<string, string>;
  /** A block that opens into a view of its own: that view's id. */
  details: ReadonlyMap<string, string>;
  links: readonly ExportLink[];
}

export const LABELS = 'text';
export const MARGIN = 24;
const LEGEND_ROW = 18;
const LEGEND_FONT = 12;
const SANS = '"Segoe UI", Helvetica, Arial, sans-serif';
const MONO = 'Consolas, Menlo, "Courier New", monospace';

/** Attributes, in the order they are written; anything else follows, alphabetically. */
const ORDER = ['id', 'data-block', 'data-context', 'data-detail', 'data-edge', 'data-connector', 'class', 'x', 'y', 'x1', 'y1', 'x2', 'y2',
  'cx', 'cy', 'r', 'rx', 'ry', 'width', 'height', 'd', 'points', 'transform', 'viewBox', 'refX', 'refY', 'markerWidth', 'markerHeight',
  'markerUnits', 'orient', 'fill', 'fill-opacity', 'stroke', 'stroke-opacity', 'stroke-width', 'stroke-dasharray', 'stroke-linecap',
  'stroke-linejoin', 'paint-order', 'opacity', 'font-family', 'font-size', 'font-weight', 'font-style', 'letter-spacing', 'text-anchor',
  'dominant-baseline', 'marker-start', 'marker-mid', 'marker-end'];
const rank = new Map(ORDER.map((k, i) => [k, i] as const));
const byOrder = (a: string, b: string) => (rank.get(a) ?? 999) - (rank.get(b) ?? 999) || (a < b ? -1 : a > b ? 1 : 0);

/** Attributes whose numbers are rounded to one decimal. */
const NUMERIC = new Set(['x', 'y', 'x1', 'y1', 'x2', 'y2', 'cx', 'cy', 'r', 'rx', 'ry', 'width', 'height', 'd', 'points', 'transform',
  'viewBox', 'refX', 'refY', 'markerWidth', 'markerHeight', 'stroke-width', 'stroke-dasharray', 'font-size', 'letter-spacing', 'dx', 'dy']);

/** Numbers to one decimal, written the shortest way: `12.0` → `12`, `-0.04` → `0`. */
export function roundNumbers(value: string): string {
  return value.replace(/-?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?/gi, (n) => {
    const v = Math.round(Number(n) * 10) / 10;
    return Object.is(v, -0) || v === 0 ? '0' : String(v);
  });
}

// `>` is legal in an attribute and left as it is, so `data-edge="a->b"` reads as written to a tool that searches the text.
const escAttr = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
const escText = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** `a>b c>d` as the page writes a line's links → `a->b c->d`, its pairs in a fixed order. */
const edgesOf = (ends: string) => [...new Set(ends.split(/\s+/).filter((p) => /^[^>\s]+>[^>\s]+$/.test(p)))].sort().map((p) => p.replace('>', '->')).join(' ');

/** Elements the review draws for the pointer, never for the reader. */
const INTERACTIVE = /(^|\s)(linkdot|endgrip|linehit|stubhit|framehandle|driftMark|ghostLinkLine|codeBadge|codeDelta)(\s|$)/;

/**
 * The view as the file's tree: ids where another tool looks for them, nothing the reader cannot see,
 * and the page's notes removed.
 */
export function identify(n: XNode, input: ExportInput): XNode | null {
  const cls = n.attrs['x-class'] ?? '';
  if (n.tag === 'title' || INTERACTIVE.test(cls)) return null;
  const attrs: Record<string, string> = {};
  for (const [k, v] of Object.entries(n.attrs)) if (!k.startsWith('x-')) attrs[k] = v;
  const id = n.attrs['x-id'];
  if (id && /(^|\s)node(\s|$)/.test(cls)) {
    if (input.contexts.has(id) || /(^|\s)port(\s|$)/.test(cls)) attrs['data-context'] = id;
    else {
      attrs['data-block'] = id;
      const detail = input.details.get(id);
      if (detail) attrs['data-detail'] = detail;
    }
  }
  const ends = n.attrs['x-ends'];
  if (ends && /(^|\s)(link|bus|linklabel|stubtag)(\s|$)/.test(cls)) {
    const e = edgesOf(ends.includes('>') ? ends : ends.split(/\s+/).join('>'));
    if (e) attrs['data-edge'] = e;
  }
  if (n.attrs['x-letter'] && /(^|\s)stubtag(\s|$)/.test(cls)) attrs['data-connector'] = n.attrs['x-letter']!;
  const children = n.children.map((c) => identify(c, input)).filter((c): c is XNode => !!c);
  // A group left empty by what was taken out is dropped with it.
  if ((n.tag === 'g' || n.tag === 'defs') && !children.length && !attrs['data-block'] && !attrs['data-context']) return null;
  return { tag: n.tag, attrs, children, ...(n.text !== undefined ? { text: n.text } : {}) };
}

/** Lettered connector pairs as the drawing shows them: letter → the link it stands for. */
export function connectorsOf(root: XNode): Array<{ letter: string; from: string; to: string }> {
  const out = new Map<string, { letter: string; from: string; to: string }>();
  const walk = (n: XNode) => {
    const letter = n.attrs['x-letter'], ends = n.attrs['x-ends'];
    if (letter && ends && /(^|\s)stubtag(\s|$)/.test(n.attrs['x-class'] ?? '') && !out.has(letter)) {
      const pair = ends.split(/\s+/).find((p) => /^[^>\s]+>[^>\s]+$/.test(p));
      if (pair) { const [from, to] = pair.split('>') as [string, string]; out.set(letter, { letter, from, to }); }
    }
    n.children.forEach(walk);
  };
  walk(root);
  return [...out.values()].sort((a, b) => a.letter.length - b.letter.length || (a.letter < b.letter ? -1 : 1));
}

function write(n: XNode, out: string[]): void {
  const attrs = Object.keys(n.attrs).sort(byOrder).map((k) => {
    const v = NUMERIC.has(k) ? roundNumbers(n.attrs[k]!) : n.attrs[k]!;
    return ` ${k}="${escAttr(v)}"`;
  }).join('');
  if (!n.children.length && n.text === undefined) { out.push(`<${n.tag}${attrs}/>`); return; }
  out.push(`<${n.tag}${attrs}>`);
  if (n.text !== undefined) out.push(escText(n.text));
  for (const c of n.children) write(c, out);
  out.push(`</${n.tag}>`);
}

/** The file. Same input, same text: no time, no generated id, numbers rounded, attributes in one order. */
export function exportSvg(input: ExportInput): string {
  const body = identify(input.root, input);
  const legend = connectorsOf(input.root).map((c) => {
    const link = input.links.find((l) => l.from === c.from && l.to === c.to);
    const name = (id: string) => input.names.get(id) ?? id;
    return { ...c, line: `${c.letter}   ${name(c.from)} → ${name(c.to)}${link?.label ? ` · ${link.label.replace(/\s+/g, ' ')}` : ''}` };
  });
  const b = input.bounds;
  const legendTop = b.y + b.h + 16;
  const legendW = legend.length ? Math.max(...legend.map((r) => r.line.length * 6.6)) + 8 : 0;
  const x = b.x - MARGIN, y = b.y - MARGIN;
  const w = Math.max(b.w, legendW) + 2 * MARGIN;
  const h = b.h + 2 * MARGIN + (legend.length ? 16 + 22 + legend.length * LEGEND_ROW : 0);
  const vb = roundNumbers(`${x} ${y} ${w} ${h}`);
  const [, , vw, vh] = vb.split(' ');
  const out: string[] = [];
  out.push(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb}" width="${vw}" height="${vh}" data-doppelgeist-view="${escAttr(input.view)}" data-labels="${LABELS}" data-theme="${input.theme}" data-schema="1" font-family="${escAttr(SANS)}">`);
  out.push(`<title>${escText(input.title)}</title>`);
  write({ tag: 'rect', attrs: { x: String(x), y: String(y), width: String(w), height: String(h), fill: input.colors.background }, children: [] }, out);
  for (const c of body?.children ?? []) write(c, out);
  if (legend.length) {
    const g: XNode = { tag: 'g', attrs: { 'data-legend': 'connectors', 'font-family': SANS, 'font-size': String(LEGEND_FONT), fill: input.colors.ink }, children: [
      { tag: 'text', attrs: { x: String(b.x), y: String(legendTop + 12), fill: input.colors.faint, 'font-weight': '600' }, children: [], text: 'Lettered connectors: each letter appears at both ends of one link' },
      ...legend.map((r, i): XNode => ({ tag: 'text', attrs: { x: String(b.x), y: String(legendTop + 34 + i * LEGEND_ROW), 'data-connector': r.letter, 'data-edge': `${r.from}->${r.to}` }, children: [], text: r.line })),
    ] };
    write(g, out);
  }
  out.push('</svg>');
  return `${out.join('')}\n`;
}

/** The font stacks a file may name: nothing that needs a download. */
export function exportFont(family: string): string {
  return /mono|consol|courier|menlo/i.test(family) ? MONO : SANS;
}

/**
 * Why a file is not safe to hand to another tool, or null when it is: a script, an event handler,
 * a foreignObject, or a reference to anything outside the file.
 */
export function unsafeSvg(svg: string): string | null {
  if (/<script\b/i.test(svg)) return 'it has a <script>';
  if (/<foreignObject\b/i.test(svg)) return 'it has a <foreignObject>';
  if (/\son[a-z]+\s*=/i.test(svg)) return 'it has an on… event attribute';
  const href = /\s(?:xlink:)?href\s*=\s*"([^"]*)"/gi;
  for (let m = href.exec(svg); m; m = href.exec(svg)) if (!m[1]!.startsWith('#')) return `it links outside itself (${m[1]})`;
  const url = /url\(\s*['"]?([^'")]*)/gi;
  for (let m = url.exec(svg); m; m = url.exec(svg)) if (!m[1]!.startsWith('#')) return `it refers outside itself (url(${m[1]}))`;
  if (/@import|<link\b|<image\b|<use\b[^>]*href="(?!#)/i.test(svg)) return 'it loads something from outside';
  return null;
}
