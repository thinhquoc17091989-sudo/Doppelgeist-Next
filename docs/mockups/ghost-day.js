// For the second Studio and Race: a normal day (5 tools) and a busy day (15 tools), what happens when many ghosts
// are in one place, and the screen where you review many designs. Load after ghost-kit.js and ghost-art.js.
Object.assign(ART, {
  'lantern-b': { a: '#d9a520', d: '#8a6410', l: '#fff8dc', t: '#ffe79a' }, 'lantern-c': { a: '#c456c9', d: '#7c2a80', l: '#fdeefe', t: '#efb6f1' },
  'scholar-b': { a: '#1fa3a8', d: '#0f6569', l: '#e2fafa', t: '#9fe3e5' }, 'scholar-c': { a: '#5c9c93', d: '#2f625b', l: '#ebf7f5', t: '#bfe0db' },
  'rider-b': { a: '#d9534a', d: '#8f2b25', l: '#ffeceb', t: '#ffb9b3' }, 'rider-c': { a: '#4a5fc9', d: '#2a3889', l: '#e9ecff', t: '#b7c1f7' },
  'tinker-b': { a: '#6f7f99', d: '#414e64', l: '#eef2f8', t: '#c3cedf' }, 'tinker-c': { a: '#a9744a', d: '#6b4425', l: '#f8efe6', t: '#e3c3a5' },
  'gardener-b': { a: '#86ad35', d: '#50701a', l: '#f4fbe2', t: '#d3e8a0' }, 'gardener-c': { a: '#e08a6a', d: '#9c4c30', l: '#fff0ea', t: '#fcd0bf' },
});
for (const k of Object.keys(ART)) HATS[k] ||= HATS[k.split('-')[0]];

