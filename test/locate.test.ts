/**
 * Where a part or a requirement is in the code (docs/open-code-from-link.md): locate(), and the line
 * data model.json gets from it, read at each view's approved commit.
 */
import { afterEach, describe, expect, it } from 'vitest';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { locate, namesOf } from '../src/core/locate.ts';
import { buildExportModel } from '../src/core/export-model.ts';
import { parse } from '../src/core/mermaid.ts';
// @ts-expect-error plain .mjs module, no types
import { codeSource } from '../dev/code-at.mjs';

// (a) Marked code: a region for the block, and a requirement's tag above the line that does it.
const MARKED = [
  '// @doppel:begin block=dock-network req=R1,R2',
  '/** The docks, and where a bike can go back. */',
  'export function createDockNetwork(docks) {',
  '  return {',
  '    park(bike, dock) {',
  '      // @doppel:req R2 -- a full dock refuses the bike',
  '      if (dock.freeSlots === 0) {',
  '        throw new Error("full");',
  '      }',
  '    },',
  '  };',
  '}',
  '// @doppel:end block=dock-network',
  '',
].join('\n');

// (b) Legacy code, no markers: the block's name is the function's. (c) A requirement only its words find.
const LEGACY = [
  "import { penaltyFee } from './fees.js';",
  '',
  'export function settleFares(trips) {',
  '  let total = 0;',
  '  for (const trip of trips) {',
  '    total += trip.base;',
  '    if (trip.lateReturn) total += chargePenalty(penaltyFee(trip));',
  '  }',
  '  return total;',
  '}',
  '',
].join('\n');

// (d) A block whose name the code never spells: only its file is known.
const DISPLAY = ['const rows = [];', 'function draw(ctx) {', '  rows.forEach((r) => ctx.fillText(r, 0, 0));', '}', ''].join('\n');

// (e) A region that is never closed.
const BROKEN = ['// @doppel:begin block=station-feed', 'export function startStationFeed() {', '  return poll();', '}', ''].join('\n');

const f = (path: string, text: string) => ({ path, text });

