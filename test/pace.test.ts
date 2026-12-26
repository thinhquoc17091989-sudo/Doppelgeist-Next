import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
// @ts-expect-error plain JS module
import { countWork, XP } from '../dev/hunt.mjs';
import { bounty, canForge, foeAt, forgeCost, forgeMost, goldFor, levelOf, might, NEED, perAttack, SLOTS, strikeDamage, WISE } from '../src/ghosts/hunt/rules';

const DAY = 28800, STEP = 600;
/** Someone who buys whatever they can: the day each weapon comes, and what is left of the gold. `seen` is the part of an eight-hour day in which a session works, for only then is there a fight. */
function play(xpADay: number, seen: number, wisdom: number, days = 60): { day: number[]; gold: number[]; level: number[] } {
  let gold = 0, m = 0, hp = foeAt(0).hp, xp = 0, wise = 0; const g = { w: 0, h: 0, a: 0, f: 0 }, day: number[] = [], left: number[] = [], level: number[] = [];
  for (let d = 1; d <= days; d++) {
    for (let t = 0; t < DAY; t += STEP) {
      xp += (xpADay * STEP) / DAY; if (t === DAY / 2) wise += wisdom; const n = levelOf(xp).level;
      let hit = (perAttack(g, 0, foeAt(m).ac, 1) * might(n, g) * 1.25 * STEP * seen) / 6 + (t % 5400 ? 0 : strikeDamage(g, 0, might(n, g), foeAt(m).hp));
      while (hit > 0) { const x = Math.min(hit, hp), all = foeAt(m).hp; gold += goldFor(x, all); hp -= x; hit -= x; if (hp <= 0) { gold += bounty(all); hp = foeAt(++m).hp; } }
      for (let more = true; more;) {
        more = false; for (const [s, , , costs] of SLOTS) { const k = g[s] + 1, c = costs[k - 1]; if (c && n >= NEED[k]! && gold >= c && wise >= WISE[s][k]!) { gold -= c; wise -= WISE[s][k]!; g[s] = k; more = true; if (s === 'w') day[k] = d; } }
        if (canForge(g.w, n, wise) && g.f < forgeMost(n) && gold >= forgeCost(g.f)) { gold -= forgeCost(g.f); g.f++; more = true; }
      }
    }
    left[d] = gold; level[d] = levelOf(xp).level;
  }
  return { day, gold: left, level };
}

describe('how fast it goes', () => {
  it('leaves something to reach for after a morning of hard work, and after weeks', () => {
    const busy = play(180, 0.75, 3.5), calm = play(50, 0.15, 1.5); if (process.env.SHOW) console.log(busy.day, busy.gold[1], busy.gold[30], busy.level[30], calm.day);
    expect(busy.day[2]).toBeLessThanOrEqual(2); expect(busy.gold[1]).toBeLessThan(3000); // A first good weapon soon, but no heap of gold
    expect(busy.day[4]).toBeGreaterThanOrEqual(2); expect(busy.level[1]).toBeGreaterThanOrEqual(5); expect(busy.level[30]).toBeLessThan(32); expect(busy.level[30]).toBeGreaterThan(calm.level[30]! + 5); expect(busy.day[6]).toBeGreaterThan(20); expect(busy.day[6]).toBeLessThan(60); expect(calm.day[4]!).toBeLessThan(14); expect(busy.gold[30]).toBeLessThan(SLOTS[0]![3][5]! * 2);
  });
  it('is less than twice as fast for three times the fighting with the same results', () => { const some = play(100, 0.35, 2.5), all = play(100, 1, 2.5); if (process.env.SHOW) console.log(some.day, all.day); expect(all.day[6]!).toBeGreaterThan(some.day[6]! / 2); });
});

describe('the XP of a day', () => {
  let home = ''; beforeEach(() => { home = mkdtempSync(join(tmpdir(), 'pace-')); }); afterEach(() => rmSync(home, { recursive: true, force: true }));
  it('has no limit, and a result or a commit is worth ten checks', () => {
    const dir = join(home, 'projects', 'shop'), file = join(home, 'hunt.json'), tools = [{ key: 'shop', folder: home, sessions: [{ id: 's1', title: 'Cart' }] }]; mkdirSync(dir, { recursive: true }); let text = '';
    for (let k = 0; k < 200; k++) for (const [type, x] of [['assistant', { type: 'tool_use', id: `t${k}`, name: 'Bash', input: { command: 'sed -i s/a/b/ cart.ts && npx vitest run' } }], ['user', { type: 'tool_result', tool_use_id: `t${k}`, content: 'ok' }]]) text += `${JSON.stringify({ type, message: { content: [x] } })}\n`;
    writeFileSync(file, JSON.stringify({ since: 1 })); writeFileSync(join(dir, 's1.jsonl'), text); expect(countWork({ tools, home, file }).held.shop).toBe(200); expect([XP.works, XP.commit, XP.test, XP.edit]).toEqual([10, 10, 1, 1]);
  });
});
