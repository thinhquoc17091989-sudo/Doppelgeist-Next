// Shared by idle-farm.html, idle-build.html and idle-hunt.html: pixel drawing, the shop, saving and the demo AI.
const W = 640, H = 360, $ = (id) => document.getElementById(id);
document.head.insertAdjacentHTML('beforeend', `<style>
* { box-sizing: border-box; } body { margin: 0; font: 13px/1.35 Consolas, "Cascadia Mono", monospace; background: #1a1628; color: #f6f1ff; }
button { font: inherit; color: inherit; background: #2e2848; border: 2px solid #4d456f; padding: 5px 10px; cursor: pointer; }
button:hover:not(:disabled) { border-color: #ffd36b; } button:disabled { opacity: .45; cursor: default; } button.on { background: #ffd36b; border-color: #ffd36b; color: #241d3c; }
nav, .demo { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; padding: 8px 12px; } nav a { color: #f6f1ff; text-decoration: none; border: 2px solid #4d456f; padding: 5px 10px; } nav a.on { background: #ffd36b; border-color: #ffd36b; color: #241d3c; }
.demo { border-top: 2px dashed #4d456f; color: #ada4cc; } .gap { flex: 1; }
main { display: grid; grid-template-columns: minmax(0, 1fr) 320px; gap: 10px; padding: 0 12px 10px; } @media (max-width: 900px) { main { grid-template-columns: 1fr; } }
.hud { display: flex; flex-wrap: wrap; gap: 18px; align-items: baseline; margin-bottom: 6px; } #money { font-size: 24px; color: #ffd36b; font-weight: bold; }
.stage { position: relative; } #game { width: 100%; display: block; image-rendering: pixelated; border: 2px solid #4d456f; cursor: pointer; }
#under { margin-top: 6px; display: flex; flex-wrap: wrap; gap: 6px; }
#shop { display: flex; flex-direction: column; gap: 5px; max-height: 640px; overflow-y: auto; }
#shop button { display: flex; gap: 8px; align-items: center; text-align: left; } #shop button span { flex: 1; } #shop b, #shop small { display: block; } #shop small { color: #ada4cc; } #shop em { font-style: normal; color: #ffd36b; } #shop img { width: 40px; height: 40px; object-fit: contain; image-rendering: pixelated; } #shop img:not([src]) { display: none; }
#shop h4 { margin: 6px 0 0; color: #ada4cc; font-weight: normal; }
#toast { position: absolute; left: 50%; bottom: 10px; transform: translateX(-50%); background: #ffd36b; color: #241d3c; padding: 5px 12px; white-space: nowrap; display: none; }
#need { position: absolute; inset: 0; display: none; place-content: center; justify-items: center; gap: 10px; background: rgba(10, 8, 20, .78); } #need img { width: 140px; image-rendering: pixelated; }
#log { color: #ff8f8f; margin: 0 12px; }
</style>`);
document.body.insertAdjacentHTML('afterbegin', `<nav>${[['farm', '1 · Moonberry Farm'], ['build', '2 · Block Builder'], ['hunt', '3 · Ghost Hunt']].map(([k, n]) => `<a href="idle-${k}.html" class="${location.pathname.endsWith(`idle-${k}.html`) ? 'on' : ''}">${n}</a>`).join('')}<span class="gap"></span><button id="reset">Start again</button></nav>
<main><section><div class="hud"><span id="money"></span><span id="rate"></span><span id="info"></span></div><div class="stage"><canvas id="game" width="640" height="360"></canvas><div id="toast"></div><div id="need"></div></div><div id="under"></div></section><aside id="shop"></aside></main>
<div class="demo">Demo controls (not part of the game): <button id="ai"></button><button id="turn">AI finishes a turn</button><button id="ask">AI needs you</button><button id="speed">Speed ×1</button><button id="skip">Skip 5 minutes</button></div><pre id="log"></pre>`);
onerror = (m, f, line) => { $('log').textContent += `ERROR ${m} line ${line}\n`; };

