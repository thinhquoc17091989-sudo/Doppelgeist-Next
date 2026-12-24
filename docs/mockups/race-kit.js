// What the three Race views share: ghosts that run along a path, wait in a queue, and show names and a call bubble.
// A page calls raceView({ page, theme, art, u, limit, zone, gap, at(t, k), rest(i), back(ctx), live?, places?, chip, loop, speed }).
// Every place is where the ghost's feet are, on a picture of 1200 by 720. u is the size of one pixel of the art.
const W = 1200, H = 720, FONT = 'Inter, "Segoe UI", sans-serif';
/** A plate with words, for a sign on the track. */
function plate(c, s, x, y, bg = '#1b1c20', fg = '#fff', size = 16) { c.font = `700 ${size}px ${FONT}`; const w = c.measureText(s).width + 22; c.fillStyle = bg; c.fillRect(Math.round(x - w / 2), y - 15, w, 30); c.fillStyle = fg; c.textAlign = 'center'; c.fillText(s, x, y + size * .36); }
/** A brush that paints on the art's own grid. */
const brush = (c, u) => (x, y, w, h, col) => { c.fillStyle = col; c.fillRect(Math.round(x) * u, Math.round(y) * u, Math.round(w) * u, Math.round(h) * u); };
/** A line through points, as at(0..1) => [x, y], with the place of every point on it. */
function line(pts, closed) {
  const out = [], n = pts.length, at = (i) => (closed ? pts[(i + n) % n] : pts[Math.max(0, Math.min(n - 1, i))]), mark = []; let len = 0;
  for (let i = 0; i < (closed ? n : n - 1); i++) for (let j = 0; j < 24; j++) { if (!j) mark.push(out.length); const t = j / 24, [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)]; out.push([0, 1].map((q) => .5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t * t + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t * t * t))); }
  out.push(closed ? out[0] : pts[n - 1]); const sum = [0]; for (let i = 1; i < out.length; i++) sum.push(len += Math.hypot(out[i][0] - out[i - 1][0], out[i][1] - out[i - 1][1]));
  return { pts: out, len, mark: mark.map((m) => sum[m] / len), at: (t) => { const d = (closed ? ((t % 1) + 1) % 1 : Math.max(0, Math.min(1, t))) * len; let lo = 0, hi = sum.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (sum[m] <= d) lo = m; else hi = m; } const f = (d - sum[lo]) / (sum[hi] - sum[lo] || 1); return [0, 1].map((q) => out[lo][q] + (out[hi][q] - out[lo][q]) * f); } };
}
function raceView(o) {
  sprite = o.art; if (o.ink) INKC = o.ink; document.documentElement.dataset.theme = o.theme; $('bar').innerHTML = dayBar(); $('ui').innerHTML = '<div id="chips"></div>';
  const x = canvas('c', W, H), bg = document.createElement('canvas'); bg.width = W; bg.height = H; o.back(bg.getContext('2d')); const speed = o.speed || .24; let R = [], P = {};
  const lerp = (a, b, k) => a + (b - a) * Math.min(1, k), size = () => (typeof o.u === 'function' ? o.u() : o.u);
  const reset = () => { came.clear(); R = G.map((g) => ({ g, t: null, m: main(g).st === 'rest' ? 1 : 0, al: null, next: 1, v: 0, px: 0, py: 0 })); };
  function draw() {
    P = o.places ? o.places() : crowd(o.limit);
    put($('chips'), Object.entries(P).filter(([, p]) => p.more.length).map(([st, p]) => { const [a, b] = o.chip[st]; return `<button class="over more" style="left:${a / W * 100}%;top:${b / H * 100}%" data-act="place" data-v="${st}" aria-label="${p.more.length} more: ${PLACE[st]}">${p.more.slice(0, 3).map((g) => icon(g.look)).join('')}<span>+${p.more.length}</span></button>`; }).join(''));
  }
  const slot = (k, st) => (o.places ? P.all.show.includes(k.g) ? 0 : -1 : P[st].show.indexOf(k.g));
  function move(k, st, i, dt) {
    const rest = st === 'rest', hid = i < 0; k.al = k.al === null ? +!hid : lerp(k.al, +!hid, STILL ? 1 : dt * 5); k.m = lerp(k.m, +rest, STILL ? 1 : dt * 3); if (rest) { k.v = 0; k.t = null; return; }
    const [z0, z1] = o.zone[st], end = hid ? z0 : z1 - i * (o.gap?.[st] || 0); if (k.t === null) k.t = Math.max(z0, end - (st === 'needs' ? 0 : (z1 - z0) * (o.gap ? .06 : .55))); if (STILL) { k.t = end; return; }
    let d = end - k.t; if (o.loop && d < -.4) d += 1; const far = d > z1 - z0 || d < -.02; k.next -= dt; if (far) k.v = Math.sign(d) * speed; else if (st === 'needs') k.v = d * 3; else { k.v *= Math.pow(.25, dt); if (k.next < 0) { k.next = 2.4 + (k.g.name.length % 5) * .5; k.v = Math.min(speed * .16, d * .8); } }
    const s = k.v * dt; k.t += d > 0 ? Math.min(d, s) : Math.max(d, Math.min(0, s)); if (o.loop && k.t >= 1) k.t -= 1;
  }
  function body(k, st, i, now) {
    if (k.al < .02) return; const u0 = size(), [rx, ry, rs = 1] = o.rest(Math.max(0, i), k), [tx, ty] = k.t === null ? [k.lx ?? rx, k.ly ?? ry] : o.at(k.t, k); if (k.t !== null) { k.lx = tx; k.ly = ty; } const u = u0 * (1 + (rs - 1) * k.m), f = Math.floor(now / 420 + k.g.name.length) % 2; k.u = u; k.px = tx + (rx - tx) * k.m; k.py = ty + (ry - ty) * k.m;
    const hop = STILL ? 0 : st === 'needs' ? -Math.round(Math.abs(Math.sin(now / 260 + i)) * 1.6) * u0 : st === 'rest' ? 0 : -f * u0 / 2; x.globalAlpha = k.al; o.under?.(x, k, st, u);
    if (Math.abs(k.v) > speed * .5 && k.t !== null) { x.fillStyle = ART[k.g.look].a; for (let j = 1; j < 6; j++) { const [a, b] = o.at(k.t - Math.sign(k.v) * (.02 + j * .011), k), q = Math.max(1, 4 - j * .6) * u0 * .8; x.globalAlpha = k.al * (.8 - j * .13); x.fillRect(a - q / 2, b - 5 * u0, q, q); } x.globalAlpha = k.al; }
    x.fillStyle = '#0000003d'; x.fillRect(Math.round(k.px - 6 * u), Math.round(k.py - u * .4), 12 * u, u * 1.4); x.imageSmoothingEnabled = false; x.drawImage(pic(k.g.look, st, f), Math.round(k.px - 14 * u), Math.round(k.py - 20 * u + hop), 28 * u, 24 * u); x.globalAlpha = 1;
  }
  function top(k, st) {
    if (k.al < .02) return; const sel = ui.g === k.g.id && !ui.place, n = k.g.s.length, m = main(k.g), u = k.u; x.globalAlpha = k.al; x.textAlign = 'left';
    if (!o.noNames) { x.font = `700 14px ${FONT}`; const nm = k.g.name, tw = x.measureText(nm).width, w = tw + 18 + (n > 1 ? 23 : 0), y = k.py + 17; x.fillStyle = sel ? '#ffffff' : '#14151fe6'; x.fillRect(Math.round(k.px - w / 2), y - 11, w, 22); x.fillStyle = sel ? '#14151f' : '#fff'; x.fillText(nm, k.px - w / 2 + 9, y + 5); if (n > 1) { x.fillStyle = k.g.s.some((s) => s.st === 'needs') ? '#ff9a4d' : '#c9cbe0'; x.fillRect(k.px + w / 2 - 24, y - 8, 18, 16); x.fillStyle = '#14151f'; x.textAlign = 'center'; x.font = `700 12px ${FONT}`; x.fillText(n, k.px + w / 2 - 15, y + 4.5); } }
    if (st === 'needs') { const side = o.noNames, px = side ? k.px + 15 * u + 14 : k.px, y = side ? k.py - 8 * u : k.py - 17.500 * u - 21, c = m.shots ? m.shots.length : m.o?.[0] === 'Accept' ? '!' : '?', b = 5; x.fillStyle = '#14151f'; x.fillRect(px - 19, y - 15, 38, 30); x.fillRect(px - 14, y - 20, 28, 40); x.fillStyle = '#ff9a4d'; x.fillRect(px - 14, y - 15, 28, 30); x.fillStyle = '#14151f'; if (!side) x.fillRect(px - b, y + 18, b * 2, b); x.font = `800 21px ${FONT}`; x.textAlign = 'center'; x.fillText(c, px, y + 7.5); } x.globalAlpha = 1;
  }
  const hit = (e) => { const r = $('c').getBoundingClientRect(), mx = (e.clientX - r.left) / r.width * W, my = (e.clientY - r.top) / r.height * H; return R.filter((k) => k.al > .5).map((k) => [Math.hypot(k.px - mx, k.py - 7 * k.u - my), k]).filter(([d, k]) => d < 12 * k.u).sort((a, b) => a[0] - b[0])[0]?.[1] || (o.pickAt && o.pickAt(mx, my)); };
  reset(); start({ page: o.page, pages: PAGES, draw, reset }); $('c').addEventListener('click', (e) => { const k = hit(e); if (k) pick(k.g.id); }); $('c').addEventListener('pointermove', (e) => { $('c').style.cursor = hit(e) ? 'pointer' : ''; });
  loop((dt, now) => { x.imageSmoothingEnabled = false; x.drawImage(bg, 0, 0); o.live?.(x, now); const l = R.map((k) => { const st = main(k.g).st, i = slot(k, st); move(k, st, i, dt); return [k, st, i]; }).sort((a, b) => a[0].py - b[0].py); for (const q of l) body(...q, now); for (const [k, st] of l) top(k, st); });
  return { R: () => R, move, slot };
}
