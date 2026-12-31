/** The places the ghosts fight and camp in: the sky with its sun or moon, the hills, and the trees with the ground. */
import { el } from '../common';
import { ell } from './brush';

export const ZONES: [string, string, string, string][] = [['#1f2b4a', '#2f5a52', '#3f7a52', '#6a4f38'], ['#1b1730', '#33285a', '#46367a', '#3a3350'], ['#2a2140', '#4a3f66', '#55606a', '#4a4438'], ['#3a1a28', '#7a2f2f', '#a8503a', '#3f2a2a']];
/** The same places by day: clear morning, bright crystals, pale mist, and a warm evening on the fire hills. */
export const DAYS: typeof ZONES = [['#cbe6ea', '#b7d3ae', '#7fb07a', '#dcc89d'], ['#d3e4ea', '#dcc6c4', '#8cc3c6', '#dfcfb6'], ['#dbe3dc', '#c6cbb9', '#98a48e', '#d6cab0'], ['#fbd9b0', '#ecbd96', '#cf9068', '#dfb98f']];
/** By day everything pales towards the colour of the page around it: the sky at the horizon, the far hills, the name plates. */
export const HAZE = '#fbf3e2';

/** The picture: its whole size, how far the field of the game is in from its corner, where the ground begins, and the width of that field. `small` is the strip under a chat. */
export type View = { wide: number; deep: number; ox: number; oy: number; floor: number; w: number; small: boolean };

/** Returns a painter of a place. It keeps what never moves until the place, the time of day or the size changes. */
export function scenery(): (g: CanvasRenderingContext2D, zone: number, sun: boolean, view: View, clock: number, behind: () => void) => void {
  let kept = '', sheets: [HTMLCanvasElement, HTMLCanvasElement, HTMLCanvasElement] | undefined;
  return (g, zone, sun, view, clock, behind) => {
    const { wide: WIDE, ox: OX, oy: OY, floor: FLOOR, w: W, small } = view, F = FLOOR, L = -OX, top = -OY, span = WIDE, [back, hills, front] = still(zone, sun, view),
      rect = (x: number, y: number, w: number, h: number, c: string): void => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); }, lay = (c: HTMLCanvasElement): void => g.drawImage(c, L, top);
    lay(back);
    if (sun) for (let i = 0; i < span / 150; i++) { const x = L + ((i * 190 + clock * 2.5) % (span + 120)) - 60, y = 26 + ((i * 47) % 78) - ((i * 37) % 100) * 0.007 * OY; for (const [a, b, w] of [[0, 0, 34], [-14, 4, 22], [16, 5, 24], [4, -7, 18]] as const) ell(g, x + a, y + b, w, 8, 'rgba(255,255,255,.75)'); }
    else for (let i = 0; i < span / 10.7; i++) rect(L + ((i * i * 41 + i * 97) % span), top + ((i * 53) % Math.round(F * 0.65 - top)), 1, 1, i % 9 === Math.floor(clock * 3) % 9 ? '#fff' : '#8a84b8');
    const mx = small ? W * 0.66 : W - 80, moon = small ? 13 : 22; if (sun) ell(g, mx, small ? 24 : 50, moon * 1.45, moon * 1.45, 'rgba(255,244,214,.6)'); ell(g, mx, small ? 24 : 50, moon, moon, sun ? (zone === 3 ? '#f9ad72' : '#ffdc8c') : zone === 3 ? '#ff9a5a' : '#f6ecc4'); ell(g, mx - (small ? 4 : 8), small ? 20 : 44, moon / 4.4, moon / 5.5, 'rgba(0,0,0,.08)');
    lay(hills); behind(); lay(front);
  };
  /** What never moves, drawn once for a place, a time of day and a size: the sky, the hills, and the trees with the ground. */
  function still(zone: number, sun: boolean, { wide: WIDE, deep: DEEP, ox: OX, oy: OY, floor: FLOOR, small }: View): [HTMLCanvasElement, HTMLCanvasElement, HTMLCanvasElement] {
    const key = [zone, sun, WIDE, DEEP, OX, OY, FLOOR].join(); if (sheets && key === kept) return sheets;
    const [sky, far, near, ground] = (sun ? DAYS : ZONES)[zone]!, low = small ? 0.55 : 1, F = FLOOR, L = -OX, R = WIDE - OX, top = -OY, end = DEEP - OY, span = R - L; // The strip has little sky, so its hills are lower
    const sheet = (draw: (c: CanvasRenderingContext2D, rect: (x: number, y: number, w: number, h: number, c: string) => void) => void): HTMLCanvasElement => { const s = el('canvas') as HTMLCanvasElement; s.width = WIDE; s.height = DEEP; const c = s.getContext('2d')!; c.translate(OX, OY); draw(c, (x, y, w, h, q) => { c.fillStyle = q; c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); }); return s; };
    const each = (gap: number, wide: number, f: (i: number, x: number) => void): void => { for (let i = Math.floor((L - wide) / gap); i * gap < R + wide; i++) f(Math.abs(i), i * gap); };
    const back = sheet((_, rect) => { rect(L, top, span, end - top, sky); if (sun) for (let i = 1; i < 12; i++) rect(L, top + ((F - top) * i) / 12, span, (F - top) / 12 + 1, `color-mix(in srgb, ${HAZE} ${Math.round((100 * i) / 11)}%, ${sky})`); });
    const hills = sheet((c) => { if (sun) each(150, 160, (i, x) => ell(c, x + 40, F, 120, (92 + ((i * 53) % 34)) * low, `color-mix(in srgb, ${HAZE} 62%, ${far})`)); each(100, 80, (i, x) => ell(c, x, F, 80, (60 + ((i * 37) % 40)) * low, far)); });
    const front = sheet((c, rect) => {
      each(86, 110, (i, at) => {
        const x = at + 20, h = (60 + ((i * 29) % 50)) * (small ? 0.75 : 1);
        if (zone === 0) { for (let j = 0; j < 4; j++) for (let k = 0; k < 14; k++) rect(x - k * (1 + j * 0.4), F - h + j * 16 + k, k * (2 + j * 0.8) + 2, 1, near); rect(x - 2, F - 18, 6, 24, '#4a382c'); }
        else if (zone === 1) { for (let k = 0; k < h * 0.6; k++) rect(x - k / 6, F - h * 0.6 + k, k / 3 + 2, 1, i % 2 ? (sun ? near : '#6fd8e8') : sun ? '#c4a6cd' : '#b98bff'); }
        else if (zone === 2) { ell(c, x, F - 10, 11, 12, near); rect(x - 11, F - 10, 23, 16, near); rect(x - 2, F - 16, 4, 14, far); rect(x - 6, F - 12, 12, 3, far); }
        else { for (let k = 0; k < h; k++) rect(x - k * 0.7, F - h + k, k * 1.4 + 4, 1, near); rect(x - 2, F - h - 2, 8, 6, '#ffb02e'); }
      });
      rect(L, F, span, end - F, ground); rect(L, F, span, 5, zone === 0 ? (sun ? '#9cc48b' : '#6cc256') : far); for (let i = 0; i < span / 4; i++) rect(L + ((i * i * 31 + i * 83) % span), F + 8 + ((i * 47) % (end - F - 8)), 3, 2, sun ? 'rgba(110,80,40,.16)' : 'rgba(0,0,0,.18)');
    });
    kept = key; return (sheets = [back, hills, front]);
  }
}