describe('locate', () => {
  it('(a) gives a marked block its whole region, and a requirement its tagged line', () => {
    expect(locate({ block: 'dock-network' }, [f('src/dock.js', MARKED)]).places).toEqual([
      { file: 'src/dock.js', from: 1, to: 13, how: 'marker', at: 'export function createDockNetwork(docks) {' },
    ]);
    expect(locate({ block: 'dock-network', req: 'R2' }, [f('src/dock.js', MARKED)]).places).toEqual([
      { file: 'src/dock.js', from: 6, to: 7, how: 'marker', at: 'if (dock.freeSlots === 0) {' },
    ]);
    // R1 is named on the region's begin line, with no tag of its own: the region is its place.
    expect(locate({ block: 'dock-network', req: 'R1' }, [f('src/dock.js', MARKED)]).places[0]).toMatchObject({ from: 1, to: 13, how: 'marker' });
  });

  it('(b) finds legacy code by the block\'s name, where it is defined', () => {
    expect(locate({ block: 'fare-settlement', name: 'settleFares' }, [f('src/fares.js', LEGACY)], ['src/fares.js']).places).toEqual([
      { file: 'src/fares.js', from: 3, to: 3, how: 'symbol', at: 'export function settleFares(trips) {' },
    ]);
    // A name in words is tried as code spells it.
    expect(namesOf('Dock network', 'dock-network')).toEqual(expect.arrayContaining(['DockNetwork', 'dockNetwork', 'dock_network']));
  });

  it('(c) finds a requirement by its words only as a guess, and says so', () => {
    const r = locate({ block: 'fare-settlement', name: 'settleFares', req: 'R7', reqText: 'Late returns are charged a penalty fee' }, [f('src/fares.js', LEGACY)], ['src/fares.js']);
    expect(r.places).toEqual([{ file: 'src/fares.js', from: 7, to: 7, how: 'phrase', at: 'if (trip.lateReturn) total += chargePenalty(penaltyFee(trip));' }]);
  });

  it('leaves out a requirement nothing finds, rather than making up a line', () => {
    expect(locate({ block: 'fare-settlement', req: 'R9', reqText: 'Riders can reserve a bike for ten minutes' }, [f('src/fares.js', LEGACY)]).places).toEqual([]);
  });

  it('(d) gives the files whole when nothing better is known', () => {
    expect(locate({ block: 'station-display', name: 'Station display' }, [f('src/display.js', DISPLAY)]).places).toEqual([
      { file: 'src/display.js', from: 1, to: 4, how: 'file', at: 'const rows = [];' },
    ]);
  });

  it('(e) warns about an unbalanced marker, and still finds the block another way', () => {
    const r = locate({ block: 'station-feed', name: 'startStationFeed' }, [f('src/feed.js', BROKEN)]);
    expect(r.warnings).toEqual([expect.stringMatching(/^src\/feed\.js: line 1: @doppel:begin for "station-feed" is never closed/)]);
    expect(r.places[0]).toMatchObject({ how: 'symbol', from: 2 });
  });

  it('takes a line a behaviour view names before the name', () => {
    const r = locate({ block: 'fare-settlement', name: 'settleFares', anchors: [{ at: 'total += trip.base;' }] }, [f('src/fares.js', LEGACY)]);
    expect(r.places).toEqual([{ file: 'src/fares.js', from: 6, to: 6, how: 'anchor', at: 'total += trip.base;' }]);
  });

  it('never returns a line outside the block\'s own files, and sorts by file then line', () => {
    const r = locate({ block: 'dock-network' }, [f('src/b.js', MARKED), f('src/a.js', MARKED)]);
    expect(r.places.map((p) => p.file)).toEqual(['src/a.js', 'src/b.js']);
    expect(locate({ block: 'fare-settlement', name: 'settleFares' }, []).places).toEqual([]);
    // A stylesheet's property is no definition of a block called Appearance.
    expect(locate({ block: 'appearance', name: 'Appearance' }, [f('src/ui/style.css', 'button { appearance: none; }\n')]).places[0]!.how).toBe('file');
  });
});

