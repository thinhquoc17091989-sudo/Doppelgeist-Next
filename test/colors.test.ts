/** A project's names in the chat's colours: the file (dev/colors.mjs), what is found in a text (src/ghosts/colors.ts), and how it is set up. */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
// @ts-expect-error plain JavaScript without types
import { colorsOf, colorsStamp } from '../dev/colors.mjs';
// @ts-expect-error plain JavaScript without types
import { ghostsApi } from '../dev/ghosts.mjs';
import { marks, namer } from '../src/ghosts/colors';
import { fitting, NAME_COLORS } from '../src/ghosts/slash';

let at = '';
beforeEach(() => { at = mkdtempSync(join(tmpdir(), 'dg-colors-')); mkdirSync(join(at, '.doppel')); });
afterEach(() => rmSync(at, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }));
const write = (o: unknown): void => writeFileSync(join(at, '.doppel', 'colors.json'), typeof o === 'string' ? o : JSON.stringify(o));
const signal = { color: '#D1540B', names: ['Lock_stState'], match: ['Can_*'] }, setting = { color: '#997604', names: [], match: ['*_C'] };

describe('the file a project keeps', () => {
  it('is read with each kind that has a colour, without the patterns that would take every word', () => {
    write({ Signal: { ...signal, match: ['Can_*', '*', '??'] }, Setting: setting, Broken: { color: 'red', names: ['x_1'] }, Also: null });
    expect(colorsOf(at)).toEqual({ kinds: [{ name: 'Signal', ...signal }, { name: 'Setting', ...setting }] });
    expect(colorsStamp(at)).not.toBe('');
  });
  it('says why nothing is coloured, and nothing at all without a file', () => {
    expect(colorsOf(at)).toEqual({ kinds: [] }); expect(colorsStamp(at)).toBe('');
    write('{ not json'); expect(colorsOf(at).hint).toMatch(/not valid JSON/);
    write([1]); expect(colorsOf(at).hint).toMatch(/no kind/);
  });
  it('is given only for a session the page knows', async () => {
    let got: Record<string, unknown> = {};
    await ghostsApi({ url: '/api/ghosts/colors', method: 'POST', headers: { host: '127.0.0.1:1' } }, { root: at, readBody: async () => '{"id":"nobody"}', send: (_: number, b: Record<string, unknown>) => { got = b; }, options: { home: join(at, 'no-claude'), file: join(at, 'ghosts.json') } });
    expect(got).toMatchObject({ ok: false });
  });
});

describe('the names in a text', () => {
  const kindOf = namer([{ name: 'Signal', ...signal }, { name: 'Setting', ...setting }]);
  const found = (text: string): string[] => (marks(text, kindOf) ?? []).flatMap((m) => (m.kind ? [`${m.text}:${m.kind.name}`] : []));
  it('takes whole words with their case, listed ones before patterns', () => {
    expect(found('Lock_stState, Can_Speed and Max_C; not lock_ststate, xCan_Speed or Max_Cx.')).toEqual(['Lock_stState:Signal', 'Can_Speed:Signal', 'Max_C:Setting']);
    expect(namer([{ name: 'A', color: '#000', names: [], match: ['Can_*'] }, { name: 'B', color: '#111', names: ['Can_Speed'], match: [] }])('Can_Speed')?.name).toBe('B');
  });
  it('keeps the text as it is, and leaves alone one without names', () => {
    const text = 'Set Max_C = 5 (see Can_Speed).'; expect(marks(text, kindOf)!.map((m) => m.text).join('')).toBe(text);
    expect(marks('nothing here', kindOf)).toBeNull();
  });
});

describe('setting it up from a chat', () => {
  it('is in the menu behind “/”, and writes the request out with the file’s shape', () => {
    expect(fitting([NAME_COLORS], '/col')).toEqual([NAME_COLORS]);
    expect(NAME_COLORS.text).toContain('.doppel/colors.json');
    const example = /("CAN signal": \{[^}]+\})/.exec(NAME_COLORS.text!)![1]!; write(`{ ${example} }`); expect(colorsOf(at).kinds).toHaveLength(1);
  });
});
