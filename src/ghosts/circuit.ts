/** The race track, seen from above. One lap is one task: read, build, test, and the bottom straight when it needs you. */
import { colourOf, picture, type State } from './sprite';
import type { Place } from './queue';

/** The smallest course. A bigger place gets a longer or taller one, never bigger cells. */
const W0 = 1200, H0 = 720;
export let W = W0, H = H0;
const U = 6, GHOST = 5.4, SPEED = .24, FONT = 'Inter, "Segoe UI", sans-serif';
type Point = [number, number];
const CORNERS: Point[] = [[34, 101], [70, 103], [130, 103], [166, 101], [186, 82], [184, 44], [168, 23], [142, 23], [122, 42], [100, 48], [78, 42], [58, 23], [32, 23], [16, 44], [14, 82]];

/** A smooth closed line through the corners, with how far along it (0 to 1) each corner is. */
function closedLine(pts: Point[]): { pts: Point[]; mark: number[]; len: number; at: (t: number) => Point } {
  const n = pts.length, out: Point[] = [], mark: number[] = [], p = (i: number): Point => pts[(i + n) % n]!;
  for (let i = 0; i < n; i++) for (let j = 0; j < 24; j++) { if (!j) mark.push(out.length); const t = j / 24, a = p(i - 1), b = p(i), c = p(i + 1), d = p(i + 2), q = (k: 0 | 1): number => .5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t ** 3); out.push([q(0), q(1)]); }
  out.push(out[0]!); const sum = [0]; for (let i = 1; i < out.length; i++) sum.push(sum[i - 1]! + Math.hypot(out[i]![0] - out[i - 1]![0], out[i]![1] - out[i - 1]![1])); const len = sum.at(-1)!;
  return { pts: out, len, mark: mark.map((m) => sum[m]! / len), at: (t) => { const d = (((t % 1) + 1) % 1) * len; let lo = 0, hi = sum.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (sum[m]! <= d) lo = m; else hi = m; } const f = (d - sum[lo]!) / (sum[hi]! - sum[lo]! || 1), a = out[lo]!, b = out[hi]!; return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]; } };
}
type Moving = Exclude<State, 'rest'>;
export let ZONE: Record<Moving, [number, number]>;
let track: ReturnType<typeof closedLine>, GAP: Record<Moving, number>, sx = 1, sy = 1, pen: Point = [0, 0];
const m = (i: number): number => track.mark[i]!;
/** Lays the course out for a place of this shape: the bends move apart, the road keeps its width. */
export function lay(width: number, height: number): void {
  const wide = width > 0 && height > 0 ? width / height : W0 / H0, whole = (n: number): number => Math.round(n / U) * U; W = whole(Math.max(W0, H0 * wide)); H = whole(Math.max(H0, W0 / wide)); sx = W / W0; sy = H / H0;
  track = closedLine(CORNERS.map(([a, b]) => [a * sx, b * sy])); const step = 21 / track.len; pen = [Math.round(100 * sx) - 42, Math.round(74 * sy) - 14];
  ZONE = { read: [m(3) + .035, m(6) + .012], build: [m(7) + .005, m(10) + .03], test: [m(11) + .03, m(14) + .012], needs: [m(0) + .012, m(3) - .036] }; GAP = { read: step * 1.12, build: step, test: step * 1.12, needs: step };
}
lay(W0, H0);
/** Where each "+N" button goes, as a part of the width and the height. */
export const MORE: Record<State, Point> = { read: [1118 / W0, 690 / H0], build: [905 / W0, 62 / H0], test: [292 / W0, 62 / H0], needs: [84 / W0, 688 / H0], rest: [905 / W0, 470 / H0] };
const spot = (t: number): Point => { const [a, b] = track.at(t); return [a * U, b * U + 30]; };

