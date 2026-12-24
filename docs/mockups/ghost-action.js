// Shared by the action pages: the frame loop, sparks, and the answers a ghost waits for.
const STILL = matchMedia('(prefers-reduced-motion: reduce)').matches;
function canvas(id, W, H) { const cv = $(id), r = Math.min(2, devicePixelRatio || 1); cv.width = W * r; cv.height = H * r; const x = cv.getContext('2d'); x.scale(r, r); return x; }
class Sparks {
  constructor() { this.a = []; }
  burst(x, y, c, n = 14, v = 170, g = 220) { for (let i = 0; i < n; i++) { const t = i * 2.399, s = v * (.35 + ((i * 37) % 65) / 100); this.a.push({ x, y, vx: Math.cos(t) * s, vy: Math.sin(t) * s, g, t: .75, c, r: 2 + i % 4 }); } }
  text(x, y, s, c) { this.a.push({ x, y, vx: 0, vy: -46, g: 0, t: 1.1, c, s }); }
  draw(x, dt) { for (const p of this.a) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += p.g * dt; p.t -= dt; x.globalAlpha = Math.max(0, Math.min(1, p.t * 2)); x.fillStyle = p.c; if (p.s) { x.font = '800 17px Inter, "Segoe UI", sans-serif'; x.textAlign = 'center'; x.lineWidth = 4; x.strokeStyle = '#0d0a1acc'; x.strokeText(p.s, p.x, p.y); x.fillText(p.s, p.x, p.y); } else { x.beginPath(); x.arc(p.x, p.y, p.r, 0, 7); x.fill(); } } x.globalAlpha = 1; this.a = this.a.filter((p) => p.t > 0); }
}
let frameNow = 0;
function loop(fn) { let last = 0; const f = (now) => { const dt = STILL ? 0 : Math.min(.05, (now - last) / 1000); last = now; frameNow = STILL ? 0 : now; fn(dt, frameNow); requestAnimationFrame(f); }; requestAnimationFrame(f); }
const glow = (x, px, py, r, c, a = 1) => { const g = x.createRadialGradient(px, py, 0, px, py, r); g.addColorStop(0, c); g.addColorStop(1, 'transparent'); x.globalAlpha = a; x.fillStyle = g; x.fillRect(px - r, py - r, r * 2, r * 2); x.globalAlpha = 1; };
const choices = (g, cls = 'btn') => { const s = main(g); return s.o ? s.o.map((o) => `<button class="${cls}" data-act="choose" data-v="${g.id}" data-a="${esc(o)}">${esc(o)}</button>`).join('') : ''; };
/** Sets html only when it changed, so a button under the pointer is not replaced while it is pressed. */
const put = (el, html) => { if (el._h !== html) { el._h = html; el.innerHTML = html; } };
const finished = (g) => main(g).st === 'rest' && /^Finished/.test(main(g).now);
document.addEventListener('keydown', (e) => { if (e.target.matches?.('input') || e.ctrlKey || e.altKey || e.metaKey) return; if (G[+e.key - 1]) pick(G[+e.key - 1].id); });
