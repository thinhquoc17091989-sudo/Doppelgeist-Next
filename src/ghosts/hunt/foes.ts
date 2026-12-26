/**
 * The monsters of the Hunt, drawn at the same pixel size as the field behind them. Shapes are placed on a
 * 42 by 42 grid and filled at `s` pixels a cell (3, or 4 for a boss), so edges and details stay one pixel fine.
 */
import { brush, INKLINE, outline, type Brush, type P } from './brush';
import { MORE } from './foes-more';
import { NEWER } from './foes-new';

const DRAW: ((b: Brush, f: number) => void)[] = [
  // Slime
  (b, f) => {
    b.oval(20, 37.5, 17 + f, 2.5, '#2c8a52');
    b.ball(20, 30 + f, 15 + f, 10 - f, '#2f9a5c', '#4cc47c', '#8ff0b0');
    b.oval(21, 33 + f, 10, 5 - f * 0.5, '#5fd68c');
    for (const [cx, cy, r] of [[29, 29, 1.6], [31, 34, 0.9], [10, 34, 1.1], [26, 24, 0.8]] as [number, number, number][]) { b.oval(cx, cy + f, r, r, '#9af5bc'); b.oval(cx + 0.2, cy + f + 0.2, r * 0.55, r * 0.55, '#4cc47c'); }
    b.line([10, 25 + f], [14, 22.5 + f], 1, '#e2ffec'); b.box(9, 27 + f, 1, 1, '#e2ffec');
    b.eye(15, 28.5 + f, 2.1, '#fff'); b.eye(24, 28.5 + f, 2.1, '#fff');
    b.poly([[16, 33 + f], [24, 33 + f], [22, 36 + f], [18, 36 + f]], '#14452f');
    b.box(17, 33 + f, 1.4, 1.2, '#e2ffec'); b.box(21.6, 33 + f, 1.4, 1.2, '#e2ffec'); b.oval(20, 35.4 + f, 1.8, 0.7, '#ff8fa3');
    b.ball(35, 36 - f, 2.4, 2, '#2f9a5c', '#4cc47c', '#8ff0b0');
  },
  // Bat
  (b, f) => {
    const lift = f ? 5 : 0;
    for (const d of [-1, 1]) {
      const X = (n: number): number => 20 + d * n;
      const wing: P[] = [[X(5), 18], [X(12), 10 + lift], [X(21), 9 + lift * 1.6], [X(20), 20 + lift], [X(17), 19 + lift * 0.7], [X(15), 25 + lift * 0.6], [X(12), 22 + lift * 0.3], [X(9), 27], [X(6), 24]];
      b.poly(wing, '#55398a');
      for (const tip of [[21, 9 + lift * 1.6], [20, 20 + lift], [15, 25 + lift * 0.6], [9, 27]] as P[]) b.line([X(12), 11 + lift], [X(tip[0]), tip[1]], 0.5, '#8b68c8');
      b.line([X(5), 18], [X(12), 10.5 + lift], 1.2, '#8b68c8'); b.line([X(12), 10.5 + lift], [X(20.5), 9.3 + lift * 1.6], 0.9, '#8b68c8');
      b.line([X(12), 10 + lift], [X(12.5), 7.5 + lift], 0.6, '#f3e4c4');
      b.poly([[X(2), 16], [X(8), 7], [X(8.5), 18]], '#6a4a9a'); b.poly([[X(3.5), 15], [X(7), 10], [X(7), 17]], '#ff8fa3');
      b.line([X(3), 30], [X(3.5), 33.5], 0.9, '#55398a'); for (const t of [2.4, 4, 5]) b.line([X(3.5), 33], [X(t), 35], 0.4, '#f3e4c4');
    }
    b.ball(20, 22, 8, 9.5, '#5d3f96', '#7d5bbd', '#a98ae0');
    b.oval(20, 27, 4.6, 4, '#c3a8ee'); b.grain(15, 22, 10, 10, 26, '#6a4a9a');
    for (const d of [-1, 1]) { b.eye(20 + d * 3.6, 19.5, 1.8, '#ff5a4a'); b.line([20 + d * 1.6, 17.6], [20 + d * 5.8, 15.6], 0.7, INKLINE); }
    b.oval(20, 22.5, 1.1, 0.8, '#3a2860');
    b.poly([[16.5, 24.5], [23.5, 24.5], [22, 27.5], [18, 27.5]], '#2a1736'); for (const a of [17, 21.6]) b.poly([[a, 24.5], [a + 1.4, 24.5], [a + 0.7, 27.8]], '#fff');
  },
  // Shroom
  (b, f) => {
    for (const [a, d] of [[12, -1], [28, 1]] as P[]) b.ball(a + d, 37.5, 3.6, 2.4, '#c9ac7c', '#e4cfa0', '#f3e4c4');
    b.ball(20, 30, 9.5, 9, '#d4bb8e', '#f0dfba', '#fff6dc');
    b.ball(20, 18 + f, 17.5, 10.5, '#a82c33', '#d8433f', '#ff7a6a');
    b.box(3, 22 + f, 34, 3.4, '#a82c33'); b.box(4, 25 + f, 32, 1.2, '#e8d2a6');
    for (let a = 6; a < 35; a += 2) b.line([a, 25.2 + f], [a + (20 - a) * 0.08, 26.4 + f], 0.34, '#a98a5c');
    for (const [cx, cy, rx, ry] of [[11, 14, 3.2, 2.8], [24, 11.5, 4, 3.2], [32, 19, 2.3, 2], [17, 20.5, 1.6, 1.3], [6, 20.5, 1.4, 1.2], [18, 9, 1.2, 0.9]] as [number, number, number, number][]) { b.oval(cx, cy + f, rx, ry, '#f3d9d0'); b.oval(cx - 0.4, cy + f - 0.4, rx * 0.8, ry * 0.75, '#fff'); }
    for (const d of [-1, 1]) { b.eye(20 + d * 4, 30, 1.9, '#ffe680'); b.line([20 + d * 1.8, 28], [20 + d * 6.4, 26.8], 0.8, '#75502c'); b.oval(20 + d * 6.6, 33, 1.3, 0.8, '#ffab9c'); }
    b.poly([[16.5, 34], [23.5, 34], [22, 36.5], [18, 36.5]], '#5a3a1e'); b.box(17.6, 34, 1.1, 1.1, '#fff'); b.box(21.3, 34, 1.1, 1.1, '#fff');
    for (const [a, c] of [[1.5, 12], [38, 9], [35.5, 4]] as P[]) b.oval(a, c - f * 2, 0.7, 0.7, '#e8ffb0');
  },
  // Skeleton
  (b, f) => {
    const bone = '#ece8f4', shade = '#b9b2cc';
    const limb = (a: P, c: P, w = 1.6): void => { b.line(a, c, w + 0.7, INKLINE); b.line(a, c, w, shade); b.line([a[0] - 0.3, a[1]], [c[0] - 0.3, c[1]], w * 0.5, bone); b.oval(a[0], a[1], w * 0.65, w * 0.65, bone); b.oval(c[0], c[1], w * 0.65, w * 0.65, bone); };
    b.line([20, 21 + f], [20, 33], 2, shade); for (let y = 23; y < 33; y += 2) b.box(19, y, 2, 0.8, bone);
    for (const [y, w] of [[24.5, 8], [27.5, 7.4], [30.3, 5.8]] as P[]) for (const d of [-1, 1]) { b.line([20, y], [20 + d * w * 0.75, y - 0.7], 1.1, bone); b.line([20 + d * w * 0.75, y - 0.7], [20 + d * w, y + 1], 0.9, shade); }
    b.poly([[14, 32], [26, 32], [23, 35.5], [17, 35.5]], bone); b.oval(17.5, 33.2, 1.2, 0.8, INKLINE); b.oval(22.5, 33.2, 1.2, 0.8, INKLINE);
    for (const d of [-1, 1]) { limb([20 + d * 3, 35], [20 + d * 4.5, 39]); b.box(20 + d * 4.5 - 2, 39, 4, 1.3, bone); }
    limb([13, 23.5], [8, 27]); limb([8, 27], [5.5, 22 + f]);
    limb([27, 23.5], [32, 27.5]); limb([32, 27.5], [33.5, 33 - f]);
    // the old sword in the raised hand
    b.line([5, 21 + f], [2, 7 + f], 2.6, INKLINE); b.line([5, 21 + f], [2, 7 + f], 1.9, '#aebad0'); b.line([4.4, 20 + f], [1.8, 8 + f], 0.5, '#e8eefc'); b.line([2, 22 + f], [8.5, 20.5 + f], 1.2, '#8a6a34'); b.oval(3.4, 13 + f, 0.6, 0.9, '#9a6a3c');
    // a round shield on the other arm
    b.ball(34, 30 - f, 5, 5.5, '#5f4326', '#8a6434', '#b98f55'); b.oval(34, 30 - f, 1.7, 1.9, '#cfd8ea'); for (const [dx, dy] of [[0, -4], [0, 4], [-3.6, 0], [3.6, 0]] as P[]) b.box(34 + dx - 0.4, 30 - f + dy - 0.4, 0.9, 0.9, '#cfd8ea');
    b.ball(20, 13 + f, 10, 9, shade, bone, '#fff');
    b.box(14.5, 19 + f, 11, 4.5, bone); b.box(14.5, 21.4 + f, 11, 0.5, INKLINE); for (let a = 16; a < 25; a += 1.8) b.box(a, 20.2 + f, 0.45, 2.8, INKLINE);
    for (const d of [-1, 1]) { b.oval(20 + d * 4, 13.5 + f, 2.7, 2.9, INKLINE); b.oval(20 + d * 3.8, 14 + f, 1.2, 1.3, '#ff5a4a'); b.box(20 + d * 3.8 - 0.6, 13.3 + f, 0.6, 0.6, '#ffd36b'); }
    b.poly([[20, 15.5 + f], [21.6, 18.5 + f], [18.4, 18.5 + f]], INKLINE);
    b.line([23, 4.5 + f], [21.5, 7.5 + f], 0.4, '#77708c'); b.line([21.5, 7.5 + f], [23, 9.5 + f], 0.4, '#77708c');
  },
  // Golem
  (b, f) => {
    const rock = (points: P[], mid: string): void => {
      points.forEach((p, i) => b.line(p, points[(i + 1) % points.length]!, 1, INKLINE));
      b.poly(points, mid);
      const [p, q, r] = points as [P, P, P];
      b.line([p[0] + 0.6, p[1] + 0.6], [q[0] - 0.6, q[1] + 0.6], 0.6, '#c6bfd6'); b.line(q, r, 0.5, '#6a647c');
    };
    for (const a of [9.5, 22]) rock([[a + 1, 32.5], [a + 7.5, 32.5], [a + 8.5, 40], [a, 40]], '#69637c');
    rock([[8, 17 + f], [32, 16 + f], [30, 33], [22, 35.5], [11, 34]], '#8a8298');
    for (const [a, d] of [[0.5, -1], [31, 1]] as P[]) {
      const y = 18 + d * f;
      rock([[a + 1, y], [a + 8, y - 1], [a + 9, y + 8], [a, y + 9]], '#7d768f');
      rock([[a, y + 9.5], [a + 9, y + 8.5], [a + 9, y + 17], [a + 1, y + 18]], '#8e879f');
      for (const k of [3, 5.5]) b.line([a + k, y + 13.5], [a + k, y + 17.3], 0.4, INKLINE);
    }
    rock([[13, 5 + f], [27, 5 + f], [29, 16 + f], [11, 16 + f]], '#a59db4');
    b.box(13, 10 + f, 14, 3.6, '#3a3550'); for (const a of [15, 21.5]) { b.box(a, 10.8 + f, 3.5, 2, '#7ff0d0'); b.box(a + 0.6, 10.8 + f, 1, 1, '#e4fff6'); }
    b.line([17, 14.8 + f], [23, 14.8 + f], 0.7, INKLINE);
    b.poly([[20, 19 + f], [23, 23 + f], [20, 28 + f], [17, 23 + f]], '#3fbfa0'); b.poly([[20, 20 + f], [22, 23 + f], [20, 26 + f], [18, 23 + f]], '#7ff0d0'); b.box(19, 21.5 + f, 1, 2, '#e4fff6');
    for (const [p, q] of [[[20, 28], [18, 33]], [[23, 23], [27, 21]], [[17, 23], [13, 26]], [[27, 21], [28, 24]]] as [P, P][]) b.line([p[0], p[1] + f], [q[0], q[1] + f], 0.45, '#5fd6b8');
    b.grain(0, 4, 40, 36, 150, '#6a647c'); b.grain(1, 5, 38, 30, 60, '#bcb5cc');
    for (const [cx, cy, rx] of [[11.5, 17, 4.2], [28, 17, 2.6], [17, 5.4, 3]] as [number, number, number][]) { b.oval(cx, cy + f, rx, 1.5, '#4f8f4a'); b.oval(cx - 0.5, cy + f - 0.4, rx * 0.7, 0.9, '#74c066'); b.line([cx + 1, cy + f], [cx + 1, cy + f + 3], 0.4, '#4f8f4a'); }
  },
  // Dragon
  (b, f) => {
    const up = f ? 0 : -3;
    // far wing, then tail, body and the near wing
    b.poly([[20, 22], [25, 4 + up], [30, 9 + up], [29, 20]], '#6e1c26');
    const tail: P[] = [[30, 31], [35, 34], [39, 33], [41, 29]];
    tail.slice(1).forEach((p, i) => { b.line(tail[i]!, p, 4.4 - i * 1.1, INKLINE); b.line(tail[i]!, p, 3.6 - i * 1.1, '#c2363a'); });
    b.poly([[39.5, 30], [42, 24.5], [43, 30.5]], '#ffb02e');
    b.ball(23, 28, 13, 10, '#a82c33', '#d8433f', '#ff7a6a');
    b.poly([[20, 21], [29, 2 + up], [31, 9 + up], [36, 5 + up], [36.5, 13 + up], [41, 13 + up], [38, 23], [34, 20], [31, 25], [27, 21]], '#a82c33');
    for (const tip of [[29, 2 + up], [36, 5 + up], [41, 13 + up]] as P[]) b.line([23, 22], tip, 0.8, '#ff7a6a');
    b.oval(18.5, 31, 7, 6.5, '#ffcf7a'); for (let y = 27; y < 37; y += 2.2) b.line([13, y], [24, y], 0.4, '#d99a48');
    for (const a of [12, 28]) { b.ball(a + 2, 36, 4.2, 3.4, '#8f2430', '#c2363a', '#e85a52'); for (const k of [0, 2, 4]) b.poly([[a + k - 1, 38.4], [a + k + 0.4, 38.4], [a + k - 0.8, 40.6]], '#f3e4c4'); }
    b.ball(12, 21 + f, 6, 7, '#a82c33', '#d8433f', '#ff7a6a');
    for (const [a, c] of [[12.5, 8], [16.5, 10]] as P[]) { b.poly([[a - 1.5, c + 2 + f], [a + 4, c - 5 + f], [a + 1.6, c + 3 + f]], INKLINE); b.poly([[a - 0.8, c + 1.8 + f], [a + 3.2, c - 3.8 + f], [a + 1, c + 2.4 + f]], '#f3e4c4'); }
    b.ball(11, 14 + f, 8.5, 7.5, '#a82c33', '#d8433f', '#ff7a6a');
    b.ball(5.5, 18 + f, 6, 4.2, '#a82c33', '#d8433f', '#ff7a6a');
    b.box(0.5, 20.4 + f, 11, 1.7, '#3a0f18'); for (let a = 1.2; a < 10; a += 2.1) b.poly([[a, 20.4 + f], [a + 1.2, 20.4 + f], [a + 0.6, 22 + f]], '#fff');
    b.box(2, 16 + f, 1.2, 0.9, INKLINE); b.box(5, 15.8 + f, 1.2, 0.9, INKLINE);
    b.oval(11, 12 + f, 2.6, 2.2, INKLINE); b.oval(11, 12 + f, 2, 1.6, '#ffe680'); b.box(10.6, 10.6 + f, 0.8, 2.8, INKLINE); b.box(9.8, 11 + f, 0.6, 0.6, '#fff'); b.line([8, 8.6 + f], [14.5, 10.4 + f], 1, '#8f2430');
    for (const [a, c] of [[17.5, 15], [19, 19.5], [24, 18], [29, 19.5], [33.5, 23]] as P[]) b.poly([[a - 1.4, c + 1], [a + 0.6, c - 2.2], [a + 1.6, c + 1]], '#ffb02e');
    b.grain(16, 20, 20, 18, 46, '#a82c33');
  },
  ...MORE, ...NEWER,
];
/** The Dune Stinger, and its body alone while its tail stabs. */
export const STINGER = 22, BARE = DRAW.length - 1;

