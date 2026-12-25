/** Monsters 7 to 18 of the Hunt. Same grid and brush as the first six (foes.ts), each with a shape of its own. */
import { INKLINE, type Brush, type P } from './brush';

const thick = (b: Brush, pts: P[], w: (k: number) => number, dark: string, mid: string): void => {
  const each = (fn: (a: P, c: P, k: number) => void): void => { for (let i = 0; i + 1 < pts.length; i++) fn(pts[i]!, pts[i + 1]!, i / (pts.length - 1)); };
  each((a, c, k) => b.line(a, c, w(k) + 1, INKLINE)); each((a, c, k) => b.line(a, c, w(k), dark)); each((a, c, k) => b.line([a[0] - 0.3, a[1] - 0.4], [c[0] - 0.3, c[1] - 0.4], w(k) * 0.6, mid));
};

export const MORE: ((b: Brush, f: number) => void)[] = [
  // Crystal Crab
  (b, f) => {
    for (const d of [-1, 1]) for (const [k, a] of [[0, 9], [1, 13], [2, 16.5]] as P[]) thick(b, [[20 + d * (6 + k), 31], [20 + d * (a + 2), 29 + k * 1.5 - (f ? k % 2 : 0)], [20 + d * (a + 3), 39]], (t) => 1.8 - t, '#a8502f', '#e07a45');
    for (const [a, c, w, h, l] of [[12, 21, 5, 13, -3], [28, 21, 5, 12, 3], [20, 19, 7, 18, 0], [16, 22, 4, 10, -1.4], [24.5, 22, 4, 11, 1.4]] as [number, number, number, number, number][]) {
      b.shape([[a - w / 2, c + 4], [a - w / 2 + l * 0.6, c - h * 0.55], [a + l, c - h], [a + w / 2 + l * 0.6, c - h * 0.5], [a + w / 2, c + 4]], '#57c4e8');
      b.poly([[a - w / 2, c + 4], [a - w / 2 + l * 0.6, c - h * 0.55], [a + l, c - h], [a, c + 4]], '#a9ecff'); b.line([a - w / 4 + l * 0.5, c - h * 0.5], [a - w / 4, c], 0.5, '#fff');
    }
    b.ball(20, 29, 14, 7.5, '#a8502f', '#e07a45', '#ffb07a'); b.grain(8, 24, 24, 10, 34, '#a8502f');
    for (const d of [-1, 1]) {
      const x = 20 + d * 16, y = 23 - (d < 0 ? f * 2 : (1 - f) * 2);
      thick(b, [[20 + d * 12, 30], [x, y + 4]], () => 3, '#a8502f', '#e07a45');
      b.ball(x, y, 5, 4.6, '#a8502f', '#e07a45', '#ffb07a'); b.poly([[x - 1.4, y - 5.6], [x + 1.4, y - 5.6], [x, y + 0.6]], INKLINE);
      b.line([20 + d * 3.6, 26], [20 + d * 4.4, 21.5], 1.4, INKLINE); b.line([20 + d * 3.6, 26], [20 + d * 4.4, 22], 0.8, '#e07a45'); b.eye(20 + d * 4.4, 21, 1.8, '#fff');
    }
    b.poly([[16, 31], [24, 31], [22.6, 33.6], [17.4, 33.6]], '#4a1c12'); for (const a of [17, 19.4, 21.8]) b.box(a, 31, 1, 1, '#fff');
  },
  // Dusk Eye
  (b, f) => {
    const y = 17 + f;
    for (const [a, l, s] of [[9, 36, -1], [14, 40, 1], [20, 38, -1], [26, 41, 1], [31, 36, -1]] as [number, number, number][]) { const pts: P[] = []; for (let k = 0; k <= 8; k++) pts.push([a + Math.sin(k * 0.9 + f * 1.4) * 1.8 * s, y + 8 + ((l - y - 8) * k) / 8]); thick(b, pts, (t) => 3 - t * 2.2, '#5c2a6e', '#8e4aa6'); }
    for (const [a, l] of [[-2.5, 9], [-2, 8], [-1.57, 10], [-1.1, 8], [-0.6, 9]] as P[]) { const x = 20 + Math.cos(a) * 14, c = y + Math.sin(a) * 13, e: P = [20 + Math.cos(a) * (13 + l * 0.55), y + 2 + Math.sin(a) * (12 + l * 0.5)]; thick(b, [[x, c], e], () => 1.4, '#5c2a6e', '#8e4aa6'); b.eye(e[0], e[1], 1.7, '#ffe680'); }
    b.ball(20, y, 15, 13.5, '#5c2a6e', '#8e4aa6', '#c58ad8'); b.grain(6, 5, 28, 25, 60, '#6f3684');
    b.oval(18, y - 1, 10, 8.6, INKLINE); b.oval(18, y - 1, 9.4, 8, '#fff6ee'); for (const [p, q] of [[[9, 14], [13, 15.6]], [[10, 21], [13.4, 19]], [[26, 13], [22.6, 15]], [[26.4, 19], [23, 18]]] as [P, P][]) b.line([p[0], p[1] + f], [q[0], q[1] + f], 0.4, '#e0675f');
    b.oval(16, y - 0.6, 5.2, 5.4, '#a82c33'); b.oval(16, y - 0.6, 4.4, 4.6, '#ff8a3c'); b.oval(16, y - 0.6, 2.8, 3.2, '#ffd36b'); b.oval(16, y - 0.6, 1.3, 3.2, INKLINE); b.box(13.4, y - 3.4, 1.6, 1.4, '#fff');
    b.poly([[7.6, y - 5], [12, y - 9.6], [20, y - 10.6], [27, y - 7], [28.4, y - 3], [22, y - 6.6], [14, y - 6.4]], '#5c2a6e'); b.line([8, y - 5], [22, y - 6.8], 0.7, INKLINE); b.line([22, y - 6.8], [28.2, y - 3], 0.7, INKLINE);
  },
  // Thorn Snapper
  (b, f) => {
    b.oval(21, 39, 14, 2.4, '#4a3420'); b.oval(21, 38.4, 12, 1.8, '#6b4c30');
    for (const [d, x, y] of [[-1, 4, 31], [1, 38, 30], [-1, 8, 36.6], [1, 34, 36.6]] as [number, number, number][]) { b.shape([[21, 38.6], [21 + (x - 21) * 0.5, y - 3 - f], [x, y], [21 + (x - 21) * 0.6, y + 2.4]], '#3c9a4a'); b.line([21 + d * 2, 38], [x + d * -2, y], 0.5, '#8ce08a'); }
    const stem: P[] = [[21, 38], [25, 33], [26, 27], [23, 22]]; thick(b, stem, () => 3.4, '#2a6e38', '#4cb45c'); for (const [a, c] of [[26.6, 33], [28, 28], [22, 31]] as P[]) b.poly([[a, c - 1], [a + (a > 24 ? 3 : -3), c - 1.8], [a, c + 1]], '#f3e4c4');
    const open = f ? 2.4 : 0;
    b.shape([[27, 20], [20, 26 + open], [10, 27 + open], [3, 22 + open], [2, 18.4 + open], [14, 20 + open * 0.5]], '#a82c55'); b.poly([[25, 19.6], [18, 23 + open], [9, 23.6 + open], [4, 19.4 + open]], '#ff8fb0');
    b.shape([[28, 19], [27, 10 - open], [20, 4 - open], [11, 4 - open], [3, 9 - open], [1.4, 15 - open], [13, 17 - open * 0.4]], '#d83c6a'); b.poly([[26, 11 - open], [20, 5 - open], [11, 5 - open], [5, 9 - open], [16, 9 - open]], '#ff7a9c');
    for (const [x, y, r] of [[21, 8.6, 1.5], [14, 6.8, 1.1], [24, 13.4, 1.2], [8.6, 10.4, 1]] as [number, number, number][]) b.oval(x, y - open, r, r * 0.85, '#ffd3e0');
    b.poly([[26, 18.6], [3, 15.6 - open], [3.4, 19 + open]], '#4a0f24'); b.oval(11, 18.8 + open * 0.5, 5, 0.9, '#ff5a7a');
    for (let k = 0; k < 6; k++) { const a = 3.4 + k * 3.4; b.poly([[a, 15 - open + k * 0.35], [a + 2.2, 15.3 - open + k * 0.35], [a + 1, 18.4 - open + k * 0.35]], '#fff'); b.poly([[a + 0.6, 20 + open - k * 0.1], [a + 2.8, 20 + open - k * 0.1], [a + 1.8, 16.9 + open]], '#fff'); }
    b.eye(16.4, 11.4 - open, 1.7, '#ffe680'); b.line([13.6, 9.6 - open], [18.4, 8.6 - open], 0.8, INKLINE);
  },
  // Grave Warden
  (b, f) => {
    // a hood and a cloak with nobody in it, a spade in one hand and a lantern in the other
    b.line([34, 39], [32.4, 5], 2.2, INKLINE); b.line([34, 39], [32.4, 5], 1.4, '#75502c'); b.shape([[29.4, 4], [35.6, 3.6], [36, 9], [32.6, 12.6], [29.6, 9.4]], '#9aa6bd'); b.line([30.6, 5], [31, 9], 0.6, '#e8eefc');
    b.shape([[20, 6 + f], [28, 12 + f], [31, 24], [34, 39], [29, 37], [26, 40.4], [21, 37.4], [17, 40.4], [13, 37.4], [8, 39.6], [10, 25], [12, 13 + f]], '#3d4660');
    b.poly([[13.6, 14 + f], [20, 8 + f], [16, 22], [13, 36], [9.6, 37.6], [11.6, 25]], '#5a6686'); for (const [p, q] of [[[21, 25], [20, 36]], [[26, 24], [28, 36]], [[16, 25], [14.6, 36]]] as [P, P][]) b.line(p, q, 0.6, '#2a3048');
    b.shape([[19.4, 3 + f], [27, 8 + f], [28.6, 17 + f], [24, 23 + f], [14, 23 + f], [10.6, 16 + f], [13, 7 + f]], '#4c5675'); b.poly([[19, 4 + f], [13.8, 7.6 + f], [11.6, 15.6 + f], [14, 12 + f], [19, 8 + f]], '#7482a6');
    b.oval(18.4, 15 + f, 6, 6.4, INKLINE); b.oval(18.4, 15.4 + f, 5, 5.4, '#141024'); for (const a of [15.8, 20.6]) { b.oval(a, 15 + f, 1.4, 1.1, '#2f9a8a'); b.oval(a, 15 + f, 0.9, 0.7, '#a8ffe8'); }
    b.box(17, 23.4 + f, 5, 2.4, '#b8860f'); b.box(18.4, 23.9 + f, 2, 1.4, '#ffe680');
    thick(b, [[27, 24], [33, 24]], () => 2.6, '#3d4660', '#5a6686'); b.ball(33.4, 23.6, 1.7, 1.6, '#b9b2cc', '#ece8f4', '#fff');
    thick(b, [[12.6, 24], [6, 21]], () => 2.6, '#3d4660', '#5a6686'); b.ball(5.4, 20.8, 1.7, 1.6, '#b9b2cc', '#ece8f4', '#fff');
    const s = f ? 0.8 : -0.4; b.line([5.4, 22], [5.4 + s, 25], 0.5, '#c9a040'); b.shape([[2.6 + s, 25], [8.4 + s, 25], [9 + s, 33], [2 + s, 33]], '#8f6212'); b.box(3.4 + s, 26.4, 4.4, 5.2, '#a8ffe8'); b.oval(5.6 + s, 29.4, 1.2, 1.8, '#fff'); b.line([5.6 + s, 26.4], [5.6 + s, 31.6], 0.34, '#8f6212');
  },
  // Rune Totem
  (b, f) => {
    const block = (x: number, y: number, w: number, h: number, c: string, l: string, d: string): void => { b.shape([[x, y + 1], [x + 1, y], [x + w - 1, y], [x + w, y + 1], [x + w, y + h], [x, y + h]], c); b.box(x + 0.6, y + 0.4, w - 1.2, 0.8, l); b.box(x + w - 2.4, y + 1, 2.4, h - 1, d); };
    const j = f ? 0.6 : 0;
    block(9, 29, 23, 11, '#8a6238', '#c99a5e', '#6b4825'); block(11, 17 - j * 0.5, 19, 11.4, '#3f8f86', '#7ad0c4', '#2a6a64'); block(9.6, 5 - j, 22, 11.4, '#c2553a', '#f0906a', '#94392a');
    b.shape([[9.6, 10 - j], [1, 4 - j - f], [2, 9 - j], [0.6, 11 - j], [3.4, 13 - j], [9.6, 14.6 - j]], '#f2bb35'); b.shape([[31.6, 10 - j], [41, 4 - j - f], [40, 9 - j], [41.4, 11 - j], [38, 13 - j], [31.6, 14.6 - j]], '#d99a28'); for (const [p, q] of [[[9, 12], [2.6, 6.4]], [[9, 13.4], [3.4, 11.4]], [[32, 12], [39.4, 6.4]], [[32, 13.4], [38, 11.4]]] as [P, P][]) b.line([p[0], p[1] - j], [q[0], q[1] - j], 0.5, '#8f6212');
    b.shape([[14, 5 - j], [16, 0.6 - j], [19, 3.4 - j], [20.6, -0.4 - j], [22.4, 3.4 - j], [25.4, 0.6 - j], [27, 5 - j]], '#3f8f86');
    for (const a of [15, 25]) { b.box(a - 2.2, 7.4 - j, 4.4, 3.4, INKLINE); b.box(a - 1.6, 8 - j, 3.2, 2.2, '#fff3a0'); b.box(a - 1.2, 8.4 - j, 1.2, 1.6, '#c2553a'); } b.shape([[18.4, 9 - j], [21.6, 9 - j], [20, 13 - j]], '#f2bb35'); b.box(14, 13.4 - j, 12, 1.6, INKLINE); for (const a of [15, 18, 21, 24]) b.box(a, 13.4 - j, 1.2, 1, '#fff');
    for (const a of [16, 25]) { b.oval(a, 21 - j * 0.5, 2.2, 1.9, INKLINE); b.oval(a, 21 - j * 0.5, 1.5, 1.2, '#7ff0d0'); } b.oval(20.4, 25 - j * 0.5, 3, 1.8, INKLINE); b.oval(20.4, 25.4 - j * 0.5, 1.8, 0.8, '#e0675f');
    for (const a of [14.4, 25.4]) { b.line([a - 2, 32], [a + 2, 33.2], 1, INKLINE); b.box(a - 1.4, 33.2, 2.8, 1.8, '#ffd36b'); b.box(a - 0.8, 33.4, 1, 1.4, INKLINE); } b.box(14, 36.4, 13, 2, INKLINE); for (let a = 14.6; a < 26; a += 2.2) b.box(a, 36.4, 1.3, 0.9, '#fff');
    b.grain(9, 5, 23, 35, 90, 'rgba(0,0,0,.25)'); for (const [x, y] of [[12.6, 26], [28, 18.6], [30, 38], [11, 30.6]] as P[]) { b.box(x, y, 1.6, 0.5, '#a8ffe8'); b.box(x + 0.6, y - 1, 0.5, 2.4, '#a8ffe8'); }
  },
  // Frost Wyrm: a coiled serpent
  (b, f) => {
    const seg = (cx: number, cy: number, rx: number, ry: number): void => { b.ball(cx, cy, rx, ry, '#2a6aa0', '#4fa6da', '#a9e4ff'); b.oval(cx, cy + ry * 0.55, rx * 0.8, ry * 0.3, '#d9f5ff'); };
    b.shape([[36, 34], [40, 26 + f], [43, 28 + f], [41, 36], [36, 39]], '#4fa6da'); b.poly([[39.6, 27 + f], [42, 21 + f], [44, 28 + f]], '#e6fbff');
    seg(23, 35, 17.5, 5); seg(25, 28.6, 13, 4.6); seg(27, 22.6, 9.4, 4.4);
    for (const [a, c] of [[14, 30], [21, 24.6], [36, 30.4], [37, 23]] as P[]) b.shape([[a - 1.6, c + 1], [a + 0.4, c - 4], [a + 2, c + 1]], '#e6fbff');
    thick(b, [[29, 22], [30, 15 + f], [24, 10 + f], [17, 11 + f]], (t) => 7.4 - t * 1, '#2a6aa0', '#4fa6da');
    for (const [a, c, h] of [[33, 14, -1], [30, 8.6, 0], [25, 5.4, 0]] as [number, number, number][]) b.shape([[a - 1.8, c + 1.4 + f], [a + 2.4 + h, c - 4 + f], [a + 2, c + 2 + f]], '#e6fbff');
    b.shape([[20, 5.4 + f], [26, -0.4 + f], [23.4, 7 + f]], '#e6fbff'); b.shape([[17, 5 + f], [20.4, -0.6 + f], [20.6, 6 + f]], '#c0ecff');
    b.shape([[21, 5.6 + f], [12, 6 + f], [3, 11 + f], [2.4, 14 + f], [12, 15 + f], [22, 15.6 + f]], '#4fa6da'); b.poly([[20, 6.6 + f], [12.4, 7 + f], [4.4, 11 + f], [12, 10 + f]], '#a9e4ff');
    b.shape([[21, 16 + f], [12, 15.6 + f], [5, 17.4 + f * 2], [6.4, 20 + f * 2], [16, 20.4 + f]], '#2a6aa0'); for (const a of [4, 7, 10, 13]) b.poly([[a, 13.8 + f], [a + 1.8, 14 + f], [a + 0.8, 17.4 + f]], '#fff'); for (const a of [7, 10.4]) b.poly([[a, 17.6 + f * 1.6], [a + 1.6, 17.4 + f * 1.6], [a + 0.8, 15.4 + f * 1.6]], '#fff');
    b.eye(14.4, 10 + f, 1.8, '#ffe680'); b.line([11, 8.4 + f], [17.6, 7.4 + f], 0.9, '#1c4a78'); b.box(4.4, 11.6 + f, 1.1, 0.8, INKLINE);
    for (const [x, y] of [[-1, 20], [1.4, 24], [-1.6, 27]] as P[]) { b.line([x - 1, y + f], [x + 1, y + f], 0.4, '#d9f5ff'); b.line([x, y - 1 + f], [x, y + 1 + f], 0.4, '#d9f5ff'); } b.grain(8, 18, 28, 22, 60, '#3a88bd');
  },
  // Void Jelly
  (b, f) => {
    const y = 14 + f * 1.5;
    for (const [a, l, s] of [[8, 34, 1], [13, 39, -1], [18.4, 41, 1], [23.6, 38, -1], [28.4, 41, 1], [33, 34, -1]] as [number, number, number][]) { const pts: P[] = []; for (let k = 0; k <= 9; k++) pts.push([a + Math.sin(k * 0.8 + f * 1.6) * 1.7 * s, y + 7 + ((l - y - 7) * k) / 9]); thick(b, pts, (t) => 1.9 - t * 1.2, '#4a3fb0', '#9a8cff'); b.oval(pts[9]![0], pts[9]![1], 0.9, 0.9, '#7ff0ff'); }
    b.ball(20.5, y, 17, 12.5, '#2c2468', '#4a3fb0', '#8a7cf0'); b.oval(20.5, y + 1.6, 11.6, 7.6, '#6a5ce0'); b.oval(20.5, y + 2, 7.4, 5, '#a89cff');
    for (let k = 0; k < 7; k++) b.oval(5.6 + k * 5, y + 9.4, 2.9, 2.2, INKLINE); for (let k = 0; k < 7; k++) b.oval(5.6 + k * 5, y + 9, 2.4, 1.8, k % 2 ? '#7ff0ff' : '#8a7cf0');
    for (const [x, c, r] of [[9, -5, 0.6], [14, -8.4, 0.9], [27, -7.6, 0.6], [32, -3, 0.8], [23, -9.6, 0.5], [11, 2, 0.5], [30, 3, 0.5]] as [number, number, number][]) b.oval(x, y + c, r, r, '#fff');
    for (const a of [16, 25]) { b.oval(a, y + 2, 2, 2.6, INKLINE); b.box(a - 1, y + 0.4, 1, 1.2, '#fff'); } b.oval(20.4, y + 5.4, 1.4, 1, INKLINE); b.line([7.4, y - 4], [11, y - 8.4], 0.9, '#c8c0ff');
  },
  // Night Stalker
  (b, f) => {
    const dark = '#231f3c', mid = '#3d3766', light = '#6b62a4';
    thick(b, [[33, 24], [39, 21 - f], [41, 14 - f], [37.4, 9 - f]], (t) => 2.6 - t, dark, mid);
    for (const [a, c, o] of [[29.6, 33, 1], [14.6, 33, -1]] as [number, number, number][]) thick(b, [[a, 26], [a + o + (f ? 1.4 : -1), c], [a + o * 0.5, 39]], (t) => 4 - t * 1.6, '#1a172e', '#2c274a');
    b.ball(24, 24, 12.6, 7.4, dark, mid, light);
    for (const [a, o] of [[33, 1], [19, -1]] as P[]) { thick(b, [[a, 26], [a + (f ? -1.6 : 1) + o, 33], [a - 0.6, 39]], (t) => 4.6 - t * 1.8, dark, mid); b.ball(a - 1.6, 39, 2.8, 1.4, dark, mid, light); for (const k of [-3.4, -2, -0.6]) b.poly([[a + k - 0.5, 39.4], [a + k + 0.6, 39.4], [a + k - 0.6, 41]], '#f3e4c4'); }
    for (const [a, c] of [[17, 18], [21, 16.4], [25.4, 16], [30, 17.4]] as P[]) b.shape([[a - 1.6, c + 2], [a + 2.4, c - 3.4], [a + 2, c + 2]], light);
    const y = 17 + f;
    for (const [a, c] of [[9.4, y - 6], [15, y - 6]] as P[]) { b.shape([[a - 2.4, c + 2], [a + 0.6, c - 6], [a + 2.6, c + 2]], mid); b.poly([[a - 1, c + 1.4], [a + 0.6, c - 3.6], [a + 1.4, c + 1.4]], '#c0567a'); }
    b.ball(12, y, 8, 7, dark, mid, light); b.ball(6.2, y + 3.4, 5, 3.4, dark, mid, light); b.oval(2.4, y + 1.6, 1.4, 1, INKLINE);
    b.shape([[1.6, y + 5], [11, y + 4.6], [9.6, y + 7.8], [3.4, y + 7.4]], '#5a1430'); for (const a of [2.4, 5, 7.6]) b.poly([[a, y + 4.8], [a + 1.6, y + 4.8], [a + 0.7, y + 7]], '#fff');
    for (const a of [7.6, 13.6]) { b.poly([[a - 2, y - 2.4], [a + 1.8, y - 0.6], [a + 1, y + 0.8], [a - 1.6, y - 0.2]], '#b8ff5a'); b.box(a - 0.5, y - 1.6, 0.7, 1.8, INKLINE); } b.grain(12, 17, 24, 14, 40, light);
  },
  // Plague Crown: a toad that made itself king
  (b, f) => {
    for (const d of [-1, 1]) { b.ball(20 + d * 13, 34, 6, 5, '#4a6a1c', '#7a9c2e', '#b4d25a'); b.ball(20 + d * 14, 38.6, 5.4, 1.7, '#4a6a1c', '#7a9c2e', '#b4d25a'); }
    b.ball(20, 28 + f * 0.6, 16, 11.4, '#4a6a1c', '#7a9c2e', '#b4d25a'); b.oval(19, 33 + f * 0.4, 11, 5.6 + f * 0.6, '#d9dc8a'); for (const c of [31, 33.4, 35.8]) b.line([11, c], [27, c], 0.4, '#b0b45c');
    for (const d of [-1, 1]) { b.ball(20 + d * 9, 16 + f, 5, 5, '#4a6a1c', '#7a9c2e', '#b4d25a'); b.oval(20 + d * 9, 15.6 + f, 3.6, 3.4, INKLINE); b.oval(20 + d * 9, 15.6 + f, 3, 2.8, '#ffb02e'); b.oval(20 + d * 9 - 0.4, 15.6 + f, 2, 0.8, INKLINE); b.box(20 + d * 9 - 2, 13.8 + f, 0.9, 0.9, '#fff'); }
    b.poly([[6, 23 + f], [20, 25.4 + f], [34, 23 + f], [31, 27.6 + f], [20, 29.6 + f], [9, 27.6 + f]], '#3a1a2c'); b.line([5, 22.6 + f], [20, 25 + f], 0.8, INKLINE); b.line([20, 25 + f], [35, 22.6 + f], 0.8, INKLINE);
    b.shape([[14, 26.4 + f], [19, 26.6 + f], [17, 34 + f * 2], [13.4, 37 + f * 2], [11.6, 34.6 + f * 2]], '#ff7a9c');
    for (const [x, y, r] of [[29, 26, 1.7], [32.6, 30, 1.3], [8.4, 29.4, 1.4], [26, 21.4, 1.1], [13, 21, 1.2]] as [number, number, number][]) { b.oval(x, y + f * 0.6, r + 0.4, r + 0.4, '#4a6a1c'); b.oval(x - 0.2, y - 0.2 + f * 0.6, r, r, '#c46ad0'); b.box(x - 0.8, y - 0.9 + f * 0.6, 0.6, 0.6, '#ffd9ff'); }
    b.shape([[14.4, 14 + f], [13, 4 + f], [16.8, 8.4 + f], [20, 2 + f], [23.2, 8.4 + f], [27, 4 + f], [25.6, 14 + f]], '#f2bb35'); b.box(14.4, 11.8 + f, 11.2, 0.6, '#8f6212'); b.line([15, 7.6 + f], [15.6, 11 + f], 0.6, '#ffe680'); b.ball(20, 9.6 + f, 1.4, 1.6, '#7a2f8a', '#c46ad0', '#ffd9ff'); for (const [a, c] of [[13, 3.8], [20, 1.8], [27, 3.8]] as P[]) b.oval(a, c + f, 1, 1, '#fff3c4');
    for (const [x, y] of [[2, 14], [38.6, 17], [36.4, 9]] as P[]) { b.oval(x, y - f * 2, 1, 1, '#c8e86a'); b.box(x - 0.4, y - 0.5 - f * 2, 0.4, 0.4, '#fff'); }
  },
  // Ashen Lich
  (b, f) => {
    const bone = '#ece8f4', shade = '#b9b2cc', y = f;
    b.shape([[14, 18 + y], [27, 18 + y], [32, 28], [35, 40], [30, 38], [27, 40.6], [22, 38.4], [17, 40.6], [13, 38.4], [7, 40], [9, 28]], '#5a2338'); b.poly([[16, 19 + y], [20, 19 + y], [18, 38], [12.4, 37.6], [10, 38.4], [11, 28]], '#84354f'); b.poly([[19, 20 + y], [22.6, 20 + y], [24, 38.6], [20.4, 38.6]], '#2a1428');
    for (const c of [24, 27, 30]) { b.line([18.4, c], [23.6, c], 0.7, bone); } b.box(20.4, 22, 1, 10, shade); for (const a of [12, 29]) b.line([a, 38], [a + (a > 20 ? -1.4 : 1.4), 26], 0.5, '#3d1626');
    b.line([35.4, 40], [34, 7], 2.2, INKLINE); b.line([35.4, 40], [34, 7], 1.3, '#4a3f52'); for (const c of [15, 27, 34]) b.line([33.6, c], [35.6, c + 0.6], 0.5, '#ffb02e');
    b.shape([[34, 9], [30.4, 5], [31.4, 0.6], [32.6, 4], [34, 0], [35.4, 4], [36.8, 0.6], [38, 5]], '#8693ad'); b.oval(34.1, 4.6 - f, 2.6, 3.2, '#ff7a2a'); b.oval(34.1, 5.2 - f, 1.6, 2, '#ffd36b'); b.oval(34.1, 5.8 - f, 0.8, 1, '#fff');
    thick(b, [[27, 21 + y], [31, 25], [34.4, 21]], (t) => 4 - t * 1.8, '#5a2338', '#84354f'); b.ball(34.6, 20.4, 1.6, 1.5, shade, bone, '#fff');
    thick(b, [[14, 21 + y], [8.6, 24], [4, 20 + y]], (t) => 4 - t * 1.8, '#5a2338', '#84354f'); for (const [a, c] of [[1.4, 16.4], [3.6, 15.4], [5.8, 16.4]] as P[]) b.line([3.8, 19.6 + y], [a, c + y], 0.7, bone);
    b.oval(3.4, 11 + y, 2.4, 2.8, '#ff7a2a'); b.oval(3.4, 11.6 + y, 1.5, 1.8, '#ffd36b'); b.poly([[2.2, 9 + y], [3.8, 5.4 + y], [4.6, 9.4 + y]], '#ff7a2a');
    b.shape([[10.6, 17 + y], [9.6, 8 + y], [14, 3 + y], [21, 1.6 + y], [28, 4 + y], [31, 10 + y], [30, 18 + y], [26, 21 + y], [15, 21 + y]], '#6e2b44'); b.poly([[11.6, 15 + y], [10.8, 8.4 + y], [14.6, 4 + y], [20, 2.8 + y], [14, 9 + y]], '#a04a66');
    b.ball(20, 12.4 + y, 7.4, 7, shade, bone, '#fff'); b.box(16, 17 + y, 8, 4, bone); b.box(16, 18.6 + y, 8, 0.5, INKLINE); for (let a = 17.2; a < 23.6; a += 1.6) b.box(a, 17.8 + y, 0.4, 2.4, INKLINE);
    for (const a of [16.8, 22.8]) { b.oval(a, 12.4 + y, 2.2, 2.4, INKLINE); b.oval(a, 12.8 + y, 1.1, 1.2, '#ff7a2a'); b.box(a - 0.4, 12.2 + y, 0.7, 0.7, '#ffe680'); } b.poly([[19.8, 14.6 + y], [21, 17 + y], [18.6, 17 + y]], INKLINE);
    b.box(14, 6.4 + y, 12, 1.6, '#b8860f'); b.poly([[18.4, 7 + y], [20, 3.6 + y], [21.6, 7 + y]], '#ffd36b');
    for (const [x, c] of [[8, 5], [27, 1], [39.6, 12], [1, 27]] as P[]) b.box(x, c + f * 1.4, 0.8, 0.8, '#ffb02e');
  },
  // Obsidian Titan: a horned giant with fire in its cracks
  (b, f) => {
    const dark = '#1d1a2c', mid = '#35304c', light = '#5e5880', hot = '#ff7a2a', lit = '#ffd36b';
    const slab = (p: P[], c = mid): void => { b.shape(p, c); b.line([p[0]![0] + 0.5, p[0]![1] + 0.6], [p[1]![0] - 0.5, p[1]![1] + 0.6], 0.7, light); };
    const crack = (...p: P[]): void => { for (let i = 0; i + 1 < p.length; i++) { b.line(p[i]!, p[i + 1]!, 1, hot); b.line(p[i]!, p[i + 1]!, 0.45, lit); } };
    for (const a of [10, 23]) { slab([[a, 30], [a + 8, 30], [a + 9, 39], [a - 1.4, 39]], dark); crack([a + 4, 31], [a + 3, 34], [a + 5, 37.6]); }
    slab([[8, 15 + f], [32, 15 + f], [30, 26], [26, 32.4], [14, 32.4], [10, 26]]);
    crack([20, 17 + f], [18.4, 21 + f], [21.6, 24 + f], [19.6, 28], [20.6, 31.6]); crack([18.4, 21 + f], [13, 23 + f], [11.6, 26]); crack([21.6, 24 + f], [27, 22 + f], [29, 19 + f]);
    for (const d of [-1, 1]) {
      const X = (n: number): number => 20 + d * n, y = d < 0 ? f * 1.4 : (1 - f) * 1.4;
      slab(d < 0 ? [[X(18.6), 15 + y], [X(10), 13 + y], [X(9.6), 23 + y], [X(18), 24 + y]] : [[X(10), 13 + y], [X(18.6), 15 + y], [X(18), 24 + y], [X(9.6), 23 + y]]);
      slab(d < 0 ? [[X(19.6), 25 + y], [X(11), 24.6 + y], [X(11.4), 34 + y], [X(20), 34.6 + y]] : [[X(11), 24.6 + y], [X(19.6), 25 + y], [X(20), 34.6 + y], [X(11.4), 34 + y]], dark);
      crack([X(16), 16 + y], [X(14), 20 + y], [X(15.6), 23 + y]); crack([X(15.6), 26 + y], [X(17), 29 + y], [X(14.6), 32 + y]); b.shape([[X(12), 13.6 + y], [X(15), 7 + y], [X(16.6), 14 + y]], light);
      // horns
      b.shape([[X(5.6), 7 + f], [X(10.4), 7 + f], [X(13), 3 + f], [X(12.4), -1 + f], [X(15.6), 3.6 + f], [X(13.4), 9.4 + f], [X(6), 11.4 + f]], '#d8c8b0'); b.line([X(10), 8 + f], [X(10.8), 10.6 + f], 0.5, '#9a8670'); b.line([X(12.6), 6 + f], [X(14.4), 7.4 + f], 0.5, '#9a8670');
    }
    slab([[13.4, 5 + f], [26.6, 5 + f], [28, 12 + f], [24.6, 18.6 + f], [15.4, 18.6 + f], [12, 12 + f]]);
    for (const [a, d] of [[16.4, 1], [23.6, -1]] as P[]) { b.poly([[a - 2.4, 9.6 + f + (d < 0 ? 1.4 : 0)], [a + 2.4, 9.6 + f + (d > 0 ? 1.4 : 0)], [a + 1.4, 12.4 + f], [a - 1.4, 12.4 + f]], hot); b.box(a - 0.8, 10.6 + f, 1.6, 1.2, '#fff3a0'); }
    b.poly([[15.4, 14.6 + f], [24.6, 14.6 + f], [23, 17.4 + f], [17, 17.4 + f]], hot); b.box(17, 15.4 + f, 6, 1, lit); for (const a of [16.4, 19.2, 22]) b.poly([[a, 14.4 + f], [a + 1.6, 14.4 + f], [a + 0.8, 16.8 + f]], INKLINE);
    b.grain(1, 6, 40, 34, 110, light); for (const [x, y] of [[4, 8], [35, 5], [38.6, 10], [20, 0]] as P[]) b.box(x, y - f * 2, 0.8, 0.8, lit);
  },
  // Eclipse Dragon: three heads in front of a dark sun
  (b, f) => {
    const dark = '#2a1440', mid = '#4a2470', light = '#8450b8', gold = '#ffcf5a';
    for (let k = 0; k < 16; k++) { const a = (k / 16) * Math.PI * 2 + f * 0.1, r = k % 2 ? 18 : 16; b.poly([[22 + Math.cos(a - 0.14) * 13, 17.4 + Math.sin(a - 0.14) * 13], [22 + Math.cos(a) * r, 17.4 + Math.sin(a) * r], [22 + Math.cos(a + 0.14) * 13, 17.4 + Math.sin(a + 0.14) * 13]], k % 2 ? gold : '#ff8a3c'); } b.oval(22, 17.4, 13.6, 13.6, gold); b.oval(22, 17.4, 12.2, 12.2, '#1a0c2a');
    for (const d of [-1, 1]) { const X = (n: number): number => 23 + d * n, u = f * 1.6; b.shape([[X(6), 25], [X(11), 12 - u], [X(14), 15 - u], [X(18.6), 11 - u], [X(18), 19 - u * 0.5], [X(20), 24], [X(15), 25], [X(12), 30], [X(8), 29]], dark); for (const [a, c] of [[11, 13 - u], [18, 12.4 - u], [18.6, 23.4]] as P[]) b.line([X(7), 26], [X(a), c], 0.7, light); }
    thick(b, [[31, 34], [37, 37], [41, 34], [42, 29]], (t) => 4 - t * 3, dark, mid);
    b.ball(23, 32, 11.6, 8.4, dark, mid, light); b.oval(21, 34, 6.6, 5.6, gold); for (const c of [30.6, 32.8, 35, 37.2]) b.line([15, c], [27, c], 0.4, '#c98a2a');
    for (const a of [14, 30]) { b.ball(a, 37.6, 4.6, 2.8, dark, mid, light); for (const k of [-3, -1, 1]) b.poly([[a + k - 0.7, 39], [a + k + 0.7, 39], [a + k - 0.5, 41]], '#fff'); }
    const head = (x: number, y: number, s: number): void => {
      const at = ([a, c]: P): P => [x + a * s, y + c * s], p = (...l: P[]): P[] => l.map(at);
      b.shape(p([3, -3.4], [8, -7.4], [6, -1]), '#fff3dc'); b.shape(p([0.6, -4], [3.6, -8.4], [4, -2.6]), '#d9c7a4');
      b.shape(p([5.4, -2.6], [0, -4], [-5, -1.6], [-9.4, 0], [-9.6, 2], [-3, 3], [4, 4.4]), mid); b.poly(p([4.4, -2.2], [0, -3.4], [-5, -1], [-8.4, 0.4], [-1, -0.6]), light);
      b.shape(p([3.6, 4.4], [-3, 3.6], [-7.4, 4.6 + f], [-6.4, 6.4 + f], [1, 7]), dark); for (const a of [-8, -5.4, -2.8]) b.poly(p([a, 2], [a + 1.6, 2.2], [a + 0.8, 4.8]), '#fff');
      const [ex, ey] = at([-0.4, -0.8]); b.oval(ex, ey, 1.7 * s, 1.4 * s, INKLINE); b.oval(ex, ey, 1.2 * s, 1 * s, '#ff5a4a'); b.box(ex - 0.5, ey - 0.6, 0.7, 0.7, '#ffe680');
    };
    thick(b, [[27, 27], [33, 20], [31, 12 + f]], () => 4.4, dark, mid); head(30, 10 + f, 0.8);
    thick(b, [[18, 28], [11, 26], [9.6, 23 - f]], () => 4.4, dark, mid); head(9.4, 21.6 - f, 0.84);
    thick(b, [[22, 27], [23, 18], [18, 11]], () => 5.2, dark, mid); for (const [a, c] of [[25.6, 21], [25, 15]] as P[]) b.shape([[a - 1, c + 1.4], [a + 2.8, c - 1.4], [a, c - 2]], gold); head(16.6, 7.6, 1);
    b.grain(12, 24, 22, 14, 40, light);
  },
];
