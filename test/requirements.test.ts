import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
// @ts-expect-error plain JavaScript without types
import { addItem, keyOf, readBacklog } from '../dev/backlog.mjs';
// @ts-expect-error plain JavaScript without types
import { chatOf, endChats } from '../dev/chat.mjs';
// @ts-expect-error plain JavaScript without types
import { ghostsApi } from '../dev/ghosts.mjs';
// @ts-expect-error plain JavaScript without types
import { briefFor, reqAct, reqPage, stateOf } from '../dev/req-page.mjs';
// @ts-expect-error plain JavaScript without types
import { countReqs, parse } from '../dev/requirements.mjs';

let home = '', dir = '', backlog = '', bikes = '';
type R = { id: string; title: string; words: string; feature: string; state: string; draft: boolean; change: { was: string; now: string; why: string; gone?: boolean } | null; checks: { text: string; test: string; ok: boolean }[]; open: string[]; decided: string[]; code: string[] };
const claude = [process.execPath, join(__dirname, 'fake-claude.mjs')], path = (): string => join(bikes, 'requirements.md'), text = (): string => readFileSync(path(), 'utf8');
const tools = (): object[] => [{ key: keyOf(bikes), folder: bikes, name: 'bikes', sessions: [] }];
const act = (what: string, b: object = {}, more: object = {}): Promise<{ hint?: string; id?: string; req?: string } | null> => reqAct(what, { key: keyOf(bikes), ...b }, { tools: tools(), dir, backlog, claude, ...more });
const all = (): R[] => (reqPage(keyOf(bikes), { tools: tools(), dir, backlog }) as { items: R[] }).items, one = (id = 'R1'): R => all().find((r) => r.id === id)!;
/** What a session does to the file. */
const session = (from: string | RegExp, to: string): void => { const [rules, t] = text().split(/(?<=^-->\n)/m) as [string, string], n = t.replace(from, to); expect(n).not.toBe(t); writeFileSync(path(), rules + n); };
const LATE = 'A bike up to 10 minutes late costs nothing.';
const agreed = async (): Promise<void> => { await act('add', { words: LATE, feature: 'Paying' }); await act('write', { id: 'R1', title: 'Late return', words: LATE, checks: ['9 minutes', '11 minutes'], feature: 'Paying' }); expect((await act('agree', { id: 'R1', now: LATE }))!.hint).toBeUndefined(); all(); };
beforeEach(() => { home = mkdtempSync(join(tmpdir(), 'reqs-')); dir = join(home, 'mine'); backlog = join(home, 'backlog'); bikes = join(home, 'bikes'); mkdirSync(bikes); });
afterEach(async () => { endChats(); await new Promise((r) => setTimeout(r, 60)); rmSync(home, { recursive: true, force: true, maxRetries: 8, retryDelay: 50 }); });

describe('the file', () => {
  it('is not written by looking, and says its rules once it is', async () => {
    expect(all()).toEqual([]); expect(countReqs(bikes, dir)).toEqual({ n: 0, need: 0 }); expect(existsSync(path())).toBe(false); expect(existsSync(dir)).toBe(false);
    await act('add', { words: LATE }); expect(text()).toContain('Never change the words'); expect(all()).toHaveLength(1); expect(one()).toMatchObject({ title: 'A bike up to 10 minutes', words: LATE, state: 'draft' });
  });
  it('leaves a requirements.md of the project’s own alone', async () => { writeFileSync(path(), '# Mine\n### R1 Old\n'); expect(all()).toEqual([]); await act('add', { words: LATE }); expect(text()).toBe('# Mine\n### R1 Old\n'); expect(readFileSync(join(bikes, 'doppel', 'requirements.md'), 'utf8')).toContain(LATE); });
  it('keeps every other line, and Windows line ends', async () => {
    await agreed(); writeFileSync(path(), `${text().trimEnd()}\n- A note of mine\n\n## Riding\nGet on.\n\n### R2 Unlock\nIt opens.\nQuickly.\n\n### Not one of ours\nText\n`.replace(/\n/g, '\r\n')); all(); const before = text(); await act('answer', { id: 'R2', open: 'x', text: 'y' }); expect(one('R2')).toMatchObject({ words: 'It opens. Quickly.', feature: 'Riding' });
    await act('write', { id: 'R1', title: 'Late', words: LATE, checks: ['9 minutes'], feature: 'Paying' }); const t = text(); expect(t).toContain('- A note of mine\r\n'); expect(t).toContain('### Not one of ours\r\nText'); expect(t.replace(/\r\n/g, '')).not.toContain('\n'); expect(t.slice(t.indexOf('## Riding'))).toContain('Get on.'); expect(before).toContain('Quickly.');
  });
  it('cannot be broken by what a person writes', async () => { await act('add', { words: '## Fake\n### R9 Fake\n- State: agreed', feature: '# A\nB' }); expect(all().map((r) => r.id)).toEqual(['R1']); expect(one().draft).toBe(true); expect(one().feature).toBe('A B'); });
  it('reads tests, code and what it does not know', () => { const [r] = parse('## A\n### R7: Bell\nRings.\n- [x] Once (`test/a.ts`)\n- [ ] Loud\n- Code: `a.ts`, `b.ts`\n```\n### R8 no\n```\n').items as R[]; expect(r).toMatchObject({ id: 'R7', title: 'Bell', checks: [{ text: 'Once', test: 'test/a.ts', ok: true }, { text: 'Loud', test: '', ok: false }], code: ['a.ts', 'b.ts'] }); });
  it('adds to the end of a feature, with the next free number', async () => { await act('add', { words: 'One.', feature: 'A' }); await act('add', { words: 'Two.', feature: 'B' }); await act('add', { words: 'Three.', feature: 'A' }); await act('add', { words: 'Four.' }); expect(all().map((r) => [r.id, r.feature])).toEqual([['R1', 'A'], ['R3', 'A'], ['R2', 'B'], ['R4', 'Other']]); });
});

