/** The pixel drawings of the Hunt's ghosts: a plain ghost in its tool's colour, and the gear it can wear. */
import { colourOf } from '../sprite';
import { brush, INKLINE, outline, type Brush, type P } from './brush';

export type Gear = { name: string; draw: (b: Brush) => void };
export type Worn = { w: number; h: number; a: number };
const INK = '#2a2142';
/** Pixels a grid cell, so that one pixel of a ghost is one pixel of the field. */
const S = 3;

export const HATS: (Gear | null)[] = [null,
  { name: 'Crimson Scout Cap', draw: (b) => {
    b.shape([[12.4, 16.6], [13, 13.6], [15, 11.8], [19, 11], [23, 11.8], [25, 13.6], [25.6, 16.6]], '#e0473f');
    b.poly([[21.5, 11.4], [23, 11.8], [25, 13.6], [25.6, 16.6], [22.6, 16.6]], '#a82c33');
    b.line([14.2, 14], [16.4, 12.4], 0.7, '#ff8a7a'); b.line([19, 11.6], [19, 15], 0.34, '#a82c33');
    b.box(12.4, 15.6, 13.2, 1, '#7d1f28'); for (let a = 13.4; a < 25; a += 1.6) b.box(a, 16, 0.6, 0.34, '#ffb0a8');
    b.shape([[23, 15.2], [27, 15.2], [30.4, 16.4], [30, 17.4], [23, 17]], '#c23a35'); b.line([24, 15.8], [29, 16.4], 0.34, '#ff8a7a');
    b.oval(19, 11, 1.1, 0.8, '#fff');
  } },
  { name: 'Ironhorn Helm', draw: (b) => {
    for (const d of [-1, 1]) {
      const X = (n: number): number => 19 + d * n;
      b.shape([[X(6), 12.6], [X(9), 11.4], [X(9.8), 9], [X(9.4), 5.6], [X(11.4), 8.6], [X(11.6), 12], [X(9.6), 14.4], [X(6.4), 15.4]], '#f3e4c4');
      b.line([X(10.4), 9], [X(9), 13.6], 0.34, '#c9ac7c'); b.line([X(8.6), 12.2], [X(9.4), 14], 0.34, '#c9ac7c');
    }
    b.shape([[12, 16.8], [12.4, 13.4], [15, 11], [19, 10], [23, 11], [25.6, 13.4], [26, 16.8]], '#aebad0');
    b.poly([[21.6, 10.6], [23, 11], [25.6, 13.4], [26, 16.8], [23, 16.8]], '#8693ad'); b.line([13.6, 14], [16, 11.8], 0.8, '#e8eefc');
    b.shape([[12, 15.2], [26, 15.2], [26, 17], [12, 17]], '#6f7f99'); for (const a of [13, 15.6, 22, 24.6]) b.box(a, 15.8, 0.7, 0.7, '#e8eefc');
    b.shape([[18.2, 10], [19.8, 10], [19.8, 19.6], [19, 20.4], [18.2, 19.6]], '#cfd8ea'); b.line([18.6, 10.6], [18.6, 19], 0.34, '#fff');
  } },
  { name: 'Starweaver Hat', draw: (b) => {
    b.ball(19, 15.8, 10, 1.7, '#2b2168', '#3b2f8a', '#6a58d0');
    b.shape([[13.2, 16], [15.6, 11.6], [17.4, 7], [20, 3.6], [23.6, 2.4], [26.8, 4.8], [23.4, 4.8], [22.2, 7.6], [23.2, 11.6], [24.8, 16]], '#5b47c8');
    b.poly([[22.2, 7.6], [23.2, 11.6], [24.8, 16], [21.4, 16], [21, 10]], '#43329f'); b.line([16.2, 11.4], [18.8, 6], 0.6, '#8a78ec'); b.line([20.4, 4.4], [23, 3.2], 0.34, '#8a78ec');
    b.poly([[14.2, 14], [23.9, 14], [24.8, 16], [13.2, 16]], '#ffd36b'); b.box(18, 14.2, 2, 1.6, '#fff3a0'); b.box(18.6, 14.7, 0.8, 0.6, '#e0473f');
    for (const [a, c] of [[18, 10], [21, 12.4], [20.4, 6.4]] as P[]) { b.line([a - 0.9, c], [a + 0.9, c], 0.34, '#fff3a0'); b.line([a, c - 0.9], [a, c + 0.9], 0.34, '#fff3a0'); }
    b.oval(26.8, 4.8, 1.2, 1.2, '#ffd36b'); b.box(26.3, 4.3, 0.6, 0.6, '#fff');
  } },
  { name: 'Sovereign Crown', draw: (b) => {
    b.shape([[12.6, 16.8], [11.8, 8.8], [15.4, 12], [19, 6.8], [22.6, 12], [26.2, 8.8], [25.4, 16.8]], '#f2bb35');
    b.poly([[21, 9.8], [22.6, 12], [26.2, 8.8], [25.4, 16.8], [22.4, 16.8]], '#cf921f'); b.line([13.2, 11], [13.8, 14.4], 0.7, '#ffe680'); b.line([18.2, 9.4], [16.6, 12], 0.5, '#ffe680');
    b.box(12.6, 14.2, 12.8, 0.5, '#8f6212'); b.box(12.8, 16, 12.4, 0.5, '#8f6212');
    for (const [a, c] of [[11.8, 8.6], [19, 6.6], [26.2, 8.6]] as P[]) { b.oval(a, c, 1.3, 1.3, INKLINE); b.oval(a, c, 0.9, 0.9, '#fff3c4'); }
    b.ball(19, 13, 1.5, 1.6, '#8f1f28', '#e0473f', '#ffb0a8'); for (const a of [15, 23]) b.ball(a, 15.2, 0.8, 0.8, '#2a6f99', '#55b4dd', '#d5f4ff');
  } },
  { name: 'Dawnfire Halo', draw: (b) => {
    for (const [a, c, h] of [[11.2, 7.6, 4], [19, 5.8, 5], [26.8, 7.6, 4]] as [number, number, number][]) {
      b.shape([[a - 1.6, c], [a - 1, c - h * 0.5], [a + 0.6, c - h], [a + 0.4, c - h * 0.55], [a + 1.6, c - h * 0.4], [a + 1.4, c + 0.6]], '#ff7a2a');
      b.poly([[a - 0.8, c], [a + 0.2, c - h * 0.55], [a + 0.8, c]], '#ffd36b');
    }
    const ring = (w: number, c: (a: number) => string): void => { for (let k = 0; k < 40; k++) { const a = (k / 40) * Math.PI * 2, n = ((k + 1) / 40) * Math.PI * 2; b.line([19 + Math.cos(a) * 8, 8.6 + Math.sin(a) * 2.4], [19 + Math.cos(n) * 8, 8.6 + Math.sin(n) * 2.4], w, c(a)); } };
    ring(2, () => INKLINE); ring(1.2, (a) => (Math.sin(a) > 0 ? '#ffb02e' : '#ffe680')); b.line([13.4, 7.2], [17, 6.3], 0.34, '#fff');
    for (const [a, c] of [[8.6, 5], [29.6, 4.6], [23.4, 2.4]] as P[]) { b.line([a - 0.7, c], [a + 0.7, c], 0.34, '#fff3a0'); b.line([a, c - 0.7], [a, c + 0.7], 0.34, '#fff3a0'); }
  } },
];

