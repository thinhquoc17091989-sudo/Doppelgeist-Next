/** The pixel drawings of the charms, and the chest they come from. */
import { brush, INKLINE, type Brush, type Ctx } from './brush';
import type { CharmKey } from './quest';

const DRAW: Record<CharmKey, (b: Brush) => void> = {
  lantern: (b) => { b.line([5.6, 4.4], [10.4, 4.4], 1, '#8f6212'); b.oval(8, 3, 1.6, 1.4, '#8f6212'); b.shape([[4.6, 5.6], [11.4, 5.6], [12, 13], [4, 13]], '#c08a3a'); b.oval(8, 9.4, 2.4, 2.9, '#ffe680'); b.oval(8, 9.8, 1.2, 1.6, '#fff'); },
  quill: (b) => { b.shape([[3, 13.4], [6, 8], [11, 3], [13.4, 2.6], [12.6, 6], [8, 10.6]], '#ffd36b'); b.line([3, 13.4], [12, 4], 0.6, '#8f6212'); b.line([7, 8.6], [8.4, 9], 0.4, '#b8860f'); b.line([9, 6.4], [10.8, 7], 0.4, '#b8860f'); },
  hourglass: (b) => { b.shape([[4, 3], [12, 3], [8.6, 8], [12, 13], [4, 13], [7.4, 8]], '#d5f0ff'); b.poly([[5.6, 4.6], [10.4, 4.6], [8, 7.6]], '#e8a94a'); b.poly([[5, 12.6], [11, 12.6], [8, 9.6]], '#e8a94a'); b.box(3.4, 2, 9.2, 1.2, '#8f6212'); b.box(3.4, 12.8, 9.2, 1.2, '#8f6212'); },
  tooth: (b) => { b.shape([[4.6, 3.6], [11, 3], [11.6, 7], [8.6, 13.6], [6, 9]], '#fff3dc'); b.line([6.4, 5], [8.4, 11], 0.6, '#d8c39a'); b.box(4.4, 2.6, 7, 1.8, '#a82c33'); b.box(7.4, 2.8, 1.2, 1.2, '#ffd36b'); },
  coin: (b) => { b.ball(8, 8, 5.2, 5.2, '#b8860f', '#f2bb35', '#fff3c4'); b.poly([[8, 5], [10.4, 8], [8, 11], [5.6, 8]], '#8f6212'); b.poly([[8, 6.2], [9.4, 8], [8, 9.8], [6.6, 8]], '#ffe680'); },
  anvil: (b) => { b.shape([[2.6, 5], [13.4, 5], [11, 8], [9.6, 8.4], [10.6, 12.6], [5.4, 12.6], [6.4, 8.4], [4.6, 8]], '#8693ad'); b.box(3.6, 5.2, 8.6, 0.8, '#e8eefc'); b.box(5.8, 11.6, 4.4, 0.8, '#59627a'); },
  key: (b) => { b.line([8, 7], [8, 13.4], 1.4, '#ece8f4'); b.line([8, 11], [10.6, 11], 1.2, '#ece8f4'); b.line([8, 13], [10.6, 13], 1.2, '#ece8f4'); b.ball(8, 5, 2.8, 2.6, '#b9b2cc', '#ece8f4', '#fff'); b.box(6.6, 4.4, 1, 1.2, INKLINE); b.box(8.6, 4.4, 1, 1.2, INKLINE); },
  crystal: (b) => { b.shape([[8, 1.8], [11.6, 6], [10.4, 12], [8, 14.2], [5.6, 12], [4.4, 6]], '#7fd0f5'); b.poly([[8, 1.8], [8, 14.2], [5.6, 12], [4.4, 6]], '#c4ecff'); b.line([7, 5], [6.6, 10], 0.6, '#fff'); },
};
const cache = new Map<CharmKey, string>();
/** A charm as an image address. */
export function charmSign(key: CharmKey): string {
  const old = cache.get(key); if (old) return old;
  const c = document.createElement('canvas'); c.width = c.height = 48; DRAW[key](brush(c.getContext('2d')!, 3)); const url = c.toDataURL(); cache.set(key, url); return url;
}
/** The chest a quest leaves, standing at x, y. */
export function chest(g: Ctx, x: number, y: number, clock: number): void {
  const rect = (a: number, b: number, w: number, h: number, c: string): void => { g.fillStyle = c; g.fillRect(Math.round(x + a), Math.round(y + b), w, h); };
  rect(-32, 0, 64, 4, 'rgba(0,0,0,.3)'); rect(-26, -34, 52, 36, INKLINE); rect(-23, -18, 46, 17, '#a9743a'); rect(-23, -31, 46, 11, '#c08a4a'); rect(-23, -29, 46, 2, '#e0b070'); rect(-23, -20, 46, 3, '#ffd36b'); for (const a of [-19, 14]) rect(a, -31, 5, 30, '#8f6212'); rect(-5, -23, 10, 10, INKLINE); rect(-3, -21, 6, 6, '#ffe680');
  for (let k = 0; k < 7; k++) rect(-24 + k * 8, -40 - ((clock * 26 + k * 13) % 26), 3, 3, k % 2 ? '#ffd36b' : '#fff3c4');
}
