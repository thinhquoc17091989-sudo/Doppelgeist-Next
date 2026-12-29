import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
// @ts-expect-error plain JavaScript without types
import { pinsAct } from '../dev/pins.mjs';

type Pin = { id: string; session: string; name: string; chat: string; tool: string; here: boolean; words: boolean; part: number; kind: string; text: string };
let dir = '', file = '';
beforeEach(() => { dir = mkdtempSync(join(tmpdir(), 'pins-')); file = join(dir, 'pins.json'); });
afterEach(() => rmSync(dir, { recursive: true, force: true }));
const tools = [{ name: 'Bike Share', sessions: [{ id: 's1', title: 'Late return fee' }] }];
const act = (body: object, t: object[] = tools): { pins: Pin[]; hint?: string } => pinsAct(body, { tools: t, file });
const add = (more: object = {}): { pins: Pin[]; hint?: string } => act({ op: 'add', pin: { session: 's1', kind: 'said', at: 5, part: 1, name: ' The fee\ntable ', text: 'Late by Fee', ...more } });

describe('pins', () => {
  it('keeps a pin with the words it was set on, once', () => {
    expect(act({ op: 'list' }).pins).toEqual([]); add(); add();
    expect(act({ op: 'list' }).pins).toMatchObject([{ session: 's1', name: 'The fee table', tool: 'Bike Share', chat: 'Late return fee', here: true, part: 1, text: 'Late by Fee' }]);
  });
  it('keeps pins on chosen words beside the one on all of the part', () => { add(); add({ words: true, text: 'Late' }); expect(add({ words: true, text: 'Fee' }).pins).toHaveLength(3); });
  it('can be renamed and removed, and keeps its name when that is emptied', () => {
    const [p] = add().pins as [Pin];
    expect(act({ op: 'rename', id: p.id, name: 'Fees' }).pins[0]!.name).toBe('Fees'); expect(act({ op: 'rename', id: p.id, name: '  ' }).pins[0]!.name).toBe('Fees');
    expect(act({ op: 'remove', id: p.id }).pins).toEqual([]); expect(act({ op: 'remove', id: p.id }).hint).toMatch(/gone/);
  });
  it('can still be read when its chat is no longer listed', () => { add(); expect(act({ op: 'list' }, []).pins).toMatchObject([{ here: false, chat: 'Late return fee', tool: 'Bike Share', text: 'Late by Fee' }]); });
  it('pins nothing in a chat that is not there, and takes no other kind of thing', () => {
    expect(add({ session: 'nobody' }).hint).toMatch(/gone/); expect(add({ kind: '<script>', part: 'x' }).pins).toMatchObject([{ kind: 'said', part: -1 }]);
  });
  it('never writes over a file it cannot read', () => { writeFileSync(file, '{'); expect(() => add()).toThrow(); expect(readFileSync(file, 'utf8')).toBe('{'); });
});
