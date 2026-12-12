import { describe, expect, it } from 'vitest';
import { connectorsOf, exportSvg, identify, roundNumbers, unsafeSvg, type ExportInput, type XNode } from '../src/core/export-svg.ts';

const n = (tag: string, attrs: Record<string, string> = {}, children: XNode[] = [], text?: string): XNode => ({ tag, attrs, children, ...(text !== undefined ? { text } : {}) });

/** A drawing as the page reads it: blocks, a context pill, a two-way line with its label, a lettered pair, and the review's pointer helpers. */
function drawing(): XNode {
  return n('svg', {}, [
    n('defs', {}, [n('marker', { id: 'arrow-approved', viewBox: '0 0 10 10', refX: '9', refY: '5', orient: 'auto-start-reverse' }, [n('path', { d: 'M0,0 L10,5 L0,10 z', fill: '#4a4f5c', stroke: 'none' })])]),
    n('g', {}, [
      n('g', { 'x-class': 'node approved component', 'x-id': 'alpha', transform: 'translate(12.345,40.06)' }, [
        n('rect', { 'x-class': 'body', width: '170', height: '92', fill: '#ffffff', stroke: '#2f7d4f' }),
        n('title', {}, [], 'Alpha — tooltip'),
        n('text', { 'x-class': 'label', x: '85', y: '36', fill: '#1b1c20', 'font-size': '15' }, [], 'Alpha <A&B>'),
        n('circle', { 'x-class': 'linkdot', r: '4.5', fill: '#fff', stroke: '#f60' }),
      ]),
      n('g', { 'x-class': 'node approved component', 'x-id': 'bravo', transform: 'translate(300,40)' }, [n('rect', { 'x-class': 'body', width: '170', height: '92', fill: '#ffffff', stroke: '#2f7d4f' })]),
      n('g', { 'x-class': 'node approved component', 'x-id': 'charlie', transform: 'translate(300,240)' }, [n('rect', { 'x-class': 'body', width: '170', height: '92', fill: '#ffffff', stroke: '#2f7d4f' })]),
      n('g', { 'x-class': 'node approved ui port', 'x-id': 'up', transform: 'translate(0,300)' }, [n('rect', { 'x-class': 'body', width: '120', height: '30', fill: '#ffffff', stroke: '#c58b2a' })]),
    ]),
    n('g', {}, [
      n('path', { 'x-class': 'link approved both', 'x-ends': 'alpha>bravo bravo>alpha', d: 'M182.3333,86 L300,86', fill: 'none', stroke: '#2f7d4f', 'marker-end': 'url(#arrow-approved)' }),
      n('path', { 'x-class': 'linehit', 'x-ends': 'alpha>bravo', d: 'M182,86 L300,86', fill: 'none', stroke: '#000', opacity: '0' }),
      n('text', { 'x-class': 'linklabel', 'x-ends': 'alpha>bravo bravo>alpha', x: '240', y: '80', fill: '#4a4f5c' }, [], '→ asks ← answers'),
      n('path', { 'x-class': 'link approved stub out', 'x-ends': 'alpha>charlie', d: 'M100,132 L100,150', fill: 'none', stroke: '#2f7d4f' }),
      n('path', { 'x-class': 'stubhit', d: 'M100,132 L100,150' }),
      n('circle', { 'x-class': 'stubtag out', 'x-letter': 'A', 'x-ends': 'alpha>charlie', cx: '100', cy: '160', r: '10', fill: '#fff', stroke: '#5a3fd0' }),
      n('text', { 'x-class': 'linklabel stub', 'x-ends': 'alpha>charlie', x: '100', y: '164' }, [], 'A'),
    ]),
  ]);
}

const input = (over: Partial<ExportInput> = {}): ExportInput => ({
  view: 'shop/checkout', title: 'Checkout', root: drawing(), bounds: { x: 0, y: 40, w: 470, h: 292 }, theme: 'light',
  colors: { background: '#f5f3ec', ink: '#1b1c20', faint: '#8a8f98' },
  contexts: new Set(['up']), names: new Map([['alpha', 'Alpha'], ['bravo', 'Bravo'], ['charlie', 'Charlie'], ['up', 'Upstream']]),
  details: new Map([['bravo', 'shop/checkout/bravo']]),
  links: [{ from: 'alpha', to: 'bravo', label: 'asks' }, { from: 'bravo', to: 'alpha', label: 'answers' }, { from: 'alpha', to: 'charlie', label: 'charges\ncard' }],
  ...over,
});