const cv = $('game'), g = cv.getContext('2d'); g.imageSmoothingEnabled = false;
const INKLINE = '#2a2240';
const rect = (x, y, w, h, c, ctx = g) => { ctx.fillStyle = c; ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
/** A filled ellipse with hard pixel edges. */
const ell = (cx, cy, rx, ry, c, ctx = g) => { ctx.fillStyle = c; for (let y = -Math.floor(ry); y <= ry; y++) { const half = Math.round(rx * Math.sqrt(Math.max(0, 1 - (y * y) / (ry * ry + 0.5)))); ctx.fillRect(Math.round(cx) - half, Math.round(cy) + y, half * 2 + 1, 1); } };
const cache = new Map();
/** Draws once with fn, puts a one pixel dark line round everything, and keeps it. */
function make(key, w, h, fn, line = INKLINE) {
  if (cache.has(key)) return cache.get(key);
  const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d', { willReadFrequently: true }); fn(x);
  if (line) { const d = x.getImageData(0, 0, w, h).data, solid = (i, j) => i >= 0 && j >= 0 && i < w && j < h && d[(j * w + i) * 4 + 3] > 200; x.fillStyle = line; for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (!solid(i, j) && (solid(i + 1, j) || solid(i - 1, j) || solid(i, j + 1) || solid(i, j - 1))) x.fillRect(i, j, 1, 1); }
  cache.set(key, c); return c;
}
/** A sprite from rows of letters. */
const rows = (key, list, col, line) => make(key, Math.max(...list.map((r) => r.length)) + 2, list.length + 2, (x) => list.forEach((r, j) => [...r].forEach((ch, i) => { if (col[ch]) rect(i + 1, j + 1, 1, 1, col[ch], x); })), line);
/** x,y is the middle of the bottom edge. */
const put = (img, x, y, s = 1, flip = false) => { g.save(); g.translate(Math.round(x), Math.round(y)); if (flip) g.scale(-1, 1); g.drawImage(img, Math.round(-img.width * s / 2), -img.height * s, img.width * s, img.height * s); g.restore(); };
const fmt = (n) => { if (n < 1000) return String(Math.floor(n)); const u = ['', 'K', 'M', 'B', 'T']; const e = Math.min(4, Math.floor(Math.log10(n) / 3)); const v = n / 1000 ** e; return (v < 100 ? Math.floor(v * 10) / 10 : Math.floor(v)) + u[e]; };

const kit = { sessions: 3, speed: 1, clock: 0, frame: 0, floats: [], toastT: 0, needs: false };
const boost = () => 1 + 0.5 * Math.min(kit.sessions, 3);
const toast = (s) => { $('toast').textContent = s; $('toast').style.display = 'block'; kit.toastT = 2.5; };
const float = (s, x, y, c = '#ffd36b') => { if (kit.floats.length < 50) kit.floats.push({ s, x, y, c, t: 1 }); };

/** cfg: key, unit, fresh(), rate(s), tick(s, dt), items(s), draw(s, dt), click(s, x, y), turn(s), info(s), under(s), needName */
function start(cfg) {
  const q = new URLSearchParams(location.search), testing = q.has('skip'), KEY = `idle-${cfg.key}-v2`;
  let s = cfg.fresh(), shopKey = '', underKey = '', list = [];
  if (!testing) try { s = Object.assign(s, JSON.parse(localStorage.getItem(KEY))); } catch { /* no saved game */ }
  const persist = () => { if (!testing) try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* storage off */ } };
  function ui() {
    $('money').textContent = `${fmt(s.money)} ${cfg.unit}`; $('rate').textContent = cfg.rate ? `${fmt(cfg.rate(s))} per second` : '';
    $('info').textContent = cfg.info?.(s) ?? ''; $('ai').textContent = `AI sessions working: ${kit.sessions}`;
    list = cfg.items(s);
    const key = list.map((i) => i.id || i.head).join();
    if (key !== shopKey) { shopKey = key; $('shop').innerHTML = list.map((i) => (i.head ? '<h4></h4>' : `<button data-id="${i.id}"><img alt=""><span><b></b><small></small></span><em></em></button>`)).join(''); }
    [...$('shop').children].forEach((el, n) => {
      const i = list[n]; if (i.head) { el.textContent = i.head; return; }
      const [img, span, em] = el.children; if (i.icon && img.getAttribute('src') !== i.icon) img.src = i.icon;
      span.children[0].textContent = i.name; span.children[1].textContent = i.sub; em.textContent = i.label ?? fmt(i.cost);
      el.disabled = !!i.blocked || s.money < (i.cost ?? 0);
    });
    const u = cfg.under?.(s) ?? [], uk = u.map((t) => t.name + !!t.on).join();
    if (uk !== underKey) { underKey = uk; $('under').replaceChildren(...u.map((t) => { const b = document.createElement('button'); b.textContent = t.name; b.className = t.on ? 'on' : ''; b.onclick = () => { t.run?.(); ui(); }; return b; })); }
  }
  function buy(id) { const i = list.find((x) => x.id === id); if (!i || i.blocked || s.money < (i.cost ?? 0)) return; s.money -= i.cost ?? 0; i.buy(); persist(); ui(); }
  const step = (dt) => { kit.clock += dt; cfg.tick(s, dt); };
  function paint(dt) {
    kit.frame = Math.floor(kit.clock * 2) % 2; cfg.draw(s, dt);
    for (const f of kit.floats) { g.font = 'bold 11px Consolas, monospace'; g.textAlign = 'center'; const y = f.y - (1 - f.t) * 22; g.fillStyle = INKLINE; g.fillText(f.s, f.x + 1, y + 1); g.fillStyle = f.c; g.fillText(f.s, f.x, y); f.t -= dt; }
    kit.floats = kit.floats.filter((f) => f.t > 0); ui();
  }
  $('shop').onclick = (e) => { const b = e.target.closest('button'); if (b) buy(b.dataset.id); };
  cv.onclick = (e) => { const r = cv.getBoundingClientRect(); cfg.click?.(s, (e.clientX - r.left) * W / r.width, (e.clientY - r.top) * H / r.height); ui(); };
  $('reset').onclick = () => { if (!confirm('Lose all progress in this game?')) return; s = cfg.fresh(); persist(); };
  $('ai').onclick = () => { kit.sessions = (kit.sessions + 1) % 6; ui(); };
  $('turn').onclick = () => { cfg.turn(s); ui(); };
  $('speed').onclick = () => { kit.speed = kit.speed === 1 ? 5 : 1; $('speed').textContent = `Speed ×${kit.speed}`; };
  $('skip').onclick = () => { for (let t = 0; t < 600; t++) step(0.5); kit.floats = []; };
  $('ask').onclick = () => {
    kit.needs = true; const img = new Image(); img.src = picture('lantern-b', 'needs', 0, 6).toDataURL(); img.alt = '';
    const b = document.createElement('button'); b.textContent = 'Open session'; b.className = 'on'; b.onclick = () => { kit.needs = false; $('need').style.display = 'none'; };
    $('need').replaceChildren(img, `${cfg.needName ?? 'OmniFlowExe'} needs you`, b); $('need').style.display = 'grid';
  };
  // ?skip=600 lets a simple player buy the cheapest thing for 600 seconds, to check pacing and pictures.
  for (let t = 0; t < Number(q.get('skip') || 0); t++) { step(1); if (t % 4 === 0) cfg.turn(s, true); list = cfg.items(s); const c = list.filter((i) => !i.head && !i.blocked && i.cost > 0 && i.cost <= s.money).sort((a, b) => a.cost - b.cost)[0]; if (c) buy(c.id); }
  kit.floats = []; $('toast').style.display = 'none';
  let last = performance.now(), saved = 0;
  const frameOnce = () => {
    const now = performance.now(), dt = Math.min(0.2, (now - last) / 1000); last = now;
    for (let i = 0; i < kit.speed; i++) step(dt);
    if (kit.toastT && (kit.toastT -= dt) <= 0) { kit.toastT = 0; $('toast').style.display = 'none'; }
    if ((saved += dt) > 3) { saved = 0; persist(); }
    paint(dt);
  };
  paint(0.05); setInterval(frameOnce, 50);
  return () => s;
}
