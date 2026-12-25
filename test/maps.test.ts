import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { columnsOf, type Column } from '../src/ghosts/map';
import type { ElementKind } from '../src/core/model';
// @ts-expect-error untyped tool script
import { mapOf } from '../dev/projects.mjs';

let root: string; beforeEach(() => { root = mkdtempSync(join(tmpdir(), 'doppel-maps-')); }); afterEach(() => rmSync(root, { recursive: true, force: true }));
const put = (f: string, text: string): void => { mkdirSync(dirname(join(root, f)), { recursive: true }); writeFileSync(join(root, f), text); };
const map = (name: string): string => `# ${name}\n\n\`\`\`mermaid\nflowchart TD\n  A[Search]\n  B[Map]\n  A -->|asks| B\n\`\`\`\n`;

describe('the pictures of all maps', () => {
  it('starts with the diagram that holds the others', () => {
    expect(mapOf(root)).toBeNull(); for (const f of ['a', 'platform', 'shop', 'shop/orders', 'shop/orders.state']) put(`architecture/${f}.md`, map(f));
    expect(mapOf(root)).toMatchObject({ text: map('shop'), count: 5 }); expect(mapOf(root)!.at).toBeGreaterThan(0);
  });
  it('shows a proposal while nothing is approved, and a file without a diagram is none', () => {
    put('proposals.md', '# Nothing yet'); expect(mapOf(root)).toBeNull(); put('proposals.md', `# Notes\n\n${map('one')}\n${map('two')}`); expect(mapOf(root)).toMatchObject({ count: 2 }); expect(mapOf(root)!.text).toContain('# one');
  });
  const cols = (body: string): unknown => columnsOf(`# X\n\n\`\`\`mermaid\nflowchart TD\n${body}\n\`\`\`\n`)?.map((c) => [c.title, c.names, c.more, c.wide]);
  const SHAPE: Partial<Record<ElementKind, [string, string]>> = { ui: ['[/', '/]'], store: ['[(', ')]'], external: ['[[', ']]'] };
  const drawn = (kinds: ElementKind[]): Column[] | null => columnsOf(`# X\n\n\`\`\`mermaid\nflowchart TD\n${kinds.map((k, i) => { const [a, b] = SHAPE[k] ?? ['[', ']']; return `  E${i}${a}${k} ${i}${b}`; }).join('\n')}\n\`\`\`\n`);
  it('sorts the blocks into who uses it, its parts and what is outside', () => {
    expect(drawn(['store', 'external', 'ui', 'component'])!.map((c) => [c.title, c.names, c.wide])).toEqual([['Used by', ['ui 2'], 1], ['Parts', ['store 0', 'component 3'], 1], ['Outside', ['external 1'], 1]]);
  });
  it('gives the parts the room of an empty side, and counts what does not fit', () => {
    expect(cols('  A[Search]\n  B[Map]')).toEqual([['Parts', ['Search', 'Map'], 0, 3]]); const shape = (k: ElementKind[]): unknown => drawn(k)!.map((c) => [c.title, c.names.length, c.more, c.wide]), n = (k: ElementKind, i: number): ElementKind[] => Array<ElementKind>(i).fill(k);
    expect(shape([...n('ui', 1), ...n('component', 9)])).toEqual([['Used by', 1, 0, 1], ['Parts', 6, 3, 2]]); expect(shape([...n('ui', 4), ...n('component', 5), ...n('external', 5)])).toEqual([['Used by', 4, 0, 1], ['Parts', 3, 2, 1], ['Outside', 3, 2, 1]]);
    expect(shape(['ui', 'external'])).toEqual([['Used by', 1, 0, 1], ['Outside', 1, 0, 2]]);
  });
  it('never fails on a broken file', () => { expect([columnsOf(''), columnsOf('```mermaid\n%%%\n```')]).toEqual([null, null]); });
});