describe('the exported SVG', () => {
  const svg = exportSvg(input());

  it('names every block, context pill and edge the way other tools look them up', () => {
    expect(svg).toContain('<g data-block="alpha" transform="translate(12.3,40.1)">');
    expect(svg).toContain('data-block="bravo" data-detail="shop/checkout/bravo"');
    expect(svg).toContain('data-context="up"');
    expect(svg).not.toContain('data-block="up"');
    // Both directions of a two-way line, with > left as written.
    expect(svg).toContain('data-edge="alpha->bravo bravo->alpha"');
    expect(svg).toContain('→ asks ← answers');
  });

  it('leaves out what is drawn only for the pointer, and the review\'s own notes', () => {
    for (const gone of ['linkdot', 'linehit', 'stubhit', 'tooltip', 'x-class', 'x-id', 'x-ends', 'class="']) expect(svg).not.toContain(gone);
  });

  it('names each lettered connector pair in a legend inside the drawing', () => {
    expect(connectorsOf(drawing())).toEqual([{ letter: 'A', from: 'alpha', to: 'charlie' }]);
    expect(svg).toContain('data-legend="connectors"');
    expect(svg).toContain('<text data-edge="alpha->charlie" data-connector="A" x="0" y="382">A   Alpha → Charlie · charges card</text>');
    expect(svg).toContain('<circle data-edge="alpha->charlie" data-connector="A"');
  });

  it('says what it is: the view, text labels, the theme, the schema', () => {
    expect(svg.startsWith('<svg xmlns="http://www.w3.org/2000/svg" viewBox="-24 16 518 396"')).toBe(true);
    expect(svg).toContain('data-doppelgeist-view="shop/checkout" data-labels="text" data-theme="light" data-schema="1"');
    expect(svg).toContain('<title>Checkout</title>');
    expect(exportSvg(input({ theme: 'dark' }))).toContain('data-theme="dark"');
  });

  it('escapes text and attributes', () => {
    expect(svg).toContain('Alpha &lt;A&amp;B&gt;');
    expect(exportSvg(input({ title: 'A "quoted" <view>' }))).toContain('<title>A "quoted" &lt;view&gt;</title>');
  });

  it('is the same text for the same drawing, and safe to hand on', () => {
    expect(exportSvg(input())).toBe(svg);
    expect(unsafeSvg(svg)).toBeNull();
    expect(svg).not.toMatch(/<script|foreignObject|\son[a-z]+=/i);
  });

  it('drops a group left empty by what was taken out', () => {
    const t = identify(n('svg', {}, [n('g', {}, [n('title', {}, [], 'x'), n('circle', { 'x-class': 'endgrip' })])]), input());
    expect(t?.children).toEqual([]);
  });
});

describe('rounding', () => {
  it('writes numbers to one decimal, the shortest way', () => {
    expect(roundNumbers('M182.3333,86.04 L-0.04,1e-7 Q12.0,7.25')).toBe('M182.3,86 L0,0 Q12,7.3');
    expect(roundNumbers('translate(12.345,40.06)')).toBe('translate(12.3,40.1)');
  });
});

describe('the safety check', () => {
  const ok = '<svg xmlns="http://www.w3.org/2000/svg"><path marker-end="url(#arrow)"/><a href="#x"/></svg>';
  it('passes what refers only to itself', () => expect(unsafeSvg(ok)).toBeNull());
  it.each([
    ['<svg><script>alert(1)</script></svg>', /script/],
    ['<svg><foreignObject/></svg>', /foreignObject/],
    ['<svg><rect onload="x()"/></svg>', /event/],
    ['<svg><a href="https://example.com"/></svg>', /links outside/],
    ['<svg><rect fill="url(https://e.com/p.svg#g)"/></svg>', /refers outside/],
    ['<svg><image href="data:image/png;base64,AA"/></svg>', /outside/],
    ['<svg><style>@import "x.css";</style></svg>', /outside/],
  ])('refuses %s', (svg, why) => expect(unsafeSvg(svg)).toMatch(why));
});
