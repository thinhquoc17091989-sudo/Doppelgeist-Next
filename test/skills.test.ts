/** Skills in the chat: the list behind “/”, and what a used one looks like afterwards. */
import { describe, expect, it } from 'vitest';
import { resolve } from 'node:path';
// @ts-expect-error plain JavaScript without types
import { commandsOf, listOf } from '../dev/skills.mjs';
// @ts-expect-error plain JavaScript without types
import { say } from '../dev/chat.mjs';
// @ts-expect-error plain JavaScript without types
import { feedOf } from '../dev/sessions.mjs';
import { fitting, type Command } from '../src/ghosts/slash.ts';

const claude = [process.execPath, resolve('test/fake-claude.mjs')], folder = resolve('test');
const user = (content: string, more = {}) => ({ type: 'user', message: { content }, ...more });

it('lists what Claude Code offers, the project’s own first, without what only a terminal can do', async () => {
  expect(await commandsOf(folder, { claude })).toEqual({ commands: [{ name: 'deploy', about: 'Puts it live', hint: '[place]', from: 'This project' }, { name: 'compact', about: 'Shorter', hint: '', from: 'Claude Code' }] });
  expect(listOf(undefined)).toEqual([]); expect(listOf([{ name: 'x', source: 'other' }])[0].from).toBe('Plugin');
});
it('says why there is no list', async () => { expect((await commandsOf(resolve('test/none'), { claude })).hint).toMatch(/is gone/); expect((await commandsOf(resolve('src'), { claude: [null] })).hint).toMatch(/not found/); expect((await commandsOf(resolve('src'), { claude: [process.execPath, '-e', '0', '--'] })).hint).toMatch(/still type/); });

describe('what fits', () => {
  const c = (name: string, about = ''): Command => ({ name, about, hint: '', from: '' }), all = [c('code-review'), c('review-all'), c('review'), c('tidy', 'Cleans before a review')], names = (t: string) => fitting(all, t)?.map((x) => x.name);
  it.each([['/', ['code-review', 'review-all', 'review', 'tidy']], ['/review', ['review', 'review-all', 'code-review', 'tidy']], ['/TI', ['tidy']], ['/zz', []]])('%s', (typed, is) => expect(names(typed)).toEqual(is));
  it.each(['', 'a /b', '/review now', '/src/a.ts', '/a\nb'])('%j is no command', (t) => expect(names(t)).toBeUndefined());
});

describe('in the chat', () => {
  it('shows a message read in the middle of a turn, also one sent from here, and not one of another program', () => { const mid = (more = {}) => ({ type: 'attachment', timestamp: '2026-01-01T00:00:00Z', attachment: { type: 'queued_command', commandMode: 'prompt', prompt: [{ type: 'text', text: 'and this' }], ...more } }); expect(feedOf([mid()])).toMatchObject([{ kind: 'you', text: 'and this' }]); expect(feedOf([mid({ origin: { kind: 'coordinator' } })])).toEqual([]); });
  const NAME = '<command-message>deploy</command-message>\n<command-name>/deploy</command-name>\n<command-args>test place</command-args>';
  it('shows a used skill the way it was typed, once, and not what Claude Code added to it', () => expect(feedOf([{ type: 'queue-operation', operation: 'enqueue', content: '/deploy test place' }, user(NAME), user('Long text of the skill', { isMeta: true })])).toMatchObject([{ kind: 'you', text: '/deploy test place' }]));
  it('shows what a command answered', () => { const said = (content: string) => ({ type: 'system', subtype: 'local_command', content: `<local-command-stdout>${content}</local-command-stdout>` }); expect(feedOf([user('<command-name>/context</command-name><command-args></command-args>'), said('\u001b[1m28k\u001b[22m used'), said('(no content)')])).toMatchObject([{ text: '/context' }, { kind: 'said', text: '28k used' }]); });
  it('does not let a chat go on under another id', () => { expect(say({ folder, text: '/clear' }, { claude }).hint).toMatch(/new session/); });
});