const cache = new Map<string, HTMLCanvasElement>();
/** One frame of a monster at `s` pixels a cell, with a two pixel dark line round it. Draw it at its own size. */
export function monster(kind: number, f: number, s: number): HTMLCanvasElement {
  const key = `${kind}-${f}-${s}`, old = cache.get(key); if (old) return old;
  const c = document.createElement('canvas'), w = 48 * s, more = kind >= 18 ? 2 : 0, h = (43 + more) * s; c.width = w; c.height = h;
  const x = c.getContext('2d', { willReadFrequently: true })!;
  x.translate(3 * s, (1 + more) * s); DRAW[kind]!(brush(x, s), f); x.resetTransform();
  outline(x, w, h);
  cache.set(key, c); return c;
}
const painted = new WeakMap<HTMLCanvasElement, Map<number, HTMLCanvasElement>>();
/** The same with its colours turned, for when a monster comes again. */
export function turned(img: HTMLCanvasElement, hue: number): HTMLCanvasElement {
  if (!hue) return img; const all = painted.get(img) ?? new Map<number, HTMLCanvasElement>(), old = all.get(hue); painted.set(img, all); if (old) return old;
  const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; const x = c.getContext('2d', { willReadFrequently: true })!; x.filter = `hue-rotate(${hue}deg)`; x.drawImage(img, 0, 0); all.set(hue, c); return c;
}
