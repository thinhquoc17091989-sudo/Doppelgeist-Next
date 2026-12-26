/**
 * Opening a part's code from a link (docs/open-code-from-link.md, level 2): the pure parts of
 * extension/open-link.js, without the editor. The finder is the real one, loaded from this checkout.
 */
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { createRequire } from 'node:module';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const ol = createRequire(import.meta.url)('../extension/open-link.js');

const REPO = 'https://github.com/acme/bike-share';
const q = (o: Record<string, string>) => new URLSearchParams(o).toString();
const parse = (o: Record<string, string>, path = '/open') => ol.parseLink({ path, query: q(o) });

describe('a link, checked', () => {
  it('reads a valid link', () => {
    expect(parse({ repo: `${REPO}.git/`, commit: '9e423c6', block: 'dock-network', req: 'R15', file: 'src/dock-network.js', line: '83', at: 'if (dock.freeSlots === 0) {' })).toEqual({
      link: { repo: REPO, commit: '9e423c6', block: 'dock-network', req: 'R15', file: 'src/dock-network.js', line: 83, at: 'if (dock.freeSlots === 0) {' },
    });
    expect(parse({ repo: 'https://gitlab.com/acme/rides/bike-share', file: 'src/a.js' }).link.repo).toBe('https://gitlab.com/acme/rides/bike-share');
  });

  it.each([
    [{ repo: 'https://evil.example.com/acme/bike-share', block: 'x' }, /github\.com, gitlab\.com or bitbucket\.org/],
    [{ repo: 'http://github.com/acme/bike-share', block: 'x' }, /https address/],
    [{ repo: 'https://user:pw@github.com/acme/bike-share', block: 'x' }, /https address/],
    [{ repo: 'file:///C:/secrets', block: 'x' }, /https address/],
    [{ repo: REPO, file: '../../.ssh/id_rsa' }, /a path inside the repository/],
    [{ repo: REPO, file: 'src/../../etc/passwd' }, /a path inside the repository/],
    [{ repo: REPO, file: '/etc/passwd' }, /a path inside the repository/],
    [{ repo: REPO, file: 'C:/Windows/win.ini' }, /a path inside the repository/],
    [{ repo: REPO, file: 'src\\dock.js' }, /a path inside the repository/],
    [{ block: 'x' }, /names no repository/],
    [{ repo: REPO }, /neither a part .* nor a file/],
    [{ repo: REPO, req: 'R1', file: 'a.js' }, /requirement but not the part/],
    [{ repo: REPO, block: 'x', req: 'requirement-1' }, /not one like R12/],
    [{ repo: REPO, block: 'x', commit: 'HEAD; rm -rf /' }, /not a commit id/],
    [{ repo: REPO, block: '../x' }, /not a Doppelgeist id/],
    [{ repo: REPO, block: 'x', line: '0' }, /not a line number/],
    [{ repo: REPO, block: 'x', at: 'a'.repeat(201) }, /too long/],
  ] as Array<[Record<string, string>, RegExp]>)('refuses %j', (o, why) => {
    const r = parse(o);
    expect(r.link).toBeUndefined();
    expect(r.error).toMatch(why);
  });

  it('refuses another path', () => expect(ol.parseLink({ path: '/run', query: q({ repo: REPO, block: 'x' }) }).error).toMatch(/not \/open/));

  it('round-trips through buildLink', () => {
    const link = ol.buildLink({ scheme: 'kiro', repo: REPO, commit: 'abc1234', block: 'dock-network', file: 'src/dock.js', line: 7, at: `  ${'x'.repeat(250)}` });
    expect(link.startsWith('kiro://thinhlamquoc.doppel/open?repo=')).toBe(true);
    const u = new URL(link);
    const back = ol.parseLink({ path: u.pathname, query: u.search.slice(1) });
    expect(back.link).toMatchObject({ repo: REPO, block: 'dock-network', line: 7 });
    expect(back.link.at).toHaveLength(200);
  });
});

describe('the local copy', () => {
  it('matches a remote in any spelling', () => {
    for (const u of ['git@github.com:Acme/Bike-Share.git', 'ssh://git@github.com/acme/bike-share.git', 'https://github.com/acme/bike-share/', 'https://me@github.com/acme/bike-share.git']) expect(ol.normaliseRepo(u)).toBe(REPO);
    expect(ol.normaliseRepo('https://example.com/acme/bike-share')).toBeNull();
    expect(ol.remotesFromGitConfig('[core]\n\tbare = false\n[remote "origin"]\n\turl = git@github.com:acme/bike-share.git\n\tfetch = +refs/heads/*\n[branch "main"]\n\turl = nope\n')).toEqual(['git@github.com:acme/bike-share.git']);
  });

  it('takes an open folder first, then one remembered that still exists', () => {
    const exists = (f: string) => f !== 'D:/gone';
    const open = [{ folder: 'C:/work/other', remotes: ['https://github.com/acme/other'] }, { folder: 'C:/work/bikes', remotes: ['git@github.com:acme/bike-share.git'] }];
    expect(ol.chooseClone(REPO, open, {}, exists).choice).toEqual({ folder: 'C:/work/bikes', from: 'open' });
    const r = ol.chooseClone(REPO, [], { [REPO]: ['D:/gone', 'D:/bikes'] }, exists);
    expect(r.choice).toEqual({ folder: 'D:/bikes', from: 'remembered' });
    expect(r.remembered).toEqual({ [REPO]: ['D:/bikes'] });
    expect(ol.chooseClone(REPO, [], {}, exists).choice).toBeNull();
  });

  it('opens a waiting request only in its window, and only while it is fresh', () => {
    const pending = { link: { repo: REPO, block: 'x' }, folder: null, expires: 1000 };
    const here = [{ folder: 'C:/work/bikes', remotes: ['git@github.com:acme/bike-share.git'] }];
    expect(ol.pendingIsHere(pending, here, 500)).toBe(true);
    expect(ol.pendingIsHere(pending, here, 1500)).toBe(false);
    expect(ol.pendingIsHere(pending, [{ folder: 'C:/work/other', remotes: [] }], 500)).toBe(false);
  });

  it('sends a person without a copy to the file on the web', () => {
    expect(ol.browserUrl({ repo: REPO, commit: 'abc1234', file: 'src/dock network.js' })).toBe('https://github.dev/acme/bike-share/blob/abc1234/src/dock%20network.js');
    expect(ol.browserUrl({ repo: 'https://gitlab.com/acme/bikes', file: 'a.js', line: 4 })).toBe('https://gitlab.com/acme/bikes/-/blob/HEAD/a.js#L4');
  });
});

