/**
 * Reads a drawing the review made into the plain tree core/export-svg.ts writes as a file: each
 * element's shape, its look as computed by the page's stylesheet (written as presentation
 * attributes, since the file has no stylesheet), and notes for the export (`x-` attributes) on which
 * block, line or connector each element is. Needs the drawing in the document, styled.
 */
import { exportFont, type XNode } from '../core/export-svg.ts';

/** Shape attributes copied as they are. */
const SHAPE = ['x', 'y', 'x1', 'y1', 'x2', 'y2', 'cx', 'cy', 'r', 'rx', 'ry', 'width', 'height', 'd', 'points', 'transform',
  'viewBox', 'refX', 'refY', 'markerWidth', 'markerHeight', 'markerUnits', 'orient', 'dx', 'dy', 'marker-start', 'marker-mid', 'marker-end'];
const TEXT = new Set(['text', 'tspan']);

/** `rgb(1, 2, 3)` or `rgba(1, 2, 3, .5)` → `#010203` and its alpha; anything else as it is. */
export function hexColor(c: string): { hex: string; alpha: number } {
  const m = /^rgba?\(\s*(\d+)[,\s]+(\d+)[,\s]+(\d+)(?:\s*[,/]\s*([\d.]+%?))?\s*\)$/.exec(c.trim());
  if (!m) return { hex: c.trim(), alpha: 1 };
  const hex = `#${[m[1], m[2], m[3]].map((v) => Number(v).toString(16).padStart(2, '0')).join('')}`;
  const a = m[4] === undefined ? 1 : m[4].endsWith('%') ? Number(m[4].slice(0, -1)) / 100 : Number(m[4]);
  return { hex, alpha: Math.round(a * 1000) / 1000 };
}

const px = (v: string) => String(Math.round(parseFloat(v) * 10) / 10);

