// The house pages: ghosts that move between spots, can be clicked and dragged. A page gives o.spot(g, st, i) =>
// [x, y, scale], o.at(point, g) => what dropping there means, and o.paint(who) to light its rooms.
function house(o) {
  const svg = $('scene'), VERB = { read: 'will only read.', build: 'is building.', test: 'is running the tests.', rest: 'is paused.', needs: 'came to you.' };
  $('ghosts').innerHTML = G.map((g) => `<g class="mv gh" id="g-${g.id}" data-g="${g.id}" tabindex="0" role="button"></g>`).join('');
  $('tags').innerHTML = G.map((g) => `<g class="mv" id="t-${g.id}"></g>`).join('');
  let d = null;
  function draw() {
    const who = {}; for (const g of G) (who[main(g).st] ||= []).push(g);
    for (const g of G) {
      const m = main(g), el = $(`g-${g.id}`), tg = $(`t-${g.id}`), [x, y, k = 1] = o.spot(g, m.st, who[m.st].indexOf(g)), sel = ui.g === g.id, w = g.name.length * 7.7 + 22;
      if (el.dataset.st !== m.st) { el.dataset.st = m.st; el.innerHTML = `<rect x="-52" y="-68" width="104" height="124" fill="transparent"/><g class="float" style="animation-delay:-${G.indexOf(g) * .7}s">${ghostSVG(g.look, m.st)}</g>`; }
      el.setAttribute('aria-label', `${g.name}: ${DOING[m.st]}. ${m.now}`); el.setAttribute('aria-pressed', sel);
      tg.innerHTML = `${m.st === 'needs' ? `<g class="call"><path d="M0 -76l-8 -12h16z" fill="#ff8b3d"/><circle cy="-101" r="17" fill="#ff8b3d"/><text y="-93" text-anchor="middle" font-size="24" font-weight="800" fill="#fff">${m.o?.[0] === 'Accept' ? '!' : '?'}</text></g>` : ''}<g transform="translate(0 ${(o.tagY || 66) + (o.tagY !== 0 && who[m.st].length > 2 && who[m.st].filter((_, i) => o.spot(g, m.st, i)[0] < x).length % 2 ? 27 / k : 0)}) scale(${1 / k})"><rect class="tag ${sel ? 'sel' : ''}" x="${-w / 2}" y="-12" width="${w}" height="24" rx="12"/><text class="tagt ${sel ? 'sel' : ''}" y="5">${g.name}</text>${g.s.length > 1 ? g.s.map((s, i) => `<circle cx="${(i - (g.s.length - 1) / 2) * 12}" cy="19" r="4" fill="var(--${color(s.st)})"/>`).join('') : ''}</g>`;
      if (d?.el !== el || !d.moved) for (const n of [el, tg]) n.style.transform = `translate(${x}px, ${y}px) scale(${k})`;
    }
    o.paint?.(who);
  }
  const point = (e) => new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.getScreenCTM().inverse());
  $('ghosts').addEventListener('pointerdown', (e) => { const el = e.target.closest('.gh'); if (el) { d = { el, x: e.clientX, y: e.clientY }; el.setPointerCapture(e.pointerId); } });
  $('ghosts').addEventListener('pointermove', (e) => { if (!d || (!d.moved && Math.hypot(e.clientX - d.x, e.clientY - d.y) < 6)) return; d.moved = true; const p = point(e); for (const n of [d.el, $(`t-${d.el.dataset.g}`)]) { n.classList.add('drag'); n.style.transform = `translate(${p.x}px, ${p.y}px)`; } });
  const drop = (e) => { if (!d) return; const { el, moved } = d, g = ghost(el.dataset.g); d = null; for (const n of [el, $(`t-${g.id}`)]) n.classList.remove('drag'); if (ui.g !== g.id || !moved) pick(g.id);
    const st = moved && e.type === 'pointerup' && o.at(point(e), g), s = g.s[ui.s]; if (st && st !== s.st) { set(s, st, st === 'needs' ? { say: 'Here I am', need: 'You called. Here is where I am. What next?', o: ['Continue', 'Look closer'] } : {}); changed(); toast(`${g.name} ${VERB[st]}`); } else draw(); };
  $('ghosts').addEventListener('pointerup', drop); $('ghosts').addEventListener('pointercancel', drop);
  document.addEventListener('keydown', (e) => { const g = e.target.closest?.('.gh'); if (g && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); pick(g.dataset.g); } });
  start({ page: o.page, draw });
}