describe('line data in model.json', () => {
  const VIEW = '# bikes\n\n```mermaid\nflowchart TD\n  %% code: src/fares.js\n  FareSettlement[settleFares]\n  %% code: src/dock.js\n  DockNetwork[Dock network]\n  FareSettlement -->|asks| DockNetwork\n```\n\n| Element | Responsibility | Requirements | Status | Code |\n|---|---|---|---|---|\n| settleFares | Settles fares. | R7, R9 | approved | src/fares.js |\n| Dock network | Holds docks. | R2 | approved | src/dock.js |\n\n## Requirements\n\n| ID | Requirement |\n|---|---|\n| R2 | A full dock refuses a bike |\n| R7 | Late returns are charged a penalty fee |\n| R9 | Riders can reserve a bike for ten minutes |\n';

  it('reads the code at the approved commit, and gives where and reqWhere', () => {
    const model = parse(VIEW);
    // The working tree has moved on since the approval: two lines were added above settleFares.
    const now: Record<string, string> = { 'src/fares.js': `// new\n// lines\n${LEGACY}`, 'src/dock.js': MARKED };
    const then: Record<string, string> = { 'src/fares.js': LEGACY, 'src/dock.js': MARKED };
    const source = {
      filesAt: () => Object.keys(then),
      read: (commit: string | undefined, paths: readonly string[]) => paths.map((p) => ({ path: p, text: (commit ? then : now)[p]! })),
    };
    const out = buildExportModel({ project: 'bikes', views: [{ id: 'bikes', model, contexts: new Set(), approved: { commit: 'abc1234' } }], files: Object.keys(now), source });
    const fares = out.blocks.find((b) => b.name === 'settleFares')!;
    expect(fares.where).toEqual([{ file: 'src/fares.js', from: 3, to: 3, how: 'symbol', at: 'export function settleFares(trips) {' }]);
    // R7 only by its words; R9 found nowhere, so left out.
    expect(fares.reqWhere).toEqual({ R7: [{ file: 'src/fares.js', from: 7, to: 7, how: 'phrase', at: 'if (trip.lateReturn) total += chargePenalty(penaltyFee(trip));' }] });
    const dock = out.blocks.find((b) => b.name === 'Dock network')!;
    expect(dock.where![0]).toMatchObject({ how: 'marker', from: 1, to: 13 });
    expect(dock.reqWhere).toEqual({ R2: [expect.objectContaining({ how: 'marker', from: 6, to: 7 })] });
    // Same input, same model.
    expect(JSON.stringify(buildExportModel({ project: 'bikes', views: [{ id: 'bikes', model, contexts: new Set(), approved: { commit: 'abc1234' } }], files: Object.keys(now), source }))).toBe(JSON.stringify(out));
  });

  it('has no line data without a source, and never fails for a lookup that finds nothing', () => {
    const out = buildExportModel({ project: 'bikes', views: [{ id: 'bikes', model: parse(VIEW), contexts: new Set() }], files: [] });
    expect(out.blocks.every((b) => !('where' in b) && !('reqWhere' in b))).toBe(true);
    const failing = { filesAt: () => { throw new Error('no git'); }, read: () => { throw new Error('no git'); } };
    expect(() => buildExportModel({ project: 'bikes', views: [{ id: 'bikes', model: parse(VIEW), contexts: new Set() }], files: ['src/fares.js'], source: failing })).not.toThrow();
  });

  it('passes on marker warnings without failing', () => {
    const warnings: string[] = [];
    const v = VIEW.replace('src/dock.js', 'src/feed.js').replace('| src/dock.js |', '| src/feed.js |');
    buildExportModel({
      project: 'bikes', views: [{ id: 'bikes', model: parse(v), contexts: new Set() }], files: ['src/feed.js'],
      source: { filesAt: () => ['src/feed.js'], read: () => [{ path: 'src/feed.js', text: BROKEN.replace('station-feed', 'dock-network') }] }, warn: (m) => warnings.push(m),
    });
    expect(warnings).toEqual([expect.stringMatching(/^bikes dock-network: src\/feed\.js: line 1: .* never closed/)]);
  });
});

describe('the code at a commit (dev/code-at.mjs)', () => {
  let root = '';
  afterEach(() => { if (root) rmSync(root, { recursive: true, force: true }); });
  const git = (...args: string[]) => spawnSync('git', ['-c', 'user.name=Test', '-c', 'user.email=test@example.com', ...args], { cwd: root, encoding: 'utf8' });

  it('reads files as they were at the commit, and the working tree without one', () => {
    root = mkdtempSync(join(tmpdir(), 'doppel-codeat-'));
    mkdirSync(join(root, 'src'));
    writeFileSync(join(root, 'src', 'fares.js'), LEGACY);
    git('init', '-q');
    git('add', '.');
    git('commit', '-q', '-m', 'first');
    const commit = git('rev-parse', 'HEAD').stdout.trim();
    writeFileSync(join(root, 'src', 'fares.js'), `// changed\n${LEGACY}`);
    writeFileSync(join(root, 'src', 'new.js'), 'export const x = 1;\n');
    const s = codeSource(root);
    expect(s.filesAt(commit)).toEqual(['src/fares.js']);
    expect(s.read(commit, ['src/fares.js', 'src/new.js'])).toEqual([{ path: 'src/fares.js', text: LEGACY }]);
    expect(s.read(undefined, ['src/fares.js'])[0].text.startsWith('// changed')).toBe(true);
    // A commit git does not have is the working tree.
    expect(s.read('0123456789abcdef0123456789abcdef01234567', ['src/fares.js'])[0].text.startsWith('// changed')).toBe(true);
  });
});
