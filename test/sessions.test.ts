import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { mkdirSync, mkdtempSync, rmSync, utimesSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
// @ts-expect-error plain JavaScript without types
import { feedOf, folderKey, kindOf, readFeed, readRows, readSessions, readTranscript, runningSessions, stateOf, titleOf, toolsFrom } from '../dev/sessions.mjs';

let home = '';
beforeEach(() => { home = mkdtempSync(join(tmpdir(), 'sessions-')); });
afterEach(() => rmSync(home, { recursive: true, force: true }));

type S = { id: string; title: string; state: string; live: boolean; question: unknown };
const running = (pid: number, o: object = {}): void => { mkdirSync(join(home, 'sessions'), { recursive: true }); writeFileSync(join(home, 'sessions', `${pid}.json`), JSON.stringify({ pid, sessionId: `s${pid}`, cwd: '/work/bikes', status: 'idle', name: 'Fix the lock', statusUpdatedAt: Date.now(), ...o })); };
const transcript = (id: string, rows: object[], folder = 'work-bikes'): string => { const d = join(home, 'projects', folder); mkdirSync(d, { recursive: true }); const f = join(d, `${id}.jsonl`); writeFileSync(f, rows.map((r) => JSON.stringify(r)).join('\n')); return f; };
const isAlive = (): boolean => true;
const says = (text: string): object => ({ type: 'assistant', message: { content: [{ type: 'text', text }] } });
const uses = (id: string, name: string, input: object): object => ({ type: 'assistant', message: { content: [{ type: 'tool_use', id, name, input }] } });
const result = (id: string): object => ({ type: 'user', message: { content: [{ type: 'tool_result', tool_use_id: id }] } });
const asks = (text: string): object => ({ type: 'user', message: { content: [{ type: 'text', text }] } });

describe('the sessions that run now', () => {
  it('counts an unknown status as idle', () => {
    running(1, { status: 'busy' }); running(2, { status: 'something new' }); running(3, { status: 'waiting' });
    expect(runningSessions({ home, isAlive }).map((s: { status: string }) => s.status)).toEqual(['busy', 'idle', 'waiting']);
  });
  it('leaves out files of processes that are gone, broken files and keys', () => {
    running(1); running(2); running(3, { cwd: undefined }); writeFileSync(join(home, 'sessions', '4.json'), '{"pid":'); writeFileSync(join(home, 'sessions', '1.abc.key'), 'secret');
    expect(runningSessions({ home, isAlive: (pid: number) => pid !== 2 }).map((s: { id: string }) => s.id)).toEqual(['s1']);
  });
});

describe('what a session does', () => {
  it.each([
    ['Edit', {}, 'build'], ['Read', {}, 'read'], ['Grep', {}, 'read'], ['TodoWrite', {}, null],
    ['Bash', { command: 'npx vitest run' }, 'test'], ['Bash', { command: 'npm run test:unit' }, 'test'], ['Bash', { command: 'git status' }, 'read'], ['Bash', { command: 'ls 2>/dev/null' }, 'read'],
    ['Bash', { command: 'sed -i s/a/b/ x.ts' }, 'build'], ['Bash', { command: "cat > a.md <<'E'\nRun npx vitest first\nE" }, 'build'], ['PowerShell', { command: 'Set-Content a.txt hi' }, 'build'],
  ])('%s %j is %s', (name, input, kind) => expect(kindOf(name, input)).toBe(kind));
  it('takes the last kind of work, and starts again at a new request', () => {
    expect(readRows([asks('go'), uses('1', 'Read', { file_path: 'a.ts' }), uses('2', 'Edit', { file_path: 'src/a.ts' })])).toMatchObject({ kind: 'build', steps: ['Read a.ts', 'Changed a.ts'] });
    expect(readRows([uses('1', 'Edit', { file_path: 'a.ts' }), result('1'), asks('next')])).toMatchObject({ kind: 'read', steps: [] });
  });
  it('tells how the session was to be asked', () => expect(readRows([{ ...asks('go'), permissionMode: 'default' }, { ...asks('on'), permissionMode: 'auto' }, result('1')]).mode).toBe('auto'));
  it('sees a question only while it has no answer', () => {
    const q = uses('q', 'AskUserQuestion', { questions: [{ question: 'Red or blue?', options: [{ label: 'Red' }, { label: 'Blue' }] }] });
    expect(readRows([says('One thing.'), q]).question).toEqual({ text: 'Red or blue?', options: ['Red', 'Blue'] });
    expect(readRows([q, result('q')]).question).toBeNull(); expect(readRows([q, asks('never mind')]).question).toBeNull();
  });
  it('knows the model and effort of the last answer, not of a helper or a note of Claude Code itself', () => {
    const by = (model: string, o: object = {}): object => ({ type: 'assistant', effort: 'medium', message: { model, content: [] }, ...o }); expect(readRows([])).toMatchObject({ model: '', effort: '' });
    expect(readRows([by('claude-sonnet-5-6'), by('claude-opus-5-6', { effort: 'high' }), by('claude-haiku-5-5', { isSidechain: true }), by('<synthetic>')])).toMatchObject({ model: 'claude-opus-5-6', effort: 'high' });
  });
  it('does not take Claude Code’s own summary of a long chat for something you wrote', () => {
    const sum = { type: 'user', isCompactSummary: true, isVisibleInTranscriptOnly: true, message: { content: 'This session is being continued…\nSummary: a lot' } }, rows = [asks('go'), uses('1', 'Edit', { file_path: 'a.ts' }), sum, { ...sum, message: { content: [{ type: 'text', text: 'Summary' }] } }];
    expect(feedOf(rows).map((x: { kind: string }) => x.kind)).toEqual(['you', 'step', 'sum', 'sum']); expect(feedOf(rows)[2].text).toContain('a lot'); expect(readRows(rows).steps).toEqual(['Changed a.ts']);
  });
  it('leaves out what helper agents do', () => expect(readRows([{ ...uses('1', 'Edit', { file_path: 'a.ts' }), isSidechain: true }]).steps).toEqual([]));
  it.each([
    [{ status: 'ended', question: { text: '?' } }, 'rest'], [{ status: 'busy', question: null }, 'test'], [{ status: 'busy', question: { text: '?' } }, 'needs'], [{ status: 'waiting' }, 'needs'],
    [{ status: 'idle', since: 900 }, 'needs'], [{ status: 'idle', since: 900, id: 'seen' }, 'rest'], [{ status: 'idle', since: 950, id: 'seen' }, 'needs'], [{ status: 'idle', since: 1000 - 9 * 36e5 }, 'rest'],
  ])('%j stands at %s', (s, state) => expect(stateOf({ kind: 'test', id: 'x', ...s }, { seen: { seen: 900 }, now: 1000 })).toBe(state));
});

describe('transcripts', () => {
  it('keeps the folder a session started in, and prefers the name a person gave it', () => {
    const f = transcript('a', [{ type: 'custom-title', customTitle: 'Mine' }, { type: 'user', cwd: '/work/bikes' }, { type: 'user', cwd: '/elsewhere' }, { type: 'ai-title', aiTitle: 'Made up' }]);
    expect(readTranscript(f)).toMatchObject({ folder: '/work/bikes', title: 'Mine' });
  });
  it('reads only the two ends of a long one', () => {
    const f = transcript('a', [{ type: 'user', cwd: '/work/bikes' }, ...Array.from({ length: 400 }, () => ({ type: 'x', text: 'y'.repeat(50) })), says('Done.'), { type: 'ai-title', aiTitle: 'Last title' }]);
    expect(readTranscript(f, 2000)).toMatchObject({ folder: '/work/bikes', title: 'Last title', said: 'Done.' });
  });
  it('finds the folder behind a very long first message', () => {
    const f = transcript('a', [{ type: 'mode' }, { type: 'user', message: { content: 'y'.repeat(9000) }, cwd: '/work/bikes' }, says('Done.')]);
    expect(readTranscript(f, 1000)).toMatchObject({ folder: '/work/bikes', said: 'Done.' });
  });
  it('reads further back when one long line fills the end', () => {
    const f = transcript('a', [{ type: 'user', cwd: '/work/bikes' }, says('Before.'), { type: 'x', text: 'y'.repeat(5000) }]);
    expect(readTranscript(f, 1000).said).toBe('Before.');
  });
});

describe('what the watch window shows', () => {
  type F = { kind: string; text: string; command: string; output: string; failed: boolean; open: boolean };
  const done = (id: string, content: unknown, is_error = false): object => ({ type: 'user', message: { content: [{ type: 'tool_result', tool_use_id: id, content, is_error }] } });
  it('lists words and steps in order, with the command and the end of its output', () => {
    const l: F[] = feedOf([{ type: 'user', message: { content: 'Go <system-reminder>secret</system-reminder>' } }, says('On it.'), uses('1', 'Bash', { command: 'npm test' }), done('1', [{ type: 'text', text: Array.from({ length: 20 }, (_, i) => `line ${i}`).join('\n') }], true), uses('2', 'Bash', { command: 'npm run build' })]);
    expect(l.map((x) => [x.kind, x.text])).toEqual([['you', 'Go'], ['said', 'On it.'], ['step', 'Ran a check'], ['step', 'Ran a command']]);
    expect(l[2]).toMatchObject({ command: 'npm test', failed: true, open: false }); expect(l[2]!.output.split('\n')).toHaveLength(8); expect(l[3]).toMatchObject({ open: true });
  });
  it('counts nothing as running after a new request, and leaves out helpers', () => expect(feedOf([uses('1', 'Read', { file_path: 'a.ts' }), asks('stop'), { ...says('x'), isSidechain: true }]).map((x: F) => [x.kind, x.open])).toEqual([['step', false], ['you', undefined]]));
  const queue = (operation: string, content?: string, reason?: string): object => ({ type: 'queue-operation', operation, content, reason }), midway = (prompt: unknown, kind = 'human'): object => ({ type: 'attachment', attachment: { type: 'queued_command', commandMode: kind === 'human' ? 'prompt' : kind, origin: { kind }, prompt } });
  it.each([
    ['at once, and as waiting', [queue('enqueue', 'Wait')], [['Wait', true]]], ['once, when it was seen', [queue('enqueue', 'Wait'), queue('remove', 'Wait', 'absorbed_mid_turn'), midway('Wait')], [['Wait', false]]], ['once, when it became the next request', [queue('enqueue', 'Next'), queue('dequeue'), asks('Next')], [['Next', undefined]]],
    ['not when it was taken back', [queue('enqueue', 'No'), queue('remove', 'No', 'cancelled'), queue('enqueue', 'No'), queue('popAll')], []], ['also with only a picture', [queue('enqueue'), midway([{ type: 'image' }])], [['Sent a picture', undefined]]], ['but no message of a program', [queue('enqueue', '<task-notification>x</task-notification>'), midway('x', 'task-notification')], []],
  ])('shows what you send while it works: %s', (_, rows, is) => expect(feedOf(rows).map((x: { text: string; waits?: boolean }) => [x.text, x.waits])).toEqual(is));
  it('knows when it thinks, and what you asked last', () => { const at = '2026-01-01T00:00:00.000Z'; expect(readRows([{ type: 'last-prompt', lastPrompt: 'One' }, uses('1', 'Read', {}), midway('Two'), { type: 'last-prompt', lastPrompt: 'One' }])).toMatchObject({ thinks: false, asked: 'Two' }); expect(readRows([midway('Two'), uses('1', 'Read', {}), { ...result('1'), timestamp: at }, { type: 'last-prompt', lastPrompt: 'Three' }])).toMatchObject({ thinks: true, asked: 'Three', last: Date.parse(at) }); });
  it('keeps what you pasted whole, so it can be copied back, without the marks around it', () => {
    const rows = Array.from({ length: 300 }, (_, n) => `Row ${n}: stop the ride`).join('\n');
    transcript('long', [asks(`<pasted_content id="a1">\n${rows}\n</pasted_content id="a1">\nMake it a table.`)]);
    expect(rows.length).toBeGreaterThan(4000); expect(readFeed('long', { home })[0].text).toBe(`${rows}\nMake it a table.`);
  });
  it('reads a session by its id only', () => { transcript('abc', [says('Hi')]); expect(readFeed('abc', { home })).toHaveLength(1); expect(readFeed('../work-bikes/abc', { home })).toEqual([]); expect(readFeed('none', { home })).toEqual([]); });
});

describe('every session', () => {
  it('gives nothing when Claude Code was never used here', () => expect(readSessions({ home: join(home, 'none') })).toEqual([]));
  it('joins running sessions with their transcripts, and drops old and unused ones', () => {
    const row = { type: 'user', cwd: '/work/bikes' }; running(1, { status: 'busy' }); running(2);
    transcript('s1', [row, { type: 'ai-title', aiTitle: 'Lock' }, uses('1', 'Edit', { file_path: 'a.ts' })]); transcript('closed', [row, { type: 'ai-title', aiTitle: 'Bell' }]); transcript('unused', [row]);
    utimesSync(transcript('old', [row, { type: 'ai-title', aiTitle: 'Old' }]), 1000, 1000);
    expect(readSessions({ home, isAlive }).map((s: S) => [s.id, s.title, s.state, s.live]).sort()).toEqual([['closed', 'Bell', 'rest', false], ['s1', 'Lock', 'build', true], ['s2', 'Fix the lock', 'rest', true]]);
  });
  it('reads a transcript again when it changed', () => {
    running(1, { status: 'busy' }); const rows = [{ type: 'user', cwd: '/work/bikes' }, uses('1', 'Read', { file_path: 'a.ts' })], state = (): string => readSessions({ home, isAlive })[0].state;
    transcript('s1', rows); expect(state()).toBe('read'); transcript('s1', [...rows, uses('2', 'Edit', { file_path: 'a.ts' })]); expect(state()).toBe('build');
  });
  it('makes one tool per folder, standing where its running session is, and counting the ones that wait', () => {
    const s = (id: string, folder: string, state: string, since = 0): object => ({ id, folder, state, since, live: true });
    const t = toolsFrom([s('1', 'C:\\Work\\Bikes', 'read', 5), s('2', 'c:/work/bikes/', 'needs'), s('3', 'C:\\Work\\Alarm', 'rest')], 'win32');
    expect(t.map((x: { name: string; state: string; sessions: S[] }) => [x.name, x.state, (x as unknown as { needs: number }).needs, x.sessions.map((y) => y.id)])).toEqual([['Alarm', 'rest', 0, ['3']], ['Bikes', 'read', 1, ['2', '1']]]);
  });
  it('keeps two spellings apart where the file system does', () => expect(folderKey('/work/Bikes', 'linux')).not.toBe(folderKey('/work/bikes', 'linux')));
});

describe('the title of a session that has none yet', () => {
  it('is what was asked first, short, and never the placeholder Claude Code made up', () => {
    expect(titleOf('## Please look at the **fee** table. Then add tests.')).toBe('Please look at the fee table');
    expect(titleOf('Why is the late return fee counted twice in the ride service and the billing module?')).toBe('Why is the late return fee counted twice in the…');
    expect(titleOf('[Image #1] the button is off')).toBe('the button is off');
    expect(titleOf('Doppelgeist Draw mode: the reviewer is drawing a new diagram')).toBe('Drawing the architecture');
    expect(titleOf('')).toBe('');
    running(process.pid, { sessionId: 'a', name: 'bikes-df', nameSource: 'derived' });
    expect(runningSessions({ home })[0]).toMatchObject({ name: '' });
    running(process.pid, { sessionId: 'a', name: 'Fee work', nameSource: 'auto' });
    expect(runningSessions({ home })[0]).toMatchObject({ name: 'Fee work' });
  });
});
