/**
 * The small things that move on a card: a hopping ghost, the road under it, a blinking dot, the word it is busy with. Left to the browser they make it
 * refresh the screen 60 times a second for ever, so they are held still and moved on by hand, 20 times a second like the Hunt.
 */
const OURS = new Set(['hop', 'frame', 'road', 'blink', 'float', 'bob']);
let last = 0;
/** Moves them on by the time that has passed. Call it every BEAT milliseconds. */
export const BEAT = 50;
export function beat(): void {
  const now = performance.now(), gone = Math.min(1000, now - last); last = now; if (document.hidden) return;
  for (const a of document.getAnimations()) if (OURS.has((a as CSSAnimation).animationName)) { const at = Number(a.currentTime ?? 0); if (a.playState === 'running') a.pause(); else a.currentTime = at + gone; }
}
