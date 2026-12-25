/** The Hunt inside the editor: where the strip goes, and what the status bar says. */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import Module, { createRequire } from 'node:module';
import { join } from 'node:path';

const need = createRequire(import.meta.url), file = join(__dirname, '..', 'extension', 'hunt.js');
const loader = Module as unknown as { _load: (id: string, ...rest: unknown[]) => unknown }, load = loader._load;
type Layout = { orientation: number; groups: { size?: number; groups?: Layout['groups'] }[] };
type Hunt = { withHeight: (l: Layout, n: number, h: number) => Layout | null; chatGroup: (g: object) => unknown; news: (s: object, after: number, key: string) => { n: number; text: string } | null; calm: (g?: object, key?: string) => string };
let hunt: Hunt;
beforeAll(() => { loader._load = (id, ...rest) => (id === 'vscode' ? {} : load(id, ...rest)); hunt = need(file) as Hunt; });
afterAll(() => { loader._load = load; delete need.cache[file]; });

describe('the strip under a chat', () => {
  it('is low, and takes its room only from the chat above it', () => {
    // code on the left; on the right a chat with the strip below
    const l = { orientation: 0, groups: [{ size: 900 }, { size: 500, groups: [{ size: 450 }, { size: 450 }] }] };
    expect(hunt.withHeight(l, 2, 200)).toEqual({ orientation: 0, groups: [{ size: 900 }, { size: 500, groups: [{ size: 700 }, { size: 200 }] }] });
    expect(hunt.withHeight({ orientation: 1, groups: [{ size: 500 }, { size: 500 }] }, 1, 200)?.groups).toEqual([{ size: 800 }, { size: 200 }]);
  });
  it('leaves a layout alone where the group is beside and not below, or there is no room', () => {
    expect(hunt.withHeight({ orientation: 0, groups: [{ size: 500 }, { size: 500 }] }, 1, 200)).toBeNull();
    expect(hunt.withHeight({ orientation: 1, groups: [{ size: 150 }, { size: 150 }] }, 1, 200)?.groups).toEqual([{ size: 150 }, { size: 150 }]);
  });
  it('finds the group with the chat, the one in front first', () => {
    const chat = { input: { viewType: 'mainThreadWebview-claudeVSCodePanel' } }, code = { input: { uri: 'a' } };
    const a = { tabs: [code], activeTab: code }, b = { tabs: [chat], activeTab: chat }, c = { tabs: [chat, code], activeTab: code };
    expect([hunt.chatGroup({ activeTabGroup: a, all: [a, c, b] }), hunt.chatGroup({ activeTabGroup: c, all: [a, b, c] }), hunt.chatGroup({ activeTabGroup: a, all: [a] })]).toEqual([b, c, null]);
  });
});

describe('the status bar', () => {
  it('tells of new commits in this window’s folder only', () => {
    const log = [{ n: 5, tool: 'a', what: 'commit', text: 'Old' }, { n: 7, tool: 'b', what: 'commit', text: 'Other' }, { n: 8, tool: 'a', what: 'test' }];
    expect(hunt.news({ log }, 5, 'a')).toBeNull();
    expect(hunt.news({ log: [...log, { n: 9, tool: 'a', what: 'commit', text: 'Fix it' }] }, 5, 'a')).toEqual({ n: 9, text: 'Commit Strike! “Fix it”' });
    expect(hunt.news({ log }, 0, 'a')).toEqual({ n: 5, text: 'Commit Strike! “Old”' });
  });
  it('says how the quest of its tool does', () => { const game = { foe: 'Moss Golem', hp: 60, full: 200, quests: { k: { name: 'Ship it', hp: 20, max: 80 }, c: { name: 'Done', hp: 1, max: 80, chest: 5 } } }; expect([hunt.calm(game, 'k'), hunt.calm(game, 'c'), hunt.calm(game, 'x')]).toEqual(['Hunt: Ship it 25%', 'Hunt: a chest to open', 'Hunt: Moss Golem 30%']); });
  it('else says how the monster does', () => { expect([hunt.calm({ foe: 'Moss Golem', hp: 60, full: 200 }), hunt.calm({})]).toEqual(['Hunt: Moss Golem 30%', 'Hunt']); });
});
