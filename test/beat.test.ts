import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { beat } from '../src/ghosts/beat';

afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });
describe('the small animations', () => {
  it('are held still and moved on by the time that passed, and only ours', () => {
    let now = 5000; vi.spyOn(performance, 'now').mockImplementation(() => now);
    const one = (animationName: string) => { const a = { animationName, playState: 'running', currentTime: 100, pause: () => { a.playState = 'paused'; } }; return a; }, hop = one('hop'), other = one('appear'), page = { hidden: false, getAnimations: () => [hop, other] };
    vi.stubGlobal('document', page); beat(); expect([hop.playState, other.playState]).toEqual(['paused', 'running']); now += 50; beat(); now += 70; beat(); expect([hop.currentTime, other.currentTime]).toEqual([220, 100]);
    page.hidden = true; now += 50; beat(); expect(hop.currentTime).toBe(220);
  });
  it('covers every animation of a card that never ends', () => {
    const code = readFileSync('src/ghosts/beat.ts', 'utf8'), css = ['style', 'watch'].map((f) => readFileSync(`src/ghosts/${f}.css`, 'utf8')).join(''), names = [...css.matchAll(/([a-z]+) [\d.]+s (?:[a-z-]+(?:\([^)]*\))? )*infinite/g)].map((m) => m[1]!); expect([...new Set(names)].sort()).toEqual(['blink', 'bob', 'float', 'frame', 'hop', 'road']); for (const n of names) expect(code).toContain(`'${n}'`);
  });
});
