/** A small stage in the Trophy Hall where a beaten monster shows its attack, its dangerous attack and how it went, as often as one likes. */
import { button, el } from '../common';
import { ell, type P } from './brush';
import { infront, KINDS, lasts, BLOWS, tailless, type Scene } from './blows';
import { DANGERS, drawDanger, gloom, rear, SPENT } from './danger';
import { drawEnd, FALLEN, GOINGS } from './ends';
import { BARE, monster, turned } from './foes';
import type { Foe } from './rules';
import { BLOWS_HEARD, DANGERS_HEARD, goesHeard, HURT, type Play } from './sound';
import { thrown } from './slam';

type Act = 'basic' | 'special' | 'ending';
/** Draws one ghost with its feet at x, y. */
export type Actor = (g: CanvasRenderingContext2D, x: number, y: number, clock: number) => void;
const W = 440, H = 270, X = 330, Y = 244, FLOOR = 190, PLACES: P[] = [[52, 252], [118, 238], [184, 252]];
/** `actors` are the person's own ghosts, up to three. */
export function theatre(foe: Foe, actors: Actor[], play?: Play, hush?: () => void): HTMLElement {
  const canvas = el('canvas') as HTMLCanvasElement, g = canvas.getContext('2d')!, way = BLOWS[foe.art]!, danger = DANGERS[foe.art]!, going = GOINGS[foe.art]!, size = foe.boss ? 4 : 3, to = PLACES.slice(PLACES.length - Math.max(1, actors.length)), o: Scene = { x: X, y: Y, tall: 43 * size, to, left: 0, w: W }, kind = KINDS[way.kind]!;
  canvas.width = W; canvas.height = H; canvas.setAttribute('role', 'img'); canvas.ariaLabel = foe.name; let act: Act = 'special', from = performance.now();
  const buttons = ([['basic', 'Basic attack', way.name], ['special', 'Special attack', danger.name], ['ending', 'How it ends', going.say]] as [Act, string, string][]).map(([a, what, name]) => { const b = button('', () => { act = a; from = performance.now(); mark(); sound(); }); b.append(el('small', '', what), el('b', '', name)); b.dataset.act = a; return b; }), mark = (): void => { for (const b of buttons) b.setAttribute('aria-pressed', String(b.dataset.act === act)); };
  const box = (x: number, y: number, w: number, h: number, c: string): void => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), w, h); }, shade = (a: number, c: string): void => { g.globalAlpha = Math.max(0, Math.min(1, a)); box(0, 0, W, H, c); g.globalAlpha = 1; };
  /** Heard once for a click, and not again while it goes on repeating. */
  const sound = (): void => { hush?.(); if (!play) return; if (act === 'ending') { play(goesHeard(going.how, foe.art, foe.boss), 0.5); return; } play((act === 'basic' ? BLOWS_HEARD : DANGERS_HEARD)[foe.art]!, 0.5); for (const [x] of to) play(HURT, 0.5 + (act === 'basic' ? kind.at(x, o) : danger.at((X - x) / X)), 0.7); };
  let shown = false;
  function draw(now: number): void {
    if (shown && !canvas.isConnected) return; shown = canvas.isConnected; const all = act === 'basic' ? lasts(way) : act === 'special' ? SPENT : FALLEN, clock = (now - from) / 1000, t = (clock % (all + 1.4)) - 0.5, on = t >= 0 && t < all, frame = Math.floor(clock * 2.5) % 2;
    box(0, 0, W, H, '#1f1a3a'); for (let i = 0; i < 40; i++) box((i * 97) % W, (i * 41) % 140, 1, 1, '#cfcaff'); for (let i = 0; i < 6; i++) ell(g, i * 90, FLOOR + 2, 72, 34 + ((i * 37) % 26), '#2c2550'); box(0, FLOOR, W, H - FLOOR, '#3a3350');
    const basic = on && act === 'basic', bad = on && act === 'special', dead = act === 'ending' && t >= 0; if (bad) { shade(gloom(t), '#0e0a2c'); const v = danger.veil?.(t); if (v) shade(v[1], v[0]); }
    const img = turned(monster(basic && tailless(foe.art, way) ? BARE : foe.art, dead ? 0 : frame, size), foe.hue), [w, h, y] = bad ? rear(t, img.height) : [1, 1, 0], p = basic ? kind.pose(t, o) : { x: 0, y, w, h };
    const beast = (): void => { if (dead) { if (t < FALLEN) drawEnd(g, foe.art, img, X, Y - 4, t); return; } g.drawImage(img, Math.round(X + p.x - (img.width * p.w) / 2), Math.round(Y + p.y - img.height * p.h), Math.round(img.width * p.w), Math.round(img.height * p.h)); }, late = basic && infront(way);
    if (!dead) ell(g, X + p.x, Y - 3, 19 * size, 7, 'rgba(0,0,0,.3)'); if (!late) beast();
    actors.slice(0, 3).forEach((a, i) => { const [x, gy] = to[i]!, d = basic ? t - kind.at(x, o) : bad ? t - danger.at((X - x) / X) : -1, up = thrown(d); ell(g, x, gy, 19, 4, 'rgba(0,0,0,.3)'); a(g, x, Math.round(gy - 2 + Math.sin(clock * 3 + i) * 2 - up), clock); });
    if (late) beast(); if (basic) kind.draw(g, t, o, way.c); if (bad) drawDanger(g, danger, { k: t, x: X, y: Y, s: size, to, w: W, h: H, small: false }); g.globalAlpha = 1; requestAnimationFrame(draw);
  }
  mark(); sound(); requestAnimationFrame(draw); return el('div', 'theatre', canvas, el('div', 'acts', ...buttons));
}