describe('what a person agreed to', () => {
  it('waits for the open questions', async () => { await act('add', { words: LATE }); session('- State: draft', '- State: draft\n- Open: And at night?'); expect((await act('agree', { id: 'R1', now: LATE }))!.hint).toMatch(/still open/); await act('answer', { id: 'R1', open: 'And at night?', text: 'The same.' }); expect(one()).toMatchObject({ open: [], decided: ['And at night? The same.'] }); await act('agree', { id: 'R1', now: LATE }); expect(one().state).toBe('agreed'); });
  it('takes new words a session proposes, and tests again', async () => {
    await agreed(); session('- [ ] 9 minutes', '- [x] 9 minutes (`a.test.ts`)'); session('- [ ] 11', '- Proposed: A bike up to 15 minutes late costs nothing.\n- Because: Stations were full.\n- [ ] 11'); expect(one()).toMatchObject({ state: 'changed', change: { was: LATE, now: 'A bike up to 15 minutes late costs nothing.', why: 'Stations were full.' } }); expect(countReqs(bikes, dir)).toEqual({ n: 1, need: 1 });
    expect((await act('agree', { id: 'R1', now: 'something else' }))!.hint).toMatch(/changed again/); await act('agree', { id: 'R1', now: 'A bike up to 15 minutes late costs nothing.' }); expect(one()).toMatchObject({ state: 'agreed', change: null, words: 'A bike up to 15 minutes late costs nothing.' }); expect(one().checks.map((c) => c.ok)).toEqual([false, false]); expect(text()).not.toContain('Proposed: A bike');
  });
  it('is asked about when a session rewrites the words itself, and can be put back', async () => { await agreed(); session('up to 10 minutes late costs nothing.', 'up to 99 minutes late costs nothing.'); expect(one()).toMatchObject({ state: 'changed', change: { was: LATE } }); all(); expect(one().state).toBe('changed'); await act('keep', { id: 'R1' }); expect(one()).toMatchObject({ words: LATE, change: null }); expect(text()).toContain(LATE); });
  it('is asked about when one is removed, and can be put back', async () => {
    await agreed(); session(/### R1[\s\S]*$/, ''); expect(one()).toMatchObject({ state: 'changed', title: 'Late return', change: { gone: true } }); await act('keep', { id: 'R1' }); expect(one()).toMatchObject({ words: LATE, change: null, feature: 'Paying' }); expect(one().checks).toHaveLength(2);
    session(/### R1[\s\S]*$/, ''); await act('agree', { id: 'R1', now: '' }); expect(all()).toEqual([]);
  });
  it('stays a draft when a session takes the draft line away', async () => { await act('add', { words: LATE }); all(); session('- State: draft\n', ''); expect(one().state).toBe('draft'); });
  it('counts as agreed when a project is met for the first time', async () => { await agreed(); rmSync(dir, { recursive: true }); expect(one().state).toBe('agreed'); });
  it('goes for good when the person deletes it', async () => { await agreed(); await act('delete', { id: 'R1' }); expect(all()).toEqual([]); });
  it('is tested again after the person changes the words, not after a new name', async () => { await agreed(); session('- [ ] 9 minutes', '- [x] 9 minutes (`a.test.ts`)'); const w = (o: object): Promise<unknown> => act('write', { id: 'R1', title: 'T', words: LATE, checks: ['9 minutes'], feature: 'Paying', ...o }); await w({}); expect(one().checks[0]).toEqual({ text: '9 minutes', test: 'a.test.ts', ok: true }); await w({ words: 'New.' }); expect(one()).toMatchObject({ words: 'New.', change: null }); expect(one().checks[0]!.ok).toBe(false); });
});

it.each([[{ change: {} }, true, 'changed'], [{ draft: true }, false, 'draft'], [{}, true, 'building'], [{}, false, 'agreed'], [{ code: ['a'] }, false, 'untested'], [{ checks: [{ ok: true }, { ok: false }] }, false, 'untested'], [{ checks: [{ ok: true }] }, false, 'works']])('%j with a session %s is %s', (r, runs, is) => expect(stateOf({ change: null, draft: false, checks: [], code: [], ...r }, runs)).toBe(is));

describe('giving one to a session', () => {
  it('sends its words and checks, and follows the session', async () => { await agreed(); const a = await act('build', { id: 'R1' }); expect(a!.hint).toBeUndefined(); expect(one().state).toBe('building'); expect(chatOf(a!.id).mine).toBe(true); expect((await act('build', { id: 'R1' }))!.hint).toMatch(/already/); expect((await act('delete', { id: 'R1' }))!.hint).toMatch(/working on it/); expect(briefFor(one())).toContain(`What it must do: ${LATE}\n\nIt is done when:\n- 9 minutes\n- 11 minutes`); });
  it('does not build a draft, nor one with an open change', async () => { await act('add', { words: LATE }); expect((await act('build', { id: 'R1' }))!.hint).toMatch(/Agree/); });
  it('writes the file with its rules before a session drafts', async () => { const a = await act('draft'); expect(a!.id).toBeTruthy(); expect(text()).toContain('doppelgeist:requirements'); });
});
it('comes from the backlog, and goes there', async () => { const i = addItem({ title: 'Share a ride', want: 'Two bikes, one bill.', open: ['One comes back?'] }, { folder: bikes, dir: backlog }); await act('add', { item: i.id }); expect(one()).toMatchObject({ title: 'Share a ride', words: 'Two bikes, one bill.', open: ['One comes back?'] }); await act('backlog', { id: 'R1' }); expect((readBacklog(backlog) as { want: string }[]).map((x) => x.want)).toEqual(['Two bikes, one bill.', 'Two bikes, one bill.']); });
it('opens only code the requirement names, inside the project', async () => { await agreed(); writeFileSync(join(bikes, 'a.ts'), ''); writeFileSync(join(home, 'x.ts'), ''); session('- [ ] 11', '- Code: `a.ts`, `../x.ts`\n- [ ] 11'); const runs: string[] = [], openFile = async (_: string, f: string): Promise<null> => { runs.push(f); return null; }; await act('code', { id: 'R1', file: 'a.ts' }, { openFile }); expect(runs).toHaveLength(1); for (const file of ['../x.ts', 'b.ts']) expect((await act('code', { id: 'R1', file }, { openFile }))!.hint).toMatch(/not there/); expect(runs).toHaveLength(1); });
it('refuses what it does not know', async () => { await agreed(); expect((await act('agree', { id: 'R9' }))!.hint).toMatch(/gone/); expect(await act('constructor', { id: 'R1' })).toBeNull(); expect((await reqAct('add', { key: 'x', words: 'a' }, { tools: [], dir }))!.hint).toMatch(/gone/); });
it('answers the page', async () => { let body: { ok?: boolean; items?: unknown[] } = {}; await ghostsApi({ url: '/api/ghosts/reqs?tool=nobody', method: 'GET', headers: { host: '127.0.0.1:5173' } }, { root: '', readBody: async () => '', send: (_: number, b: object) => { body = b; }, options: { home, file: join(home, 'g.json'), isAlive: () => true, backlog: { dir: backlog, reqs: dir } } }); expect(body).toMatchObject({ ok: true, items: [] }); });