/** One ghost on its way: t is its place on the lap, null in the paddock, where m is 1. */
export type Runner = { t: number | null; m: number; al: number | null; v: number; next: number; x: number; y: number; from: Point };
export const newRunner = (rest: boolean): Runner => ({ t: null, m: rest ? 1 : 0, al: null, v: 0, next: 1, x: 0, y: 0, from: [0, 0] });
const near = (a: number, b: number, k: number): number => a + (b - a) * Math.min(1, k);
/** One frame of movement. i is its place in the queue, below 0 when it waits behind "+N". still: no animation, go there at once. */
export function move(k: Runner, st: State, i: number, dt: number, still = false): void {
  const hid = i < 0, target = st === 'rest' ? 1 : 0; k.al = k.al === null ? (hid ? 0 : 1) : near(k.al, hid ? 0 : 1, still ? 1 : dt * 5); k.m = near(k.m, target, still ? 1 : dt * 3);
  if (st === 'rest') { k.v = 0; k.t = null; return; }
  const [z0, z1] = ZONE[st], end = hid ? z0 : z1 - i * GAP[st]; if (k.t === null) k.t = Math.max(z0, end - (st === 'needs' ? 0 : (z1 - z0) * .06)); if (still) { k.t = end; k.v = 0; return; }
  let d = end - k.t; if (d < -.4) d += 1; k.next -= dt;
  if (d > z1 - z0 || d < -.02) k.v = Math.sign(d) * SPEED; else if (st === 'needs') k.v = d * 3; else { k.v *= .25 ** dt; if (k.next < 0) { k.next = 3; k.v = Math.min(SPEED * .16, d * .8); } }
  const s = k.v * dt; k.t += d > 0 ? Math.min(d, s) : Math.max(d, Math.min(0, s)); if (k.t >= 1) k.t -= 1; if (k.t < 0) k.t += 1;
}

const plates = (): [string, number, number, string, string][] => [['Reading', 1110 * sx - 100, 372 * sy, '#1b1c20', '#fff'], ['Building', W / 2, 288 * sy - 104, '#1b1c20', '#fff'], ['Testing', 90 * sx + 100, 372 * sy, '#1b1c20', '#fff'], ['Resting', (pen[0] + 42) * U, pen[1] * U + 18, '#7a5a2c', '#fff'], ['Needs you', W / 2, 618 * sy + 82, '#ff9a4d', '#14151f']];
function paint(): HTMLCanvasElement {
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const c = cv.getContext('2d')!, p = (x: number, y: number, w: number, h: number, col: string): void => { c.fillStyle = col; c.fillRect(Math.round(x) * U, Math.round(y) * U, w * U, h * U); };
  const noise = (i: number, j: number): number => { const v = Math.sin(i * 12.9898 + j * 78.233) * 43758.5453; return v - Math.floor(v); };
  for (let j = 0; j < H / U; j++) for (let i = 0; i < W / U; i++) { // Sand, then the track by its distance from the middle line
    let d = 99, w = 0; for (let k = 0; k < track.pts.length; k += 2) { const q = Math.hypot(track.pts[k]![0] - i, track.pts[k]![1] - j); if (q < d) { d = q; w = k; } } const n = noise(i, j), kerb = Math.floor(w / 5) % 2;
    p(i, j, 1, 1, d < 10.2 ? (n > .97 ? '#454a5c' : '#3a3e4e') : d < 11.2 ? '#f7f3e8' : d < 13 ? (kerb ? '#e2602b' : '#f7f3e8') : d < 14 ? '#c9a566' : n > .965 ? '#d4b478' : '#e6cb94'); }
  for (let k = 0; k < track.pts.length; k += 10) p(track.pts[k]![0] - 1, track.pts[k]![1], 3, 1, '#ffffff66');
  for (const [a0, b0] of [[8, 16], [190, 18], [100, 15], [113, 19], [87, 18], [46, 58], [155, 60], [150, 78], [52, 80], [195, 117]] as Point[]) { const a = Math.round(a0 * sx), b = Math.round(b0 * sy); p(a - 3, b + 1, 9, 2, '#c9a566'); p(a, b - 2, 2, 4, '#6b4a32'); p(a - 3, b - 6, 8, 4, '#2f6b4f'); p(a - 2, b - 9, 6, 3, '#3a8160'); p(a, b - 11, 2, 2, '#4c9a75'); }
  const [l, t] = pen; p(l, t, 84, 28, '#d4b478'); p(l + 1, t + 1, 82, 26, '#dcbf87'); for (let i = 0; i < 4; i++) p(l + 3 + i * 20, t + 17, 18, 5, '#c9a566'); // The paddock
  const [fx, fy] = track.at(m(3)); for (let j = 0; j < 7; j++) for (let i = 0; i < 2; i++) p(fx - 1 + i * 3, Math.round(fy) - 11 + j * 3, 3, 3, (i + j) % 2 ? '#fff' : '#14151f');
  c.textAlign = 'center'; c.font = `700 16px ${FONT}`; for (const [s, x, y, bg, fg] of plates()) { const w = c.measureText(s).width + 22; c.fillStyle = bg; c.fillRect(Math.round(x - w / 2), y - 15, w, 30); c.fillStyle = fg; c.fillText(s, x, y + 6); }
  return cv;
}