/** The part of the body that armor covers, below the face. Only what is on the ghost shows. */
const CHEST: P[] = [[10, 22.8], [16.6, 23.6], [19, 25], [21.4, 23.6], [28, 22.8], [28, 30], [10, 30]];
export const cover = (b: Brush, base: string, shade: string, details: () => void): void => b.layer('source-atop', () => {
  b.poly(CHEST, base); b.poly([[23, 23.4], [28, 22.8], [28, 30], [22, 30]], shade); details();
  for (const d of [-1, 1]) b.line([19, 25], [19 + d * 2.4, 23.6], 0.5, INKLINE);
  b.line([10, 22.8], [16.6, 23.6], 0.5, INKLINE); b.line([21.4, 23.6], [28, 22.8], 0.5, INKLINE);
});

export const ARMOR: (Gear | null)[] = [null,
  { name: 'Tanner\'s Jerkin', draw: (b) => cover(b, '#9a6a3c', '#7a4f2a', () => {
    b.line([13.4, 24], [13.4, 27], 0.34, '#c99a66'); for (let c = 25.2; c < 27.4; c += 0.9) { b.line([18.3, c], [19.7, c + 0.5], 0.34, '#f3e4c4'); }
    b.box(10, 25.6, 18, 1, '#5a3a20'); b.box(17.8, 25.2, 2.4, 1.8, '#ffd36b'); b.box(18.5, 25.8, 1, 0.6, '#5a3a20'); b.grain(12, 23, 14, 5, 22, '#6b4425');
  }) },
  { name: 'Linkguard Mail', draw: (b) => {
    cover(b, '#8f9ab0', '#727d95', () => {
      for (let row = 0; row < 8; row++) for (let a = 11 + (row % 2) * 0.5; a < 27; a += 1) { b.box(a, 23.4 + row * 0.62, 0.5, 0.34, '#dfe6f5'); b.box(a + 0.34, 23.7 + row * 0.62, 0.34, 0.34, '#59627a'); }
    });
    for (const a of [12.4, 25.6]) { b.ball(a, 23.2, 2, 1.6, '#59627a', '#8f9ab0', '#dfe6f5'); b.box(a - 0.4, 23, 0.7, 0.7, '#ffd36b'); }
  } },
  { name: 'Bastion Plate', draw: (b) => {
    cover(b, '#cfd8ea', '#97a3bd', () => {
      b.line([13, 24.4], [17, 25.2], 0.6, '#fff'); b.box(18.7, 25, 0.6, 3, '#fff'); b.box(10, 26.4, 18, 0.4, '#6f7f99');
      b.poly([[19, 23.9], [20.4, 25.2], [19, 26.6], [17.6, 25.2]], '#e0473f'); b.box(18.3, 24.7, 0.6, 0.6, '#ffb0a8');
    });
    for (const d of [-1, 1]) { b.ball(19 + d * 7.2, 22.8, 2.8, 2.2, '#8f9ab0', '#cfd8ea', '#fff'); b.line([19 + d * 5.2, 23.6], [19 + d * 9.2, 23.6], 0.34, '#6f7f99'); b.box(19 + d * 7.2 - 0.3, 24, 0.6, 0.6, '#6f7f99'); }
  } },
  { name: 'Wyrmscale Aegis', draw: (b) => {
    cover(b, '#2f9a6a', '#1d6e4a', () => {
      for (let row = 0; row < 5; row++) for (let a = 11 + (row % 2) * 0.9; a < 27.6; a += 1.8) { const c = 23.8 + row * 0.9; b.oval(a, c, 0.9, 0.7, '#1d6e4a'); b.oval(a - 0.2, c - 0.2, 0.6, 0.45, '#5fd69a'); }
    });
    for (const d of [-1, 1]) {
      const X = (n: number): number => 19 + d * n;
      b.shape([[X(7), 21.6], [X(9.6), 17.6], [X(9.4), 22]], '#f3e4c4'); b.ball(X(7.2), 22.8, 2.6, 2.1, '#14452f', '#1d6e4a', '#5fd69a'); b.shape([[X(8.4), 22.6], [X(11.4), 21.4], [X(9.4), 24]], '#f3e4c4');
    }
  } },
  { name: 'Nebula Mantle', draw: (b) => {
    // behind the body, so what is drawn first lies on top
    b.layer('destination-over', () => {
      for (const [a, c] of [[9.4, 27.6], [28.4, 25.4], [8.8, 29.4], [29, 29], [11.6, 24.6]] as P[]) { b.box(a, c, 0.7, 0.7, '#fff3a0'); }
      for (const d of [-1, 1]) { b.line([19 + d * 6.4, 23], [19 + d * 9.6, 30], 0.5, '#2f276e'); b.line([19 + d * 7.4, 22.6], [19 + d * 11.2, 30], 0.34, '#7a6ee0'); }
      b.poly([[13, 20.4], [25, 20.4], [28.4, 24.6], [31.6, 31], [27.8, 29.4], [24.4, 31.4], [21.4, 29.6], [19, 31], [16.6, 29.6], [13.6, 31.4], [10.2, 29.4], [6.4, 31], [9.6, 24.6]], '#4a3fa8');
    });
    cover(b, '#2a2f6e', '#1d2152', () => {
      for (const [a, c] of [[14, 24.6], [21.4, 26.4], [16.6, 26], [23.6, 24.2], [12.8, 26.6]] as P[]) b.box(a, c, 0.6, 0.6, '#fff3a0');
    });
    for (const d of [-1, 1]) b.line([19, 25.4], [19 + d * 6.6, 23], 0.6, '#ffd36b'); b.ball(19, 25.4, 1.2, 1.2, '#b8860f', '#ffd36b', '#fff');
  } },
];