describe('the place in the copy', () => {
  let core: unknown;
  let root = '';
  beforeAll(async () => { core = await ol.loadCore(ROOT); });
  afterEach(() => { if (root) rmSync(root, { recursive: true, force: true }); root = ''; });

  const MARKED = ['// @doppel:begin block=dock-network req=R15', 'export function createDockNetwork(docks) {', '  // @doppel:req R15 -- a full dock refuses the bike', '  if (dock.freeSlots === 0) return false;', '}', '// @doppel:end block=dock-network', ''].join('\n');
  const LEGACY = ['export function createDockNetwork(docks) {', '  const map = new Map(docks);', '  return map;', '}', ''].join('\n');
  const VIEW = '# bikes\n\n```mermaid\nflowchart TD\n  %% code: src/dock-network.js\n  DockNetwork[Dock network]\n```\n\n| Element | Responsibility | Requirements | Status | Code |\n|---|---|---|---|---|\n| Dock network | Holds docks. | R15 | approved | src/dock-network.js |\n\n## Requirements\n\n| ID | Requirement |\n|---|---|\n| R15 | A full dock refuses the bike |\n';
  const copy = (code: string, { arch = true } = {}) => {
    root = mkdtempSync(join(tmpdir(), 'doppel-openlink-'));
    mkdirSync(join(root, 'src'));
    writeFileSync(join(root, 'src', 'dock-network.js'), code);
    if (arch) {
      mkdirSync(join(root, 'architecture'));
      mkdirSync(join(root, '.doppel'));
      writeFileSync(join(root, 'architecture', 'bikes.md'), VIEW);
    }
    return ol.copyIO(root, core);
  };

  it('finds marked code by its markers, a requirement by its tag', async () => {
    const io = copy(MARKED);
    expect(await ol.findInCopy({ repo: REPO, block: 'dock-network' }, core, io)).toEqual({ file: 'src/dock-network.js', from: 1, to: 6, how: 'marker' });
    expect(await ol.findInCopy({ repo: REPO, block: 'dock-network', req: 'R15' }, core, io)).toEqual({ file: 'src/dock-network.js', from: 3, to: 4, how: 'marker' });
  });

  it('finds unmarked code by name, and says a requirement it does not know is not the part\'s', async () => {
    const io = copy(LEGACY);
    // The view names the block "Dock network"; the code spells it createDockNetwork: found by the file, as nothing defines DockNetwork.
    const r = await ol.findInCopy({ repo: REPO, block: 'dock-network' }, core, io);
    expect(r).toMatchObject({ file: 'src/dock-network.js', how: 'file' });
    expect(ol.HOW_SAYS[r.how]).toMatch(/not marked/);
    const unknown = await ol.findInCopy({ repo: REPO, block: 'dock-network', req: 'R99' }, core, io);
    expect(unknown.note).toMatch(/R99 is not a requirement of Dock network/);
  });

  it('without Doppelgeist in the copy, finds the link\'s line by its text, then by its number', async () => {
    const io = copy(`// two lines\n// added\n${LEGACY}`, { arch: false });
    expect(await ol.findInCopy({ repo: REPO, file: 'src/dock-network.js', line: 2, at: 'const map = new Map(docks);' }, core, io)).toEqual({ file: 'src/dock-network.js', from: 4, to: 4, how: 'anchor' });
    expect(await ol.findInCopy({ repo: REPO, file: 'src/dock-network.js', line: 3 }, core, io)).toEqual({ file: 'src/dock-network.js', from: 3, to: 3, how: 'line' });
  });

  it('opens the approved version when the place is gone from the current files', async () => {
    const io = { ...copy('export const nothing = 0;\n', { arch: false }), showAt: async () => LEGACY };
    expect(await ol.findInCopy({ repo: REPO, commit: 'abc1234', file: 'src/dock-network.js', at: 'const map = new Map(docks);' }, core, io)).toMatchObject({ from: 2, how: 'anchor', atCommit: true });
  });

  it('says so when the file is in neither', async () => {
    const io = copy(LEGACY, { arch: false });
    expect((await ol.findInCopy({ repo: REPO, file: 'src/missing.js', line: 1 }, core, io)).error).toMatch(/not in this copy/);
  });

  it('names the part and the requirement of a marked line, for Copy link', () => {
    const views = [{ name: 'bikes.md', text: VIEW }];
    expect(ol.ownerOfFile('src/dock-network.js', views, core)).toMatchObject({ id: 'dock-network', name: 'Dock network' });
    expect(ol.reqAt(MARKED, 4, 'dock-network', core)).toBe('R15');
    expect(ol.reqAt(MARKED, 2, 'dock-network', core)).toBeUndefined();
  });
});