export type Racer = { key: string; name: string; look: string; state: State; count: number; waiting: boolean; question: boolean };
/** Draws the race on a canvas until the page closes. who() gives the places now and the picked tool. */
export function race(cv: HTMLCanvasElement, who: () => { places: Record<State, Place<Racer>>; picked: string }, onPick: (key: string) => void): void {
  const x = cv.getContext('2d')!, runners = new Map<string, Runner>(), still = matchMedia('(prefers-reduced-motion: reduce)'); let ground!: HTMLCanvasElement, wait = 0;
  const size = (): void => { lay(cv.clientWidth, cv.clientHeight); const r = Math.max(1, Math.min(2.5, cv.clientWidth * (devicePixelRatio || 1) / W)); cv.width = W * r; cv.height = H * r; x.setTransform(r, 0, 0, r, 0, 0); ground = paint(); }; size();
  new ResizeObserver(() => { clearTimeout(wait); wait = window.setTimeout(() => { if (cv.clientWidth && cv.clientHeight) size(); }, 120); }).observe(cv); // The drawing takes a moment, so not at every step of a drag
  const ghost = (k: Runner, g: Racer, i: number, now: number): void => {
    if (k.al! < .02) return; const rest: Point = [(pen[0] + 12) * U + Math.max(0, i) * 122, (pen[1] + 19) * U], at = k.t === null ? k.from : spot(k.t); if (k.t !== null) k.from = at; else if (!k.from[0]) k.from = rest; const a = k.t === null && !k.from[0] ? rest : at, u = GHOST * (1 - .26 * k.m), f = still.matches ? 0 : Math.floor(now / 420 + g.name.length) % 2;
    k.x = a[0] + (rest[0] - a[0]) * k.m; k.y = a[1] + (rest[1] - a[1]) * k.m; const hop = still.matches || g.state === 'rest' ? 0 : g.state === 'needs' ? -Math.round(Math.abs(Math.sin(now / 260 + i)) * 1.6) * GHOST : -f * GHOST / 2;
    if (Math.abs(k.v) > SPEED * .5 && k.t !== null) { x.fillStyle = colourOf(g.look).a; for (let j = 1; j < 6; j++) { const [p, q] = spot(k.t - Math.sign(k.v) * (.02 + j * .011)), z = Math.max(1, 4 - j * .6) * GHOST * .8; x.globalAlpha = k.al! * (.8 - j * .13); x.fillRect(p - z / 2, q - 5 * GHOST, z, z); } }
    x.globalAlpha = k.al!; x.fillStyle = '#0000003d'; x.fillRect(Math.round(k.x - 6 * u), Math.round(k.y - u * .4), 12 * u, u * 1.4); x.imageSmoothingEnabled = false; x.drawImage(picture(g.look, g.state, f), Math.round(k.x - 14 * u), Math.round(k.y - 20 * u + hop), 28 * u, 24 * u); x.globalAlpha = 1;
  };
  const label = (k: Runner, g: Racer, sel: boolean): void => {
    if (k.al! < .02) return; x.globalAlpha = k.al!; x.textAlign = 'left'; x.font = `700 14px ${FONT}`; let s = g.name; while (s.length > 3 && x.measureText(s).width > 104) s = `${s.replace(/…$/, '').slice(0, -1)}…`;
    const tw = x.measureText(s).width, w = tw + 18 + (g.count > 1 ? 23 : 0), y = k.y + 17, u = GHOST * (1 - .26 * k.m); x.fillStyle = sel ? '#fff' : '#14151fe6'; x.fillRect(Math.round(k.x - w / 2), y - 11, w, 22); x.fillStyle = sel ? '#14151f' : '#fff'; x.fillText(s, k.x - w / 2 + 9, y + 5); x.textAlign = 'center';
    if (g.count > 1) { x.fillStyle = g.waiting ? '#ff9a4d' : '#c9cbe0'; x.fillRect(k.x + w / 2 - 24, y - 8, 18, 16); x.fillStyle = '#14151f'; x.font = `700 12px ${FONT}`; x.fillText(String(g.count), k.x + w / 2 - 15, y + 4.5); }
    if (g.waiting) { const q = k.y - 17.5 * u - 21; x.fillStyle = '#14151f'; x.fillRect(k.x - 19, q - 15, 38, 30); x.fillRect(k.x - 14, q - 20, 28, 40); x.fillRect(k.x - 5, q + 18, 10, 5); x.fillStyle = '#ff9a4d'; x.fillRect(k.x - 14, q - 15, 28, 30); x.fillStyle = '#14151f'; x.font = `800 21px ${FONT}`; x.fillText(g.question ? '?' : '!', k.x, q + 7.5); } x.globalAlpha = 1;
  };
  const hit = (e: MouseEvent): string | undefined => { const b = cv.getBoundingClientRect(), px = (e.clientX - b.left) / b.width * W, py = (e.clientY - b.top) / b.height * H; return [...runners].filter(([, k]) => k.al! > .5).map(([key, k]) => [Math.hypot(k.x - px, k.y - 7 * GHOST - py), key] as const).filter(([d]) => d < 12 * GHOST).sort((a, c) => a[0] - c[0])[0]?.[1]; };
  cv.addEventListener('click', (e) => { const k = hit(e); if (k) onPick(k); }); cv.addEventListener('pointermove', (e) => { cv.style.cursor = hit(e) ? 'pointer' : ''; });
  let last = 0; const frame = (now: number): void => {
    const dt = Math.min(.05, (now - last) / 1000), { places, picked } = who(), l: [Runner, Racer, number][] = []; last = now; x.imageSmoothingEnabled = false; x.drawImage(ground, 0, 0);
    for (const p of Object.values(places)) for (const [i, g] of [...p.show, ...p.more].entries()) { let k = runners.get(g.key); if (!k) runners.set(g.key, k = newRunner(g.state === 'rest')); const at = i < p.show.length ? i : -1; move(k, g.state, at, dt, still.matches); l.push([k, g, at]); }
    const here = new Set(l.map(([, g]) => g.key)); for (const key of runners.keys()) if (!here.has(key)) runners.delete(key);
    l.sort((a, b) => a[0].y - b[0].y); for (const [k, g, i] of l) ghost(k, g, i, now); for (const [k, g] of l) label(k, g, g.key === picked); requestAnimationFrame(frame);
  }; requestAnimationFrame(frame);
}
