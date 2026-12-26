/** What hats and clothes are cut from, for all classes (outfits.ts, outfits-new.ts). */
import { cover } from './art';
import type { Brush, P } from './brush';

export type Draw = (b: Brush) => void;
export const spark = (b: Brush, a: number, c: number, col = '#fff3a0'): void => { b.line([a - 0.8, c], [a + 0.8, c], 0.34, col); b.line([a, c - 0.8], [a, c + 0.8], 0.34, col); };
export const both = (f: (x: (n: number) => number, d: number) => void): void => { for (const d of [-1, 1]) f((n) => 19 + d * n, d); };
export const hooded = (main: string, dark: string, light: string, trim: string): Draw => (b) => { b.shape([[11.6, 19.4], [11.4, 15.6], [13.4, 12.2], [17, 10.2], [20, 9.8], [24, 11], [26.4, 14.6], [26.6, 19.4], [24.6, 17.2], [22, 15.6], [19, 15], [16, 15.6], [13.4, 17.2]], main); b.poly([[22, 10.4], [24, 11], [26.4, 14.6], [26.6, 19.4], [24.6, 17.2], [23, 16]], dark); b.line([13.6, 13.4], [17, 11], 0.7, light); b.line([13.4, 17], [16, 15.4], 0.5, trim); b.line([16, 15.4], [22, 15.4], 0.5, trim); b.line([22, 15.4], [24.6, 17], 0.5, trim); };
/** What hangs on a ranger's back: a quiver, and a cloak that every tier has in its own way. */
export const cloak = (b: Brush, main: string, dark: string, feather: string, hem?: string): void => b.layer('destination-over', () => {
  for (const [a, c] of [[8.2, 9.6], [6.4, 11], [10, 8.6]] as P[]) { b.line([a, c], [a + 3.4, c + 8], 0.5, '#e3c3a5'); b.poly([[a - 1, c - 0.6], [a + 0.6, c - 1.4], [a + 1.4, c + 1.4], [a, c + 1.8]], feather); } b.shape([[6.6, 14.6], [11, 12.8], [15, 23], [11, 25]], '#8a5a30');
  if (hem) for (let k = 0; k < 8; k++) b.oval(8.6 + k * 3, 30, 1.7, 1.3, hem);
  both((X) => { b.line([X(6.4), 23], [X(9), 29.6], 0.5, dark); }); b.poly([[13, 20.4], [25, 20.4], [28.6, 25], [30, 30.4], [25, 29], [19, 30.6], [13, 29], [8, 30.4], [9.4, 25]], main);
});
export const strap = (b: Brush, c: string, buckle: string): void => { b.line([12.4, 22.6], [22.4, 28], 0.8, c); b.box(10, 25.8, 18, 1, c); b.box(17.8, 25.4, 2.4, 1.8, buckle); };
export const robe = (main: string, dark: string, light: string, trim: string, jewel: [string, string, string], more?: (b: Brush) => void): Draw => (b) => { b.layer('destination-over', () => b.poly([[12.6, 21], [25.4, 21], [28.6, 26], [30.6, 31.4], [25, 30], [19, 31.6], [13, 30], [7.4, 31.4], [9.4, 26]], dark)); cover(b, main, dark, () => { b.box(18.2, 24.6, 1.6, 4, trim); more?.(b); }); both((X) => b.shape([[X(1.2), 24.4], [X(7), 21], [X(8.6), 23.4], [X(5), 25]], light)); b.ball(19, 24.6, 1.1, 1.1, ...jewel); };