/** A hilt: the cross guard, the grip and its knob. The grip runs from the guard to the knob. */
function hilt(b: Brush, guard: [P, P], from: P, to: P, metal: string, grip: string): void {
  b.line(from, to, 2.2, INKLINE); b.line(from, to, 1.4, grip); for (let k = 0.3; k < 1; k += 0.3) { const a = from[0] + (to[0] - from[0]) * k, c = from[1] + (to[1] - from[1]) * k; b.line([a - 0.6, c - 0.2], [a + 0.6, c + 0.3], 0.34, INKLINE); }
  b.line(guard[0], guard[1], 2.1, INKLINE); b.line(guard[0], guard[1], 1.3, metal);
  b.oval(to[0], to[1], 1.4, 1.4, INKLINE); b.oval(to[0], to[1], 1, 1, metal);
}
const haft = (b: Brush, from: P, to: P, wood: string, light: string): void => { b.line(from, to, 2.3, INKLINE); b.line(from, to, 1.5, wood); b.line([from[0] - 0.4, from[1]], [to[0] - 0.4, to[1]], 0.34, light); };

export const WEAPONS: (Gear | null)[] = [null,
  { name: 'Splinterfang', draw: (b) => {
    b.shape([[27.4, 25], [30.2, 18.6], [34.4, 13.4], [33.4, 17.4], [34.6, 17], [32.4, 20.6], [30, 26]], '#9a6a3c');
    b.line([28.8, 23.8], [33.4, 15], 0.34, '#d6a870'); b.line([30, 24], [32.4, 19], 0.34, '#6b4425');
    for (const c of [23.2, 24.4]) b.line([27.6, c], [30.6, c + 1.2], 0.6, '#f3e4c4');
  } },
  { name: 'Moonsteel Edge', draw: (b) => {
    b.shape([[28.8, 22.2], [33.6, 12.4], [36.8, 9.4], [36.4, 13.6], [31.6, 23.6]], '#cfd8ea');
    b.poly([[30.4, 23], [36.8, 9.4], [36.4, 13.6], [31.6, 23.6]], '#97a3bd'); b.line([30.2, 22.4], [35.4, 11.6], 0.34, '#fff');
    hilt(b, [[26.8, 21.2], [33.4, 24.6]], [29.8, 23.6], [28, 27.4], '#f2bb35', '#6b4425');
    b.oval(30.1, 22.9, 0.8, 0.8, '#55b4dd');
  } },
  { name: 'Stackbreaker', draw: (b) => {
    haft(b, [30.5, 30], [30.5, 9], '#75502c', '#b98f55');
    for (const c of [20.5, 22, 27.5, 29]) b.line([29.8, c], [31.2, c + 0.5], 0.4, '#3a2616');
    b.shape([[27.4, 11], [25, 13.5], [27.4, 16]], '#8f9ab0');
    b.shape([[27.4, 9.4], [36, 8.8], [38, 10.4], [38, 16.8], [36, 18.4], [27.4, 17.8]], '#aebad0');
    b.poly([[34.6, 9], [36, 8.8], [38, 10.4], [38, 16.8], [36, 18.4], [34.6, 18.2]], '#e8eefc'); b.poly([[27.4, 15.4], [34.6, 15.8], [34.6, 18.2], [27.4, 17.8]], '#7d89a3');
    b.box(29.2, 9.2, 1, 8.8, '#59627a'); b.box(33, 9.1, 1, 9.1, '#59627a'); for (const c of [10.6, 15.8]) { b.box(29.4, c, 0.6, 0.6, '#fff'); b.box(33.2, c, 0.6, 0.6, '#fff'); }
    b.line([31, 11.4], [32, 13.2], 0.34, '#59627a'); b.line([32, 13.2], [31.2, 14.6], 0.34, '#59627a');
  } },
  { name: 'Rimewhisper', draw: (b) => {
    haft(b, [31, 31], [31, 13], '#6f5a9a', '#a996d8'); for (const c of [21, 23, 27]) b.line([30.2, c], [31.8, c + 0.6], 0.5, '#8fe0ff');
    b.ball(31, 9, 4, 4, '#2f7aa8', '#55b4dd', '#d5f4ff'); b.box(32.2, 10.4, 0.6, 0.6, '#fff'); b.line([29.6, 9.6], [31, 11], 0.34, '#d5f4ff');
    for (const d of [-1, 1]) b.shape([[31 + d * 0.6, 14.4], [31 + d * 4.6, 12], [31 + d * 4.4, 8.6], [31 + d * 3, 11.6], [31 + d * 0.6, 12.4]], '#6f5a9a');
    for (const [a, c, r] of [[25.6, 6.4, 1.3], [36.6, 5, 1.6], [36.4, 15.6, 1], [27, 2.6, 0.9]] as [number, number, number][]) b.shape([[a, c - r * 1.5], [a + r * 0.8, c], [a, c + r * 1.5], [a - r * 0.8, c]], '#bdeeff');
  } },
  { name: 'Phoenix Brand', draw: (b) => {
    b.shape([[28.6, 22.4], [30.2, 18], [29.6, 15.4], [32.4, 14.2], [31.8, 11.2], [35.6, 7], [35, 11], [36.6, 11.4], [34.4, 15], [35.4, 17], [32.8, 19], [32, 23.4]], '#ff5a2a');
    b.poly([[29.8, 22.6], [31.4, 17.6], [33, 16], [32.8, 13], [34.6, 9.6], [34, 13], [34.6, 13.6], [33, 16.4], [33.2, 18], [31.4, 22.8]], '#ffb02e'); b.line([30.4, 22], [33.6, 12.6], 0.6, '#fff3a0');
    for (const d of [-1, 1]) { const X = (n: number): number => 30.4 + d * n, Y = (n: number): number => 23 + d * n * 0.45; b.shape([[X(0.6), Y(0.6) - 0.8], [X(5), Y(5) - 2.8], [X(4.2), Y(4.2) - 0.6], [X(4.8), Y(4.8) + 0.2], [X(0.6), Y(0.6) + 1]], '#8f2430'); }
    hilt(b, [[28.4, 22], [32.4, 24]], [29.8, 23.8], [28, 27.4], '#f2bb35', '#3a1c1c'); b.oval(30.4, 23, 0.9, 0.9, '#e0473f');
    for (const [a, c] of [[28.4, 12.6], [36.8, 7.4], [30.4, 8.4], [37, 17]] as P[]) b.box(a, c, 0.7, 0.7, '#ffd36b');
  } },
  { name: 'Soul Harvester', draw: (b) => {
    haft(b, [32.4, 31], [31.6, 7], '#3a2f55', '#7a6aa8'); for (const c of [21, 26, 28.5]) b.line([31.4, c], [33.2, c + 0.6], 0.5, '#c99bff');
    b.shape([[31.6, 5.6], [27.4, 4.4], [23.8, 6], [21, 9.6], [20, 14.6], [22.8, 11], [26.4, 9.4], [31.6, 10.4]], '#c99bff');
    b.poly([[31.6, 8.4], [26, 7.8], [22.6, 10], [20, 14.6], [22.8, 11], [26.4, 9.4], [31.6, 10.4]], '#8a5fd0'); b.line([30.6, 5.8], [26, 5.6], 0.34, '#fff'); b.line([26, 5.6], [22, 9.4], 0.34, '#fff');
    b.shape([[32.8, 6.4], [36.2, 4.6], [34.4, 9]], '#8a5fd0'); b.ball(31.8, 8.4, 2.2, 2.2, '#b9b2cc', '#ece8f4', '#fff');
    for (const a of [30.9, 32.7]) { b.box(a - 0.4, 8, 0.9, 1, INKLINE); b.box(a - 0.1, 8.3, 0.34, 0.34, '#c99bff'); } b.box(31.2, 9.8, 1.2, 0.34, INKLINE);
    for (const [a, c] of [[18.8, 16.6], [35.6, 13], [28.6, 14.4]] as P[]) b.box(a, c, 0.7, 0.7, '#e6d0ff');
  } },
];

