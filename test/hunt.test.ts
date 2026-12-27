import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { appendFileSync, mkdirSync, mkdtempSync, rmSync, utimesSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
// @ts-expect-error plain JavaScript without types
import { commitsIn, countWork, LEASE, LED, orderQuest, readHunt, saveGame, subjectOf, workIn, earnWisdom } from '../dev/hunt.mjs';
import { canTake, epicSlots, epicToPick, featSlots, fighting, forget, nextEpicLevel, nextFeatLevel, stanceOf, swapCost, toPick } from '../src/ghosts/hunt/feats';
import { campOf, CHEERS, hop, placesFor, walk, type Part } from '../src/ghosts/hunt/finished';
import { duelPlaces, FAR, hunters, placed, questLeads } from '../src/ghosts/hunt/duel';
import { attack, bounty, canForge, perAttack, chance, foeAt, forgeCost, forgeMost, goldFor, HITS, needs, lands, levelOf, might, MONSTERS, moodsOf, quick, QUICK, strength, STRIKE_PART, strikeDamage, type Shift } from '../src/ghosts/hunt/rules';
import { MORE } from '../src/ghosts/hunt/foes-more';

let home = '', file = '';
beforeEach(() => { home = mkdtempSync(join(tmpdir(), 'hunt-')); file = join(home, 'hunt.json'); });
afterEach(() => rmSync(home, { recursive: true, force: true }));

const call = (id: string, name: string, input: object = {}): object => ({ type: 'assistant', message: { content: [{ type: 'tool_use', id, name, input }] } });
const result = (id: string, failed = false): object => ({ type: 'user', message: { content: [{ type: 'tool_result', tool_use_id: id, ...(failed ? { is_error: true } : {}) }] } });
const asked = { type: 'user', message: { content: 'Please go on' } };
const lines = (rows: object[]): string => rows.map((r) => `${JSON.stringify(r)}\n`).join('');

describe('the work that makes a ghost grow', () => {
  it('counts one change for each request, each passed check and each commit, and nothing for reading', () => {
    const rows = [asked, call('1', 'Read'), result('1'), call('2', 'Edit'), result('2'), call('3', 'Write'), result('3'),
      call('4', 'Bash', { command: 'npm test' }), result('4'), call('5', 'Bash', { command: 'npx vitest run' }), result('5', true),
      call('6', 'Bash', { command: 'git -C x commit -m "fix"' }), result('6'), call('7', 'Bash', { command: 'git commit -m no' }), result('7', true),
      asked, call('8', 'Edit'), result('8')];
    expect(workIn(rows, {})).toEqual(['talk', 'edit', 'test', 'commit', 'talk', 'edit']);
  });
  it('counts a message of the person once it is answered, and nothing Claude Code writes in their place', () => {
    const reply = { type: 'assistant', message: { content: [{ type: 'text', text: 'Yes' }] } }, said = (content: string, more: object = {}): object => ({ type: 'user', message: { content }, ...more }), mark = {};
    expect(workIn([asked], mark)).toEqual([]); // Not answered yet
    expect(workIn([reply, reply], mark)).toEqual(['talk']);
    expect(workIn([said('[Request interrupted by user]'), reply, said('<command-name>/model</command-name>'), reply, said('A task is done', { origin: { kind: 'task-notification' } }), reply, said('This session is being continued', { isCompactSummary: true }), reply], mark)).toEqual([]);
    expect(workIn([said('<pasted_content id="1">x</pasted_content> why?', { origin: { kind: 'human' } }), reply], mark)).toEqual(['talk']);
  });
  it('counts a check only after a change, and only when it really passed', () => {
    const test = (id: string, output = '5 passed', command = 'npx vitest run | tail -3'): object[] => [call(id, 'Bash', { command }), { type: 'user', message: { content: [{ type: 'tool_result', tool_use_id: id, content: output }] } }], edit = (id: string): object[] => [call(id, 'Edit'), result(id)], count = (...rows: object[][]): number => workIn(rows.flat(), {}).filter((x: string) => x === 'test').length;
    expect(count(edit('1'), test('2'), test('3'), test('4'))).toBe(1); expect(count(edit('1'), test('2'), edit('3'), test('4'))).toBe(2);
    expect(count(edit('1'), test('2', '1 failed | 4 passed'), test('3', '1 failed | 4 passed'))).toBe(0); expect(count(edit('1'), test('2', '1 failed | 4 passed'), edit('3'), test('4'))).toBe(1);
    expect(count(test('1'), test('2', '5 passed', "python - <<'E'\nx\nE\nnpx vitest run"))).toBe(2); // It changes and checks in one command
    const mark = {}; expect(workIn([...edit('1'), ...test('2')], mark)).toEqual(['edit', 'test']); expect(workIn(test('3'), mark)).toEqual([]);
  });
  it('tells of a failed test that passes after the person spoke, and of a commit that changed the rules', () => {
    const ran = (id: string, output: string, command = 'npm test'): object[] => [call(id, 'Bash', { command }), { type: 'user', message: { content: [{ type: 'tool_result', tool_use_id: id, content: output }] } }], edit = (id: string, file_path: string): object[] => [call(id, 'Edit', { file_path }), result(id)];
    const wise = (...rows: (object | object[])[]): string[] => workIn(rows.flat(), {}).filter((x: string) => x === 'fixed' || x === 'rule');
    expect(wise(ran('1', '1 failed | 4 passed'), asked, edit('2', 'a.ts'), ran('3', '5 passed'), ran('4', '5 passed'))).toEqual(['fixed']);
    expect(wise(ran('1', '1 failed'), edit('2', 'a.ts'), ran('3', '5 passed'), asked)).toEqual([]); // Fixed before anything was said
    expect(wise([call('1', 'Bash', { command: 'npm test' }), result('1', true)], asked, ran('2', '5 passed'))).toEqual([]); // It did not report its tests
    const commit = ran('9', '[main 1a2b] x', 'git commit -m x');
    expect(wise(edit('1', 'D:\\bikes\\CLAUDE.md'), commit)).toEqual(['rule']); expect(wise(edit('1', '/b/.kiro/steering/tech.md'), commit)).toEqual(['rule']);
    expect(wise(edit('1', 'docs/NOT-CLAUDE.md'), commit)).toEqual([]); expect(wise(edit('1', 'CLAUDE.md'))).toEqual([]); // Not kept yet
  });
  it('waits for the result of a call, over two reads', () => {
    const mark = {};
    expect(workIn([call('1', 'Bash', { command: 'git commit -m x' })], mark)).toEqual([]);
    expect(workIn([result('1')], mark)).toEqual(['commit']);
  });
  it('leaves out what a helper agent did', () => {
    expect(workIn([{ ...call('1', 'Edit'), isSidechain: true }, result('1')], {})).toEqual([]);
  });
});

describe('counting from the transcripts', () => {
  const tools = [{ key: 'bikes', sessions: [{ id: 's1', title: 'Fix the lock' }] }];
  const path = (): string => join(home, 'projects', 'work-bikes', 's1.jsonl');
  const count = (now?: number): { xp: Record<string, number>; events: { what: string }[] } => countWork({ tools, home, file, now });
  beforeEach(() => mkdirSync(join(home, 'projects', 'work-bikes'), { recursive: true }));

  it('starts plain: what was done before the first look does not count', () => {
    writeFileSync(path(), lines([call('1', 'Edit'), result('1')]));
    expect(count(Date.now() + 60_000)).toMatchObject({ xp: {}, events: [] });
    appendFileSync(path(), lines([asked, call('2', 'Bash', { command: 'git commit -m x' }), result('2')]));
    expect(count()).toMatchObject({ xp: { bikes: 10.5 }, events: [{ what: 'talk', xp: 0.5 }, { tool: 'bikes', title: 'Fix the lock', what: 'commit', xp: 10 }, { what: 'wise', way: 'kept', wise: 1 }] });
    expect(count()).toMatchObject({ xp: { bikes: 10.5 }, events: [] });
  });
  it('reads a line only when it is whole', () => {
    writeFileSync(path(), ''); count(Date.now() + 60_000);
    const whole = lines([call('1', 'Edit'), result('1')]);
    appendFileSync(path(), whole.slice(0, -10)); expect(count().events).toEqual([]);
    appendFileSync(path(), whole.slice(-10)); expect(count()).toMatchObject({ xp: {}, held: { bikes: 1 } });
  });
  it('lets checks and edits wait until a commit or a result that works proves them', () => {
    writeFileSync(path(), ''); count(Date.now() + 60_000); appendFileSync(path(), lines([asked, call('1', 'Edit'), result('1'), call('2', 'Bash', { command: 'npm test' }), result('2')]));
    const a = countWork({ tools, home, file }); expect(a).toMatchObject({ xp: { bikes: 0.5 } }); const waits = a.held.bikes; expect(waits).toBeGreaterThan(0); expect(a.events.every((e: { what: string; waits?: boolean }) => e.what === 'talk' || e.waits)).toBe(true);
    earnWisdom({ key: 'bikes', what: 'works', text: 'It', work: { title: 'It' } }, { file }); const s = readHunt(file); expect(s).toMatchObject({ xp: { bikes: 10.5 + waits }, held: {}, worked: 1, week: { by: { bikes: { works: 10, commit: 0, proven: waits } } } }); expect(s.log.at(-2)?.freed ?? s.log.at(-1)?.freed).toBe(waits);
    saveGame({ money: 1 }, { file }); expect(readHunt(file).week).toEqual(s.week); expect(countWork({ tools, home, file, now: Date.now() + 8 * 86_400_000 }).week).toEqual({}); // A new week starts empty
  });
  it('gives half a point for an answered message at once, and leaves the waiting work waiting', () => {
    writeFileSync(path(), ''); count(Date.now() + 60_000); appendFileSync(path(), lines([asked, call('1', 'Edit'), result('1')]));
    expect(countWork({ tools, home, file })).toMatchObject({ xp: { bikes: 0.5 }, held: { bikes: 1 }, week: { bikes: { talk: 0.5, proven: 0 } } });
  });
  it('keeps the game beside the count', () => {
    writeFileSync(path(), ''); count();
    expect(saveGame({ money: 5 }, { file })).toBeNull();
    expect(readHunt(file)).toMatchObject({ game: { money: 5 }, marks: { s1: { at: 0 } } });
    expect(saveGame(null, { file })).toBeTruthy();
  });
});

describe('commits', () => {
  it('reads the first line of the message, however the command gives it', () => {
    expect(['git commit -m "Fix \\"it\\" now"', "git add . && git commit -am 'a b'", "git commit -m \"$(cat <<'EOF'\nThe subject\n\nbody\nEOF\n)\"", "git commit -m @'\nFrom PowerShell\nmore\n'@", 'git commit -F x'].map(subjectOf)).toEqual(['Fix "it" now', 'a b', 'The subject', 'From PowerShell', '']);
  });
  it('finds commits in the list Git keeps, and leaves out what a pull, a rebase or an amend moved', () => {
    const line = (what: string): string => `0 1 Ann B <a@b> 1798117732 +0700\t${what}\n`;
    expect(commitsIn(line('commit: One') + line('pull: Fast-forward') + line('commit (amend): One') + line('commit (initial): Start') + line('rebase (pick): One'))).toEqual([{ at: 1798117732000, text: 'One' }, { at: 1798117732000, text: 'Start' }]);
  });

  let repo = '', path = '';
  const git = (text: string, at = Date.now()): void => appendFileSync(join(repo, '.git', 'logs', 'HEAD'), `0 1 A <a@b> ${Math.floor(at / 1000)} +0000\tcommit: ${text}\n`);
  const count = (more: object = {}): { xp: Record<string, number>; lead: boolean; events: { n: number; text?: string; title: string }[] } => countWork({ tools: [{ key: 'bikes', folder: repo, sessions: [{ id: 's1', title: 'Fix the lock' }] }], home, file, ...more });
  beforeEach(() => {
    repo = join(home, 'bikes'); mkdirSync(join(repo, '.git', 'logs'), { recursive: true }); git('Old'); mkdirSync(join(home, 'projects', 'b'), { recursive: true });
    path = join(home, 'projects', 'b', 's1.jsonl'); writeFileSync(path, ''); count();
  });
  it('counts the person’s own commits, but none from before', () => {
    expect(count().events).toEqual([]);
    git('Mine'); expect(count()).toMatchObject({ xp: { bikes: 10 }, events: [{ text: 'Mine', title: '' }, { what: 'wise', way: 'kept' }] });
    expect(count().events).toEqual([]);
  });
  it('counts a session’s commit once, whichever of Git and the transcript shows it first', () => {
    const say = (id: string, text: string): void => appendFileSync(path, lines([call(id, 'Bash', { command: `git commit -m "${text}"` }), result(id)]));
    git('One'); count(); say('1', 'One'); expect(count().xp).toEqual({ bikes: 10 });
    say('2', 'Two'); expect(count().events).toMatchObject([{ text: 'Two', title: 'Fix the lock' }]); git('Two'); expect(count().xp).toEqual({ bikes: 20 });
    git('Two'); expect(count().xp).toEqual({ bikes: 30 }); // The same words again, but a new commit
  });
  it('gives Wisdom for work that was kept, once a day, and a house for each day with a commit', () => {
    git('One'); git('Two'); count(); expect(readHunt(file)).toMatchObject({ wise: { all: 1 }, worked: 1 });
    git('Three', Date.now() + 86_400_000); count(); expect(readHunt(file).worked).toBe(2);
  });
  it('keeps what happened for every page that asks', () => {
    git('One'); git('Two'); const commits = (after: number) => (count({ after }).events as { n: number; text?: string; title: string; what?: string }[]).filter((e) => e.what === 'commit'), [a, b] = commits(0);
    expect([a!.text, b!.text, b!.n > a!.n]).toEqual(['One', 'Two', true]);
    expect(commits(a!.n)).toEqual([b]);
  });
});

describe('a file that cannot be written for a moment', () => {
  it('tells of a commit once, when it is saved', () => {
    const folder = join(home, 'bikes'), log = join(folder, '.git', 'logs', 'HEAD'), tools = [{ key: 'bikes', folder, sessions: [] }], ask = (): { xp: object; events: object[] } => countWork({ tools, home, file, me: 'a', rank: 2, after: 0 });
    mkdirSync(join(folder, '.git', 'logs'), { recursive: true }); writeFileSync(log, ''); ask();
    appendFileSync(log, '0 1 A <a@b> 1798164870 +0700\tcommit: Fix it\n'); mkdirSync(`${file}.new`); // Nothing can be written now
    expect(ask()).toMatchObject({ xp: {}, events: [] }); const why = saveGame({ money: 1 }, { file, me: 'a' }); expect(why).toBeTruthy(); expect(why).not.toBe(LED);
    rmSync(`${file}.new`, { recursive: true }); expect(ask()).toMatchObject({ xp: { bikes: 10 }, events: [{ text: 'Fix it' }, { what: 'wise', way: 'kept' }] }); expect(ask().events).toHaveLength(2);
  });
});

describe('several pages at once', () => {
  const ask = (me: string, rank: number, now: number): boolean => countWork({ tools: [], home, file, me, rank, now }).lead;
  it('lets one lead: the easier to see takes over, and so does anyone when it is gone', () => {
    const t = 1e12;
    expect([ask('strip', 1, t), ask('other', 1, t + 1), ask('full', 2, t + 2), ask('strip', 1, t + 3), ask('full', 0, t + 4), ask('strip', 1, t + 5), ask('other', 1, t + 6 + LEASE)]).toEqual([true, false, true, false, true, true, true]);
  });
  it('keeps the game of the page that leads, and of one where the person just bought something', () => {
    ask('a', 1, Date.now());
    expect(saveGame({ money: 1 }, { file, me: 'a' })).toBeNull(); expect(saveGame({ money: 9 }, { file, me: 'b' })).toBe(LED); expect(readHunt(file).game).toEqual({ money: 1 });
    expect(saveGame({ money: 2 }, { file, me: 'b', force: true })).toBeNull(); expect(saveGame({ money: 9 }, { file, me: 'a' })).toBeTruthy(); expect(readHunt(file).game).toEqual({ money: 2 });
  });
  it('counts nothing twice while another window writes, and goes on when that one crashed', () => {
    ask('a', 1, Date.now()); writeFileSync(`${file}.lock`, '');
    expect(saveGame({ money: 3 }, { file, me: 'a' })).toBeTruthy(); expect(ask('a', 1, Date.now())).toBe(true);
    const old = new Date(Date.now() - 60_000); utimesSync(`${file}.lock`, old, old); expect(saveGame({ money: 3 }, { file, me: 'a' })).toBeNull();
  });
});

describe('commit strike and rally', () => {
  it('is felt at any level: ten turns, or a part of a big monster', () => {
    const bare = { w: 0, h: 0, a: 0 };
    expect([strikeDamage(bare, 0, 1, 25), strikeDamage(bare, 0, 1, 1e6)]).toEqual([25, 1e6 * STRIKE_PART]);
  });
  it('rallies only for a quick answer by the person', () => {
    const was = { state: 'needs', question: null, since: 1000, last: 900, asked: 'a' }, now = 1000 + QUICK / 2;
    expect([quick(was, { ...was, state: 'build', asked: 'b' }, now), quick(was, { ...was, state: 'build' }, now), quick({ ...was, question: {} }, { ...was, state: 'read' }, now), quick(was, { ...was, state: 'build', asked: 'b' }, now + QUICK), quick(was, { ...was, state: 'rest', asked: 'b' }, now)]).toEqual([true, false, true, false, false]);
  });
  it('gives every monster of a round its own picture', () => {
    expect([MONSTERS, 6 + MORE.length, new Set(Array.from({ length: MONSTERS }, (_, m) => foeAt(m).art)).size]).toEqual([30, 18, 30]);
    expect([12, 13, 15, 29].map((m) => [foeAt(m).name, foeAt(m).art])).toEqual([['Void Jelly', 12], ['Night Stalker', 13], ['Plague Crown', 14], ['Eclipse Dragon', 17]]); // Quests and trophies keep the number of the picture
    expect([foeAt(3).hue, foeAt(3 + MONSTERS).hue > 0]).toEqual([0, true]);
  });
});

describe('feats', () => {
  it('gives six by level 19 and Epic Prowess after 20, each feat only once and after the one it needs', () => {
    expect([0, 1, 3, 4, 8, 12, 16, 19, 500].map(featSlots)).toEqual([0, 1, 1, 2, 3, 4, 5, 6, 6]); expect([20, 23, 24, 28, 40].map(epicSlots)).toEqual([0, 0, 1, 2, 5]); expect([nextFeatLevel(0), nextFeatLevel(4), nextFeatLevel(19), nextEpicLevel(5), nextEpicLevel(24)]).toEqual([1, 8, undefined, 24, 28]);
    expect([toPick({}, 8), toPick({ feats: ['power'], epic: 1 }, 8), toPick({ feats: ['power', 'focus', 'flurry'] }, 4), epicToPick({ epic: 1 }, 29)]).toEqual([3, 2, 0, 1]);
    const b = { feats: ['power', 'cleave'], stance: 'power' }; expect(forget(b, 'power')).toBe(false); expect(forget(b, 'cleave')).toBe(true); expect(forget(b, 'power')).toBe(true); expect(b).toEqual({ feats: [] }); expect(forget(b, 'power')).toBe(false); expect([1, 14].map(swapCost)).toEqual([100, 3920]);
    expect([canTake({}, 'cleave'), canTake({ feats: ['power'] }, 'cleave'), canTake({ feats: ['power'] }, 'power')]).toEqual([false, true, false]);
  });
  it('changes how a ghost attacks only for what it learned', () => {
    expect(stanceOf({ stance: 'power' })).toBeUndefined();
    expect(fighting({ feats: ['flurry', 'focus'], stance: 'flurry' }, true)).toMatchObject({ strikes: 2, part: 0.75, mods: { aim: 0, critFrom: 20 } });
  });
  it('makes Improved Flurry better than Flurry against an armor class of 10 and of 14', () => {
    const gear = { w: 3, h: 2, a: 2 };
    const turn = (stance: 'flurry' | 'flurry2', ac: number): number => { const f = fighting({ feats: ['flurry', 'flurry2'], stance }, false); return f.strikes * perAttack(gear, 2, ac, f.part, f.mods); };
    for (const ac of [10, 14]) expect(turn('flurry2', ac)).toBeGreaterThan(turn('flurry', ac));
  });
  it('averages what the attacks really do, and rolls a 1 or a 2 again for the lucky', () => {
    const gear = { w: 0, h: 0, a: 0 };
    expect(perAttack(gear, 0, 11, 1)).toBeCloseTo(0.5 * 2.5 + 0.05 * 2.5, 6);
    expect(perAttack(gear, 0, 11, 1, { critFrom: 19, critTimes: 1.5 })).toBeGreaterThan(perAttack(gear, 0, 11, 1));
    let n = 0; const rolls = [0, 0.999, 0.999, 0.999];
    expect(attack(gear, 0, 10, 1, () => rolls[n++]!, { lucky: true })).toMatchObject({ again: true, roll: 20, ok: true });
    n = 0; rolls[0] = 0.05;
    expect(attack(gear, 0, 10, 1, () => rolls[n++]!, { lucky: true })).toMatchObject({ again: true, roll: 20 });
    expect(perAttack(gear, 0, 11, 1, { lucky: true })).toBeCloseTo(1.1 * perAttack(gear, 0, 11, 1), 6);
  });
  it('lets the Clear Crystal add to the XP of all work', () => {
    mkdirSync(join(home, 'projects', 'work-bikes'), { recursive: true });
    const tools = [{ key: 'bikes', sessions: [{ id: 's1', title: 'Fix' }] }], path = join(home, 'projects', 'work-bikes', 's1.jsonl');
    writeFileSync(path, ''); countWork({ tools, home, file, now: Date.now() + 60_000 });
    saveGame({ gear: { bikes: { charm: 'crystal' } }, charms: { crystal: 1 } }, { file });
    appendFileSync(path, lines([call('1', 'Bash', { command: 'npm test' }), result('1'), call('2', 'Bash', { command: 'git commit -m x' }), result('2')]));
    expect(countWork({ tools, home, file })).toMatchObject({ xp: { bikes: 12.1 }, held: {}, week: { bikes: { commit: 11, proven: 1.1, works: 0 } } });
  });
  it('lets Quick Study add to the XP the server counts', () => {
    mkdirSync(join(home, 'projects', 'work-bikes'), { recursive: true });
    const tools = [{ key: 'bikes', sessions: [{ id: 's1', title: 'Fix' }] }], path = join(home, 'projects', 'work-bikes', 's1.jsonl');
    writeFileSync(path, ''); countWork({ tools, home, file, now: Date.now() + 60_000 });
    saveGame({ gear: { bikes: { feats: ['study'] } } }, { file });
    appendFileSync(path, lines([call('1', 'Bash', { command: 'git commit -m x' }), result('1')]));
    expect(countWork({ tools, home, file }).xp).toEqual({ bikes: 12 });
  });
});

describe('the rules', () => {
  it('always misses on a 1, always hits on a 20, and otherwise needs die plus weapon to reach the armor class', () => {
    expect([lands(1, 6, 5), lands(20, 0, 30), lands(9, 3, 12), lands(8, 3, 12)]).toEqual([false, true, true, false]);
    expect(chance(0, 8)).toBe(0.65); expect(chance(6, 17)).toBe(0.5);
  });
  it('rolls the damage dice twice on a 20', () => {
    const most = (): number => 0.999;
    expect(attack({ w: 2, h: 1, a: 1 }, 0, 10, 1, most)).toMatchObject({ roll: 20, crit: true, dice: '2d8+4', damage: 20 });
    expect(attack({ w: 0, h: 0, a: 0 }, 0, 10, 1, () => 0)).toMatchObject({ roll: 1, ok: false, damage: 0 });
  });
  it('makes each monster tougher and each level dearer', () => {
    for (let m = 1; m < 40; m++) if (m % 6 !== 0) expect(foeAt(m).hp).toBeGreaterThan(foeAt(m - 1).hp);
    expect(foeAt(17).ac).toBeGreaterThan(foeAt(0).ac);
    expect([levelOf(4).level, levelOf(5).level, levelOf(11).level, levelOf(12).level]).toEqual([0, 1, 1, 2]); expect(levelOf(7)).toEqual({ level: 1, xp: 2, next: 7 });
    for (let n = 1; n < 60; n++) expect(needs(n) - needs(n - 1)).toBeGreaterThanOrEqual(Math.max(1, needs(n - 1) - (n > 1 ? needs(n - 2) : 5) - 1)); expect(needs(20)).toBeGreaterThan(10 * needs(3)); // Always slower
  });
  it('goes on for good: the die keeps mattering, health climbs gently after the first round, forging has no last step', () => {
    for (let m = 1; m < MONSTERS; m++) expect(foeAt(m).ac).toBeGreaterThanOrEqual(foeAt(m - 1).ac); expect([foeAt(29).ac, foeAt(30).ac, foeAt(500).ac]).toEqual([17, 10, 18]);
    expect(foeAt(31).hp / foeAt(30).hp).toBeCloseTo(1.07, 3);
    expect(Number.isFinite(foeAt(1000).hp)).toBe(true);
    expect(forgeCost(50)).toBeGreaterThan(forgeCost(49)); expect([0, 1, 2, 12].map(forgeMost)).toEqual([1, 1, 2, 7]);
    for (const m of [0, 7, 39]) { const { hp } = foeAt(m), next = foeAt(m + 1).hp; expect(goldFor(hp, hp)).toBeCloseTo(HITS * bounty(hp)); expect(goldFor(1, next)).toBeLessThan(goldFor(1, hp)); expect(bounty(next)).toBeGreaterThan(bounty(hp)); }
    expect(might(0, { w: 1, f: 40 })).toBeGreaterThan(might(0, { w: 1, f: 39 }));
  });
  it('lets a ghost forge when its level allows no better weapon', () => {
    expect([canForge(0, 0), canForge(1, 0), canForge(1, 3), canForge(2, 3), canForge(6, 99)]).toEqual([false, true, false, true, true]);
  });
  it('multiplies damage by level and, with a weapon in hand, by forging', () => {
    expect([might(0, { w: 0, f: 3 }), might(10, { w: 0 }), might(0, { w: 2, f: 1 })]).toEqual([1, 1.5, 1.3]);
  });
  it('fights only while a session works', () => {
    expect([strength('works', 1), strength('works', 2), strength('works', 5), strength('waits'), strength('camps'), strength('sleeps')]).toEqual([1, 1.25, 1.5, 0, 0, 0]);
  });
  it('keeps who finished on the field for eight hours: with its result, or at the fire', () => {
    const h = 3_600_000, now = 100 * h, t = (key: string, ago: number, o: Partial<Shift> = {}): Shift => ({ key, last: now - ago * h, working: 0, waiting: 0, open: 1, ...o }), moods = (...l: Shift[]): string => l.map((x) => moodsOf(l, now).get(x.key)).join(' ');
    expect(moods(t('a', 0, { working: 1 }), t('b', 1, { result: true }), t('c', 7), t('d', 9, { result: true }), t('e', 90))).toBe('works done camps camps sleeps');
    expect(moods(t('a', 0, { working: 1 }), t('b', 2), t('c', 23), t('d', 27), t('e', 88))).toBe('works camps camps camps sleeps'); // They stay while one fights
    expect(moods(t('a', 0, { waiting: 1, result: true }), t('b', 1, { working: 1, waiting: 1, open: 0 }), t('c', 2, { open: 0, result: true }))).toBe('waits works done');
    // The last ones keep them company, up to three, an open one first
    expect(moods(t('a', 30), t('b', 20), t('c', 40), t('d', 25), t('e', 35))).toBe('camps camps sleeps camps sleeps');
    expect([moods(t('a', 1, { result: true }), t('b', 20, { open: 0 }), t('c', 30), t('d', 21, { open: 0 })), moods(t('a', 9)), moods()]).toEqual(['done camps camps sleeps', 'camps', '']);
  });
  it('gives everybody a place of its own, the fighters nearest to the monster and the resting at the fire', () => {
    const all: Part[] = ['fights', 'done', 'rests'], mixes = (n: number): Part[][] => (n ? mixes(n - 1).flatMap((l) => all.map((p) => [...l, p])) : [[]]);
    for (const n of [1, 2, 3, 4, 5]) for (const l of mixes(n)) { const p = placesFor(l); expect(new Set(p.map(String)).size).toBe(n); for (const [x, y] of p) expect(x > 40 && x < 390 && y > 225 && y < 345).toBe(true); }
    const [a, b, c] = placesFor(['rests', 'fights', 'done']); expect(a![0] < c![0] && c![0] < b![0]).toBe(true);
    expect([campOf(['rests', 'rests']).size, campOf(['rests', 'fights']).size < 1, campOf(['rests', 'done']).size < 1]).toEqual([1, true, true]); // In front only with nobody else
    expect(walk([0, 0], [100, 0], 0.1)).toEqual([13, 0]); expect(walk([95, 0], [100, 0], 0.1)).toEqual([100, 0]); expect([hop(-1), hop(CHEERS)]).toEqual([0, 0]); expect(hop(0.2)).toBeGreaterThan(5);
  });
});

describe('a hunt started from the backlog', () => {
  const quest = { name: 'Fix the till', size: 1, hp: 80, max: 80, commits: 0, checks: 0, since: 1, art: 3, hue: 60, item: 'i1' };
  it('goes into the saved game, one for a ghost', () => {
    expect(orderQuest('shop', quest, { file })).toBe('');
    expect(readHunt(file).game.quests.shop).toMatchObject({ name: 'Fix the till', hp: 80, item: 'i1' });
    expect(orderQuest('shop', { ...quest, name: 'Another' }, { file })).toContain('Fix the till');
    expect(orderQuest('bike', { ...quest, size: 9 }, { file })).toBe('That hunt cannot be started.');
  });
  it('is not written over by a page that holds a game from before', () => {
    expect(saveGame({ money: 5 }, { file, me: 'a', force: true })).toBeNull();
    orderQuest('shop', quest, { file });
    expect(saveGame({ money: 9 }, { file, me: 'a', force: true })).toBe(LED);
    const read = readHunt(file).game; expect(read.quests.shop.name).toBe('Fix the till');
    expect(saveGame({ ...read, money: 9 }, { file, me: 'a', force: true })).toBeNull();
  });
});

describe('a quest as a fight of its own', () => {
  const q = (since: number, chest?: number) => ({ name: 'x', size: 0, hp: 30, max: 30, commits: 0, checks: 0, since, art: 0, hue: 0, ...(chest ? { chest } : {}) });
  const quiet = { working: false, falling: false, struck: false, blown: false, preview: false };
  it('puts two hunts on the field, the oldest first and a waiting chest last', () => {
    expect(hunters(['a', 'b', 'c', 'd'], { a: q(3), b: q(1, 9), c: q(2) })).toEqual(['c', 'a']);
    expect(hunters(['b', 'a'], { a: q(3), b: q(1, 9) })).toEqual(['a', 'b']);
    expect(hunters(['a'], undefined)).toEqual([]);
  });
  it('gives the usual fight the main scene whenever something happens in it', () => {
    expect(questLeads(1, quiet)).toBe(true);
    expect(questLeads(0, quiet)).toBe(false);
    for (const k of Object.keys(quiet)) expect(questLeads(1, { ...quiet, [k]: true })).toBe(false);
  });
  it('moves a fight from the main scene to the far corner', () => {
    expect(placed(0, 364).at([250, 306])).toEqual([250, 306]);
    const [x, y] = placed(1, 364).at([364, 300]);
    expect([Math.round(x), Math.round(y), placed(1, 364).s]).toEqual([FAR.x, FAR.y, FAR.s]);
    expect(duelPlaces(2)).toHaveLength(2);
  });
});