/** The look of one element, as attributes: only what differs from what SVG assumes. */
function look(el: Element, cs: CSSStyleDeclaration, parent: Record<string, string> | null): Record<string, string> {
  const out: Record<string, string> = {};
  const tag = el.tagName.toLowerCase();
  const opacity = Number(cs.opacity);
  if (opacity < 1) out['opacity'] = String(Math.round(opacity * 1000) / 1000);
  if (tag === 'g' || tag === 'defs' || tag === 'marker' || tag === 'svg') return out;
  for (const prop of ['fill', 'stroke'] as const) {
    const v = cs.getPropertyValue(prop);
    if (!v || v === 'none') { out[prop] = 'none'; continue; }
    if (v.startsWith('url(')) { out[prop] = v.replace(/^url\(\s*["']?[^#"')]*(#[^"')]+)["']?\s*\)$/, 'url($1)'); continue; }
    const { hex, alpha } = hexColor(v);
    out[prop] = hex;
    const own = Number(cs.getPropertyValue(`${prop}-opacity`) || 1) * alpha;
    if (own < 1) out[`${prop}-opacity`] = String(Math.round(own * 1000) / 1000);
  }
  if (out['stroke'] !== 'none') {
    const w = cs.getPropertyValue('stroke-width');
    if (w && px(w) !== '1') out['stroke-width'] = px(w);
    const dash = cs.getPropertyValue('stroke-dasharray');
    if (dash && dash !== 'none') out['stroke-dasharray'] = dash.split(/[\s,]+/).filter(Boolean).map(px).join(' ');
    const cap = cs.getPropertyValue('stroke-linecap');
    if (cap && cap !== 'butt') out['stroke-linecap'] = cap;
    const join = cs.getPropertyValue('stroke-linejoin');
    if (join && join !== 'miter') out['stroke-linejoin'] = join;
    // A label's halo is a stroke in the background's colour drawn under its letters; without this it
    // is drawn over them, and the label reads as a smudge.
    const order = cs.getPropertyValue('paint-order');
    if (order && order !== 'normal' && order !== 'fill stroke markers') out['paint-order'] = order;
  }
  if (TEXT.has(tag)) {
    const font = {
      'font-family': exportFont(cs.fontFamily),
      'font-size': px(cs.fontSize),
      'font-weight': String(cs.fontWeight),
      ...(cs.fontStyle === 'italic' ? { 'font-style': 'italic' } : {}),
      ...(cs.letterSpacing && cs.letterSpacing !== 'normal' && px(cs.letterSpacing) !== '0' ? { 'letter-spacing': px(cs.letterSpacing) } : {}),
      ...(cs.getPropertyValue('text-anchor') && cs.getPropertyValue('text-anchor') !== 'start' ? { 'text-anchor': cs.getPropertyValue('text-anchor') } : {}),
      ...(cs.getPropertyValue('dominant-baseline') && !['auto', 'normal'].includes(cs.getPropertyValue('dominant-baseline')) ? { 'dominant-baseline': cs.getPropertyValue('dominant-baseline') } : {}),
    } as Record<string, string>;
    // A tspan says only what differs from its text.
    for (const [k, v] of Object.entries(font)) if (!parent || parent[k] !== v) out[k] = v;
    if (parent) for (const k of ['fill', 'stroke']) if (parent[k] === out[k]) delete out[k];
  }
  return out;
}

/** Whether an element is drawn at all, as the page shows it. */
function shown(el: Element, cs: CSSStyleDeclaration, inDefs: boolean): boolean {
  if (inDefs) return true;
  return cs.display !== 'none' && cs.visibility !== 'hidden' && cs.visibility !== 'collapse' && Number(cs.opacity) > 0;
}

/** The links of the line an element belongs to: its own, or those of the line drawn just before it. */
function endsNear(el: Element): string | null {
  const own = el.getAttribute('data-ends');
  if (own && own.includes('>')) return own;
  for (let p = el.previousElementSibling; p; p = p.previousElementSibling) {
    const e = p.getAttribute('data-ends');
    if (p.classList.contains('link') && e) return e;
  }
  return own;
}

function read(el: Element, inDefs: boolean, parentLook: Record<string, string> | null): XNode | null {
  const tag = el.tagName.toLowerCase();
  if (tag === 'title' || tag === 'desc' || tag === 'script' || tag === 'foreignobject') return null;
  const cs = getComputedStyle(el);
  const defs = inDefs || tag === 'defs';
  if (!shown(el, cs, defs)) return null;
  const attrs: Record<string, string> = {};
  for (const k of SHAPE) { const v = el.getAttribute(k); if (v !== null && v !== '') attrs[k] = v; }
  // A marker keeps its id: lines point at it. Markers are named for what they are, so the id is the same every time.
  if (tag === 'marker' && el.id) attrs['id'] = el.id;
  const l = look(el, cs, TEXT.has(tag) && parentLook && el.parentElement?.tagName.toLowerCase() === 'text' ? parentLook : null);
  Object.assign(attrs, l);
  const cls = el.getAttribute('class');
  if (cls) attrs['x-class'] = cls;
  const id = el.getAttribute('data-id');
  if (id) attrs['x-id'] = id;
  if (el.classList.contains('link') || el.classList.contains('bus') || el.classList.contains('linklabel') || el.classList.contains('stubtag')) {
    const ends = endsNear(el);
    if (ends) attrs['x-ends'] = ends;
  }
  const letter = el.getAttribute('data-letter');
  if (letter) attrs['x-letter'] = letter;
  const kids = [...el.children];
  if (TEXT.has(tag) && !kids.some((k) => k.tagName.toLowerCase() === 'tspan')) {
    return { tag, attrs, children: [], text: el.textContent ?? '' };
  }
  const children = kids.map((k) => read(k, defs, TEXT.has(tag) ? l : null)).filter((n): n is XNode => !!n);
  return { tag, attrs, children };
}

/** The drawing on `svg` as a tree, and the bounds of what is drawn. */
export function readDrawing(svg: SVGSVGElement): { root: XNode; bounds: { x: number; y: number; w: number; h: number } } {
  const children = [...svg.children].map((k) => read(k, false, null)).filter((n): n is XNode => !!n);
  const box = svg.getBBox();
  return { root: { tag: 'svg', attrs: {}, children }, bounds: { x: box.x, y: box.y, w: box.width, h: box.height } };
}