export type Face = 'plain' | 'rest' | 'needs' | 'tired';

/** The bare ghost: a dome, a straight middle and three tails, lit from the upper left. */
export function body(b: Brush, look: string, face: Face): void {
  const c = colourOf(look), whole = (cx: number, cy: number, col: string): void => { b.oval(cx, cy, 7, 6, col); b.box(cx - 7, cy, 14, 5.2, col); };
  whole(19, 20, c.a); for (const a of [14.3, 19, 23.7]) b.oval(a, 25, 2.2, 2.2, c.a);
  b.layer('source-atop', () => {
    whole(18.1, 19.2, c.t); for (const a of [13.8, 18.5, 23.2]) b.oval(a, 24.4, 1.7, 1.7, c.t);
    b.oval(15, 17, 1.5, 1.9, 'rgba(255,255,255,.7)'); b.oval(13.8, 20, 0.5, 0.7, 'rgba(255,255,255,.7)');
  });
  for (const a of [16.2, 21.8]) {
    if (face === 'rest') { b.line([a - 1.4, 19.6], [a, 20.6], 0.6, INK); b.line([a, 20.6], [a + 1.4, 19.6], 0.6, INK); continue; }
    b.oval(a, 19.8, 1.2, 1.7, INK); b.oval(a - 0.35, 19, 0.5, 0.6, '#fff'); b.box(a + 0.2, 20.5, 0.4, 0.4, '#fff');
    if (face === 'tired') { b.box(a - 1.6, 17.8, 3.2, 2, c.t); b.line([a - 1.5, 19.8], [a + 1.5, 19.8], 0.5, INK); b.line([a - 1, 22], [a + 1, 22], 0.34, c.d); } // heavy lids, and a ring below
  }
  for (const a of [14, 24]) b.oval(a, 22.4, 1.1, 0.6, '#ff8fa3');
  if (face === 'needs') { b.oval(19, 22.8, 1, 1.2, INK); b.oval(19, 23.4, 0.5, 0.4, '#ff8fa3'); }
  else if (face === 'rest' || face === 'tired') b.box(18.3, face === 'rest' ? 22.6 : 23, 1.4, 0.5, INK);
  else { b.line([17.8, 22.3], [19, 23], 0.5, INK); b.line([19, 23], [20.2, 22.3], 0.5, INK); }
}

