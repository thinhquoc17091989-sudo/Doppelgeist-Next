import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { describe, expect, it } from 'vitest';

const code = readFileSync('public/theme.js', 'utf8'), PAGES = ['ghosts', 'watch', 'backlog', 'requirements', 'architecture'];
/** The script on a page, at an hour of the day, with what this browser keeps. */
function page(hour: number, kept: Record<string, string> = {}) {
  const at = { hour }, root = { dataset: {} as Record<string, string> }, ticks: (() => void)[] = [], window = { addEventListener: () => undefined, dispatchEvent: () => undefined } as unknown as { doppelTheme: { set: (t: string) => void; place: (n: number) => void } };
  runInNewContext(code, { window, document: { documentElement: root, head: { append: () => undefined }, createElement: () => ({}), addEventListener: () => undefined }, localStorage: { getItem: (k: string) => kept[k] ?? null, setItem: (k: string, v: string) => { kept[k] = v; }, removeItem: (k: string) => { delete kept[k]; } }, Event: class {}, Date: class { getHours() { return at.hour; } }, setInterval: (f: () => void) => ticks.push(f) });
  return { now: () => root.dataset.theme, place: () => root.dataset.place, to: window.doppelTheme.place, set: window.doppelTheme.set, later: (h: number) => { at.hour = h; for (const f of ticks) f(); } };
}

describe('day and night', () => {
  it('follows the clock until the person chooses', () => { expect([0, 5, 6, 12, 17, 18, 23].map((h) => page(h).now())).toEqual(['night', 'night', 'day', 'day', 'day', 'night', 'night']); const p = page(17); p.later(18); expect(p.now()).toBe('night'); });
  it('keeps what was chosen, and follows the clock again once the clock says the same', () => {
    const kept: Record<string, string> = {}, p = page(12, kept); p.set('night'); expect(p.now()).toBe('night'); p.later(13); expect(p.now()).toBe('night'); expect(page(9, kept).now()).toBe('night');
    p.set('day'); expect(kept).toEqual({}); p.later(20); expect(p.now()).toBe('night');
  });
  it('is read by every page before its styles', () => { for (const f of PAGES) { const s = readFileSync(`${f}.html`, 'utf8'); expect(s.indexOf('/theme.js'), f).toBeGreaterThan(0); expect(s.indexOf('/theme.js'), f).toBeLessThan(s.indexOf('rel="stylesheet"')); } });
  it('gives every colour of the day one for the night', () => {
    const s = readFileSync('src/ghosts/style.css', 'utf8'), names = (from: string): string[] => [...s.slice(s.indexOf(from)).split('}')[0]!.matchAll(/(--[\w-]+):/g)].map((m) => m[1]!), night = names(':root[data-theme="night"] { ');
    expect(names(':root { ').filter((n) => !night.includes(n))).toEqual(['--accent', '--sans']);
  });
  it('takes the colours of the place where the ghosts fight, and keeps them for the other pages', () => {
    const kept: Record<string, string> = {}, p = page(12, kept); expect(p.place()).toBe('0'); p.to(3); expect(p.place()).toBe('3'); expect(page(12, kept).place()).toBe('3'); expect(page(12, { 'doppelgeist.place': 'x' }).place()).toBe('0');
    const s = readFileSync('src/ghosts/style.css', 'utf8'); for (const t of ['day', 'night']) for (const n of [0, 1, 2, 3]) expect(s).toContain(`:root[data-theme="${t}"][data-place="${n}"] {`);
  });
});