// ---- Designs to review (drawn here as small sample screens)
const LAYOUT = {
  list: ['One list', 'Everything on one page, with a heading for each group'], cards: ['Cards', 'One card for each group, side by side'], tabs: ['Tabs', 'One group at a time'],
  split: ['Menu and details', 'Groups on the left, the text on the right'], timeline: ['Timeline', 'Newest first, the group is a label'], board: ['Filter buttons', 'Pick a group to filter the tiles'],
};
const APP = {
  pha: { t: 'Lessons', c: '#6d4fc4', g: [['Login', ['Check when a token expires', 'Lock after five tries']], ['Payments', ['Retry a failed payment', 'Round after the tax']], ['Search', ['Index new fields', 'Limit long queries']]] },
  quiz: { t: 'My quizzes', c: '#5f8020', g: [['History', ['The Roman roads', 'Kings and queens']], ['Biology', ['Parts of a cell', 'Birds of Europe']], ['Music', ['Name the composer', 'Keys and scales']]] },
};
function shot(id, kind) {
  const { t, c, g } = APP[id], T = (x, y, s, o = '') => `<text x="${x}" y="${y}" ${o || 'fill="#2b2b38"'}>${s}</text>`, R = (x, y, w, h, f, r = 4, o = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${f}" ${o}/>`, B = 'fill="#2b2b38" font-weight="700"', M = 'fill="#6a6a7c" font-size="9"', W = 'fill="#fff" font-weight="700"', line = 'stroke="#d9d9e3"';
  const all = g.flatMap(([n, l]) => l.map((x) => [n, x]));
  const body = {
    list: () => g.map(([n, l], i) => T(16, 52 + i * 50, n, B) + l.map((x, j) => R(16, 57 + i * 50 + j * 16, 288, 14, '#fff', 3, line) + T(22, 67 + i * 50 + j * 16, x, 'fill="#2b2b38" font-size="9"')).join('')).join(''),
    cards: () => g.map(([n, l], i) => R(16 + i * 98, 42, 92, 140, '#fff', 6, line) + R(16 + i * 98, 42, 92, 22, c, 6) + T(24 + i * 98, 57, n, W) + l.map((x, j) => { const [a, b] = [x.split(' ').slice(0, 2).join(' '), x.split(' ').slice(2).join(' ')]; return T(24 + i * 98, 84 + j * 40, a, 'fill="#2b2b38" font-size="9.500"') + T(24 + i * 98, 96 + j * 40, b, 'fill="#2b2b38" font-size="9.500"'); }).join('')).join(''),
    tabs: () => g.map(([n], i) => R(16 + i * 74, 42, 70, 20, i ? '#e6e6ee' : c, 5) + T(51 + i * 74, 56, n, `${i ? 'fill="#2b2b38"' : W} text-anchor="middle"`)).join('') + g[0][1].map((x, j) => R(16, 70 + j * 46, 288, 40, '#fff', 6, line) + T(28, 87 + j * 46, x, B) + T(28, 100 + j * 46, 'Learned two weeks ago', M)).join(''),
    split: () => R(0, 32, 96, 168, '#e9e9f1', 0) + g.map(([n, l], i) => (i ? '' : R(8, 42, 80, 22, '#fff', 5)) + T(16, 57 + i * 28, n, i ? '' : B) + T(76, 57 + i * 28, l.length, M)).join('') + T(112, 58, g[0][1][0], B) + [0, 1, 2, 3].map((i) => R(112, 70 + i * 13, [188, 170, 180, 96][i], 6, '#d3d3de', 3)).join('') + R(112, 134, 80, 22, c, 5) + T(152, 149, 'Open', `${W} text-anchor="middle"`),
    timeline: () => `<path d="M26 46V186" stroke="#c9c9d6" stroke-width="2"/>` + all.slice(0, 5).map(([n, x], i) => `<circle cx="26" cy="${54 + i * 29}" r="5" fill="${c}"/>` + T(42, 58 + i * 29, x, B) + R(238, 47 + i * 29, 62, 15, '#e6e6ee', 7) + T(269, 58 + i * 29, n, 'fill="#4a4a5a" font-size="9" text-anchor="middle"')).join(''),
    board: () => ['All', ...g.map((x) => x[0])].map((n, i) => R(16 + i * 62, 42, 57, 18, i ? '#fff' : c, 9, i ? line : '') + T(44 + i * 62, 55, n, `${i ? 'fill="#2b2b38"' : 'fill="#fff"'} font-size="9" text-anchor="middle"`)).join('') + all.slice(0, 4).map(([n, x], i) => R(16 + (i % 2) * 147, 70 + (i >> 1) * 58, 141, 52, '#fff', 6, line) + T(26 + (i % 2) * 147, 90 + (i >> 1) * 58, x, 'fill="#2b2b38" font-size="9.500" font-weight="700"') + T(26 + (i % 2) * 147, 106 + (i >> 1) * 58, n, M)).join(''),
  }[kind]();
  return `<rect width="320" height="200" fill="#f6f6fa"/><g font-size="10.500" font-family="Inter,'Segoe UI',sans-serif"><rect width="320" height="32" fill="#fff"/><path d="M0 32H320" stroke="#dcdce6"/><circle cx="20" cy="16" r="6" fill="${c}"/><text x="34" y="20" font-size="12" font-weight="700" fill="#2b2b38">${t}</text>${body}</g>`;
}
const shotSVG = (g, k) => `<svg viewBox="0 0 320 200" role="img" aria-label="Design: ${LAYOUT[k][0]}">${shot(g.id, k)}</svg>`;

// ---- The two days
const DESIGNS = (n) => ({ shots: Object.keys(LAYOUT).slice(0, n), need: `${n} designs are ready. Which one should I build?`, now: `Has ${n} designs to show you`, o: [] });
Object.assign(G[1].s[0], DESIGNS(6), { did: ['Read the panel', 'Drew six designs'] });
const NORMAL = structuredClone(G);
const DONE = { st: 'needs', now: 'Ready to show you', need: 'I am finished. Is this what you wanted?', o: ['Accept', 'Not yet'] };
const T = (id, name, look, t, asked, did, x) => ({ id, name, look, parts: [], s: [{ t, asked, did, ...x }] }), BUILD = { st: 'build', now: 'Making the change' };
const EXTRA = [
  T('quiz', 'Quiz Builder', 'gardener-b', 'New start page', 'Show my quizzes in a clearer way.', ['Drew four designs'], { st: 'needs', ...DESIGNS(4) }),
  T('inv', 'Invoice Reader', 'lantern-b', 'Read scanned invoices', 'Read invoices from a scan too.', ['Read three samples'], { st: 'needs', now: 'Has a question', need: 'Two totals are on this scan. Which one counts?', o: ['The last one', 'Ask each time'] }),
  T('park', 'Parking Finder', 'rider-b', 'Show free places', 'Show how many places are free.', ['Added the counter', 'Tests ran'], DONE),
  T('note', 'Meeting Notes', 'scholar-b', 'Find action items', 'List what each person promised.', ['Read the notes format'], { st: 'needs', now: 'Has a question', need: 'Should a task without a name be listed?', o: ['Yes', 'No'] }),
  T('price', 'Price Watch', 'tinker-b', 'Weekly price email', 'Email me when a price drops.', ['Wrote the email', 'Tests ran'], DONE),
  T('photo', 'Photo Sorter', 'lantern-c', 'Find copies', 'Find photos I have twice.', ['Read the sorter'], BUILD), T('unit', 'Unit Converter', 'tinker-c', 'Add cooking units', 'Add cups and spoons.', ['Read the unit list'], BUILD),
  T('recipe', 'Recipe Box', 'gardener-c', 'Shopping list', 'Make a shopping list from a recipe.', ['Read the recipes'], BUILD), T('trip', 'Trip Planner', 'rider-c', 'Rainy day ideas', 'Suggest indoor places when it rains.', ['Read the planner'], BUILD),
  T('vocab', 'Word Cards', 'scholar-c', 'Practice mode', 'Repeat the words I got wrong.', ['Read the cards'], BUILD),
];
const DOPPEL = [['Export to a web page', 'needs', { now: 'Has a question', need: 'Should the page work without internet?', o: ['Yes', 'No'] }], ['Faster first scan', 'test', { now: 'Running the tests' }], ['Clearer error texts', 'read', { now: 'Reading the code' }], ['Dark theme', 'rest', { now: 'Paused by you' }]].map(([t, st, x]) => ({ t, st, asked: `${t}.`, did: ['Read the code'], ...x }));
let busyDay = false;
function setDay(b) { busyDay = b; const d = structuredClone(b ? [...NORMAL, ...EXTRA] : NORMAL); if (b) d[0].s.push(...structuredClone(DOPPEL)); G.splice(0, G.length, ...d); ui.g = 'pha'; ui.s = 0; ui.place = null; opts.reset?.(); changed(); document.querySelectorAll('[data-act=day]').forEach((n) => n.setAttribute('aria-pressed', (n.dataset.v === 'busy') === b)); }

// ---- Many ghosts in one place: the first ones stand there, the others wait behind one "+N" button
const came = new Map(); let seq = 0;
/** Per kind of work: show (at most limit[st] ghosts, first come first) and more. The one you picked is always shown. */
function crowd(limit) {
  const o = {}; for (const st of RANK) o[st] = { all: [], show: [], more: [] };
  for (const g of G) { const st = main(g).st, c = came.get(g.id); if (!c || c.st !== st) came.set(g.id, { st, n: seq++ }); o[st].all.push(g); }
  for (const st of RANK) { const p = o[st]; p.all.sort((a, b) => came.get(a.id).n - came.get(b.id).n); p.show = p.all.slice(0, limit[st]); p.more = p.all.slice(limit[st]); const i = p.more.findIndex((g) => g.id === ui.g); if (i >= 0) { const [g] = p.more.splice(i, 1), last = p.show.pop(); p.show.push(g); if (last) p.more.unshift(last); } }
  return o;
}
const PLACE = { needs: 'Needs you', read: 'Reading', build: 'Building', test: 'Testing', rest: 'Resting', all: 'All tools' };
const waiting = () => G.filter((g) => main(g).st === 'needs').sort((a, b) => (came.get(a.id)?.n ?? 0) - (came.get(b.id)?.n ?? 0));
const pickKit = pick; pick = (id) => { ui.place = null; pickKit(id); };
Object.assign(ACT, { pick: (v) => pick(v), place: (v) => { ui.place = v; side(); }, day: (v) => setDay(v === 'busy'), next: () => { const w = waiting(), i = w.findIndex((g) => g.id === ui.g); if (w.length) pick(w[(i + 1) % w.length].id); }, review: (v) => openReview(v) });

const strip = (g, s, n = 3) => `<button class="strip" data-act="review" data-v="${g.id}" aria-label="Review ${s.shots.length} designs from ${g.name}">${s.shots.slice(0, n).map((k) => shotSVG(g, k)).join('')}${s.shots.length > n ? `<span>+${s.shots.length - n}</span>` : ''}</button>`;
const asks = (g, s, cls = 'btn') => (s.shots ? `${strip(g, s)}<div class="row"><button class="${cls}" data-act="review" data-v="${g.id}">Review ${s.shots.length} designs</button></div>` : `<div class="row">${s.o.map((o) => `<button class="${cls}" data-act="choose" data-v="${g.id}" data-i="${g.s.indexOf(s)}" data-a="${esc(o)}">${esc(o)}</button>`).join('')}</div>`);
ACT.choose = (v, d) => { const g = ghost(v), i = +d.i; ui.g = v; ui.s = i; answer(g, g.s[i], d.a); };
side = () => {
  const draft = $('msg')?.value || '', had = document.activeElement?.id === 'msg', k = document.activeElement?.dataset?.k;
  if (ui.place) {
    const l = ui.place === 'all' ? [...G].sort((a, b) => RANK.indexOf(main(a).st) - RANK.indexOf(main(b).st)) : ui.place === 'needs' ? waiting() : G.filter((g) => main(g).st === ui.place);
    $('side').innerHTML = `<h2>${PLACE[ui.place]}</h2><p class="muted">${l.length} tool${l.length === 1 ? '' : 's'}${ui.place === 'needs' ? ', longest wait first' : ''}</p><div class="sess people">${l.map((g) => `<button data-act="pick" data-v="${g.id}" data-k="p-${g.id}">${icon(g.look, main(g).st)}<span><b>${g.name}</b><small>${esc(main(g).now)}</small></span></button>`).join('')}</div>`; return;
  }
  const g = ghost(ui.g), s = g.s[ui.s], many = g.s.length > 3, order = g.s.map((x, i) => [x, i]).sort((a, b) => RANK.indexOf(a[0].st) - RANK.indexOf(b[0].st));
  $('side').innerHTML = `<div class="who">${icon(g.look)}<div><h2>${g.name}</h2><p class="muted">${g.s.length} session${g.s.length > 1 ? 's' : ''} in this folder</p></div></div>
    <div class="sess ${many ? 'many' : ''}">${order.map(([x, i]) => `<button data-act="sess" data-v="${i}" data-k="sess${i}" aria-pressed="${i === ui.s}"><span class="dot ${color(x.st)}"></span><span><b>${esc(x.t)}</b><small>${DOING[x.st]}</small></span></button>`).join('')}</div>
    ${s.need ? `<div class="ask"><b>${esc(s.need)}</b>${asks(g, s)}</div>` : ''}
    <h3>You asked</h3><p>${esc(s.asked)}</p><h3>Done so far</h3><ul>${s.did.slice(-4).map((d) => `<li>${esc(d)}</li>`).join('')}</ul>${s.need ? '' : `<h3>Now</h3><p>${esc(s.now)}</p>`}
    <button class="btn primary" data-act="jump" data-k="jump">Go to this session</button>${EMBED ? `<button class="btn wide" data-act="open" data-k="open">Open ${g.name}</button>` : ''}
    <h3>Tell it something</h3><form class="row" style="margin-top:0" id="tell"><input id="msg" autocomplete="off" aria-label="Message to ${g.name}"><button class="btn">Send</button></form>
    <h3>Give it an order</h3><div class="row" style="margin-top:0">${[['read', 'Just read'], ['build', 'Build'], ['test', 'Test'], ['rest', 'Rest']].map(([r, n]) => `<button class="btn" data-act="order" data-v="${r}" data-k="o-${r}" aria-pressed="${s.st === r}">${n}</button>`).join('')}</div>`;
  $('msg').value = draft; if (had) $('msg').focus(); else if (k) document.querySelector(`#side [data-k="${k}"]`)?.focus();
};
const setKit = set; set = (s, st, x) => { delete s.shots; delete s.marks; setKit(s, st, x); };

// ---- Review many designs: see all, look at one, put the ones you keep side by side, choose
document.body.insertAdjacentHTML('beforeend', '<dialog id="rv" aria-label="Review designs"></dialog>');
let rv = null; const withShots = () => waiting().filter((g) => g.s.some((s) => s.shots));
function openReview(id) { const g = ghost(id), s = g.s.find((x) => x.shots); if (!s) return; s.marks ||= {}; rv = { g, s, view: 'all', i: 0 }; drawReview(); if (!$('rv').open) $('rv').showModal(); }
function drawReview() {
  const { g, s, view, i } = rv, kept = s.shots.filter((k) => s.marks[k] === 'keep'), draft = $('note')?.value || '', other = withShots().find((x) => x !== g), f = document.activeElement?.dataset?.f;
  const mark = (k, v, n) => `<button class="btn" data-act="mark" data-v="${k}" data-m="${v}" data-f="${v}-${k}" aria-pressed="${s.marks[k] === v}">${n}</button>`, name = (k) => `<b>${LAYOUT[k][0]}</b><small>${LAYOUT[k][1]}</small>`, k = s.shots[i];
  const body = view === 'all' ? `<div class="rgrid">${s.shots.map((x, j) => `<div class="rcard ${s.marks[x] || ''}"><button class="pic" data-act="look" data-v="${j}" data-f="look${j}" aria-label="Look at ${LAYOUT[x][0]}">${shotSVG(g, x)}</button><div class="cap"><div>${name(x)}</div><div class="row">${mark(x, 'keep', 'Keep')}${mark(x, 'drop', 'Drop')}</div></div></div>`).join('')}</div>`
    : view === 'one' ? `<div class="rone"><button class="btn arrow" data-act="step" data-v="-1" data-f="prev" aria-label="Previous design">‹</button><div class="big rcard ${s.marks[k] || ''}">${shotSVG(g, k)}</div><button class="btn arrow" data-act="step" data-v="1" data-f="next" aria-label="Next design">›</button></div><div class="under"><div>${name(k)}</div><div class="row">${mark(k, 'keep', 'Keep')}${mark(k, 'drop', 'Drop')}<button class="btn primary" data-act="take" data-v="${k}">Build this one</button></div></div><div class="film">${s.shots.map((x, j) => `<button class="rcard ${s.marks[x] || ''}" data-act="look" data-v="${j}" data-f="film${j}" aria-pressed="${j === i}" aria-label="${LAYOUT[x][0]}">${shotSVG(g, x)}</button>`).join('')}</div>`
      : kept.length ? `<div class="rside" style="--n:${Math.min(3, kept.length)}">${kept.map((x) => `<div><div class="rcard keep">${shotSVG(g, x)}</div><div class="cap"><div>${name(x)}</div><div class="row">${mark(x, 'drop', 'Drop')}<button class="btn primary" data-act="take" data-v="${x}">Build this one</button></div></div></div>`).join('')}</div>` : '<p class="empty">Nothing kept yet. Press Keep on the designs you like, and they appear here next to each other.</p>';
  $('rv').innerHTML = `<header>${icon(g.look)}<div class="ttl"><h2>${g.name}: ${esc(s.t)}</h2><p class="muted">${s.shots.length} designs, ${s.shots.filter((x) => s.marks[x]).length} looked at</p></div><div class="seg">${[['all', 'All'], ['one', 'One by one'], ['side', `Side by side (${kept.length})`]].map(([v, n]) => `<button data-act="view" data-v="${v}" data-f="v-${v}" aria-pressed="${v === view}">${n}</button>`).join('')}</div><button class="btn" data-act="shut">Close</button></header>
    <div class="rbody">${body}</div><footer><input id="note" autocomplete="off" aria-label="What should change?" placeholder="What should change?"><button class="btn" data-act="redo">Ask for new designs</button>${other ? `<button class="btn" data-act="review" data-v="${other.id}">Next: ${other.name}</button>` : ''}</footer>`;
  $('note').value = draft; if (f) $('rv').querySelector(`[data-f="${f}"]`)?.focus();
}
const endReview = (did, msg) => { const { g, s } = rv, note = $('note').value.trim(), nx = withShots().find((x) => x !== g); s.did.push(did + (note ? ` Note: ${note}` : '')); set(s, 'build'); ui.g = g.id; ui.s = g.s.indexOf(s); ui.place = null; $('note').value = ''; if (nx) openReview(nx.id); else { $('rv').close(); rv = null; } changed(); toast(nx ? `${msg} Next: ${nx.name}.` : msg); };
Object.assign(ACT, {
  view: (v) => { rv.view = v; drawReview(); }, look: (v) => { rv.view = 'one'; rv.i = +v; drawReview(); }, step: (v) => { rv.i = (rv.i + +v + rv.s.shots.length) % rv.s.shots.length; drawReview(); }, shut: () => $('rv').close(),
  mark: (k, d) => { const m = rv.s.marks; if (m[k] === d.m) delete m[k]; else m[k] = d.m; if (rv.view === 'one' && m[k] && rv.i < rv.s.shots.length - 1) rv.i++; drawReview(); },
  take: (k) => endReview(`You chose the design "${LAYOUT[k][0]}".`, `${rv.g.name} builds "${LAYOUT[k][0]}".`), redo: () => { if (!$('note').value.trim()) { $('note').focus(); $('note').placeholder = 'First say what should change'; return; } endReview('You asked for new designs.', `${rv.g.name} draws new designs.`); },
});
$('rv').addEventListener('keydown', (e) => { e.stopPropagation(); if (e.target.matches('input') || e.ctrlKey || e.metaKey || e.altKey || rv?.view !== 'one') return; const k = rv.s.shots[rv.i]; if (e.key === 'ArrowLeft') ACT.step(-1); else if (e.key === 'ArrowRight') ACT.step(1); else if (e.key === 'k') ACT.mark(k, { m: 'keep' }); else if (e.key === 'd') ACT.mark(k, { m: 'drop' }); });
// ---- Inside the GUI (gui.html): no header of its own, and both sides share one state
const QUERY = new URLSearchParams(location.search), EMBED = QUERY.has('embed'), tellGui = (m) => parent.postMessage(m, '*'); let heard = false, synced = false;
const keepTheme = (k) => { try { localStorage.setItem('ghost-theme', k); } catch { /* a page without storage starts in Night */ } };
const savedTheme = () => { let k = QUERY.get('theme'); try { k ||= localStorage.getItem('ghost-theme'); } catch { /* same */ } return ['night', 'paper', 'quiet'].includes(k) ? k : 'night'; };
if (EMBED) {
  document.documentElement.classList.add('embed'); const kit = changed; changed = () => { kit(); if (synced && !heard) tellGui({ ghosts: G }); }; ACT.open = () => tellGui({ open: ui.g });
  addEventListener('message', (e) => { if (e.source !== parent || !e.data?.set) return; heard = synced = true; G.splice(0, G.length, ...e.data.set); ui.demo = !e.data.still; opts.reset?.(); pick(ghost(e.data.pick) ? e.data.pick : G[0].id); heard = false; }); addEventListener('load', () => tellGui({ ready: true }));
}
const PAGES = [['gui.html', 'Whole app'], ['race-circuit.html', 'Circuit'], ['race-sprint.html', 'Sprint'], ['race-climb.html', 'Climb'], ['race-2.html', 'Oval'], ['my-ghosts.html', 'My ghosts']];
const dayBar = () => `<div class="seg"><button data-act="day" data-v="normal" aria-pressed="true">Normal day: 5 tools</button><button data-act="day" data-v="busy" aria-pressed="false">Busy day: 15 tools</button></div>`;
