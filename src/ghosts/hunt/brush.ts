/**
 * How the Hunt's ghosts and monsters are drawn at the same pixel size as the field behind them: shapes are
 * placed on a coarse grid and filled at `s` pixels a cell, so edges and details stay one pixel fine.
 */
export type Ctx = CanvasRenderingContext2D;
export type P = [number, number];
export const INKLINE = '#2a2240';

/** A filled ellipse with hard pixel edges. */
export function ell(x: Ctx, cx: number, cy: number, rx: number, ry: number, c: string): void {
  x.fillStyle = c;
  for (let j = -Math.floor(ry); j <= ry; j++) { const half = Math.round(rx * Math.sqrt(Math.max(0, 1 - (j * j) / (ry * ry + 0.5)))); x.fillRect(Math.round(cx) - half, Math.round(cy) + j, half * 2 + 1, 1); }
}

/** Puts a two pixel dark line round everything drawn so far. */
export function outline(x: Ctx, w: number, h: number): void {
  for (let n = 0; n < 2; n++) {
    const d = x.getImageData(0, 0, w, h).data, solid = (i: number, j: number): boolean => i >= 0 && j >= 0 && i < w && j < h && d[(j * w + i) * 4 + 3]! > 200;
    x.fillStyle = INKLINE; for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (!solid(i, j) && (solid(i + 1, j) || solid(i - 1, j) || solid(i, j + 1) || solid(i, j - 1))) x.fillRect(i, j, 1, 1);
  }
}

/** Everything a drawing is made with, in grid cells. `at` moves every point, to swing a weapon. */
export function brush(x: Ctx, s: number, at?: (p: P) => P) {
  const px = (n: number): number => Math.round(n * s);
  const move = (p: P): P => (at ? at(p) : p);
  /** A filled shape with hard pixel edges. */
  const poly = (points: P[], c: string): void => {
    const pts = points.map(move).map(([a, b]) => [a * s, b * s] as P), ys = pts.map((p) => p[1]);
    x.fillStyle = c;
    for (let y = Math.floor(Math.min(...ys)); y < Math.max(...ys); y++) {
      const mid = y + 0.5, cross: number[] = [];
      pts.forEach(([x1, y1], i) => { const [x2, y2] = pts[(i + 1) % pts.length]!; if (y1 <= mid !== y2 <= mid) cross.push(x1 + ((mid - y1) / (y2 - y1)) * (x2 - x1)); });
      cross.sort((a, b) => a - b);
      for (let i = 0; i + 1 < cross.length; i += 2) x.fillRect(Math.round(cross[i]!), y, Math.round(cross[i + 1]!) - Math.round(cross[i]!), 1);
    }
  };
  const box = (a: number, b: number, w: number, h: number, c: string): void => {
    if (at && (w > 1.2 || h > 1.2)) { poly([[a, b], [a + w, b], [a + w, b + h], [a, b + h]], c); return; }
    if (at) { const [cx, cy] = at([a + w / 2, b + h / 2]); a = cx - w / 2; b = cy - h / 2; }
    x.fillStyle = c; x.fillRect(px(a), px(b), Math.max(1, px(a + w) - px(a)), Math.max(1, px(b + h) - px(b)));
  };
  const oval = (cx: number, cy: number, rx: number, ry: number, c: string): void => { const [a, b] = move([cx, cy]); ell(x, px(a), px(b), px(rx), px(ry), c); };
  const line = (from: P, to: P, w: number, c: string): void => {
    const a = move(from), b = move(to), steps = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) * s) || 1, t = Math.max(1, px(w));
    x.fillStyle = c;
    for (let i = 0; i <= steps; i++) x.fillRect(Math.round((a[0] + ((b[0] - a[0]) * i) / steps) * s - t / 2), Math.round((a[1] + ((b[1] - a[1]) * i) / steps) * s - t / 2), t, t);
  };
  /** A round part lit from the upper left, with its own dark edge so it stands out from what is behind. */
  const ball = (cx: number, cy: number, rx: number, ry: number, dark: string, mid: string, light: string): void => {
    oval(cx, cy, rx + 0.5, ry + 0.5, INKLINE); oval(cx, cy, rx, ry, dark); oval(cx - rx * 0.1, cy - ry * 0.12, rx * 0.85, ry * 0.82, mid); oval(cx - rx * 0.32, cy - ry * 0.42, rx * 0.4, ry * 0.3, light);
  };
  /** A flat part with its own dark edge. */
  const shape = (points: P[], c: string): void => { points.forEach((p, i) => line(p, points[(i + 1) % points.length]!, 0.8, INKLINE)); poly(points, c); };
  /** Draws only on what is already there ('source-atop'), or only behind it ('destination-over'). */
  const layer = (how: GlobalCompositeOperation, fn: () => void): void => { x.save(); x.globalCompositeOperation = how; fn(); x.restore(); };
  /** Grain on what is already there, never outside it. */
  const grain = (a: number, b: number, w: number, h: number, n: number, c: string): void => layer('source-atop', () => {
    for (let i = 0; i < n; i++) box(a + ((i * 7.31) % w), b + ((i * 3.77 + (i * i) / 9) % h), 0.34, 0.34, c);
  });
  const eye = (cx: number, cy: number, r: number, iris: string): void => {
    oval(cx, cy, r + 0.35, r + 0.35, INKLINE); oval(cx, cy, r, r, iris); oval(cx + 0.15, cy + 0.2, r * 0.55, r * 0.7, '#241d3c'); box(cx - r * 0.6, cy - r * 0.7, 0.7, 0.7, '#fff'); box(cx + r * 0.3, cy + r * 0.35, 0.34, 0.34, '#fff');
  };
  return { box, oval, poly, line, ball, shape, layer, grain, eye };
}

export type Brush = ReturnType<typeof brush>;