const cache = new Map<string, HTMLCanvasElement>();
/** A plain ghost in its tool's colour, then whatever it wears. Draw it at its own size. */
export function hero(look: string, gear: Worn, face: Face = 'plain', swung = false): HTMLCanvasElement {
  const key = `${look}${gear.h}${gear.a}${gear.w}${face}${swung}`, old = cache.get(key); if (old) return old;
  const c = document.createElement('canvas'), w = 44 * S, h = 34 * S; c.width = w; c.height = h;
  const x = c.getContext('2d', { willReadFrequently: true })!, b = brush(x, S);
  body(b, look, face); ARMOR[gear.a]?.draw(b);
  // hats sit a little high so the eyes stay clear (the halo already floats)
  HATS[gear.h]?.draw(gear.h < 5 ? brush(x, S, ([a, d]) => [a, d - 0.7]) : b);
  if (gear.w) {
    // a swing turns the weapon about the hand, point by point, so its edges stay hard
    const cos = Math.cos(0.5), sin = Math.sin(0.5), turn = ([a, d]: P): P => [29 + (a - 29) * cos - (d - 25) * sin, 25 + (a - 29) * sin + (d - 25) * cos];
    WEAPONS[gear.w]?.draw(swung ? brush(x, S, turn) : b);
    const col = colourOf(look); b.ball(28.6, 24.6, 1.8, 1.7, col.a, col.t, '#fff');
  }
  outline(x, w, h);
  cache.set(key, c); return c;
}
/** One piece of gear alone, cut to its size, as an image address. Armor is cut from a ghost that wears it. */
const pieces = new Map<string, string>();
export function piece(slot: 'w' | 'h' | 'a', n: number): string {
  const key = slot + n, old = pieces.get(key); if (old) return old;
  const c = document.createElement('canvas'), w = 44 * S, h = 34 * S; c.width = w; c.height = h; const x = c.getContext('2d', { willReadFrequently: true })!;
  if (slot === 'a') { x.drawImage(hero('tinker-b', { w: 0, h: 0, a: n }), 0, 0); x.clearRect(0, 0, w, 22 * S); } else { (slot === 'w' ? WEAPONS : HATS)[n]?.draw(brush(x, S)); outline(x, w, h); }
  const d = x.getImageData(0, 0, w, h).data; let left = w, top = h, right = 0, low = 0;
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (d[(j * w + i) * 4 + 3]! > 40) { left = Math.min(left, i); right = Math.max(right, i); top = Math.min(top, j); low = Math.max(low, j); }
  const o = document.createElement('canvas'); o.width = Math.max(1, right - left + 1); o.height = Math.max(1, low - top + 1); o.getContext('2d')!.drawImage(c, -left, -top);
  const url = o.toDataURL(); pieces.set(key, url); return url;
}
