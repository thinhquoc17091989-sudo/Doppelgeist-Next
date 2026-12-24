// Shared by the ghost mockups: the five tools and their sessions (sample data), how a ghost is drawn,
// and the panel with a session's key points. Each page draws its own world in opts.draw().
const LOOKS = {
  lantern: { c: '#ffe2c7', hat: '<path d="M-34 -12q-14 4-16 18" stroke="#8a5a2a" stroke-width="4" fill="none"/><rect x="-59" y="6" width="18" height="22" rx="5" fill="#ffb347" stroke="#8a5a2a" stroke-width="3"/>' },
  scholar: { c: '#dccfff', hat: '<path d="M0 -62L42 -46 0 -30-42 -46z" fill="#3a2d66"/><path d="M36 -46v20" stroke="#ffcf5c" stroke-width="3"/><circle cx="36" cy="-24" r="4" fill="#ffcf5c"/>' },
  rider: { c: '#c4f0da', hat: '<path d="M-35 -20a35 32 0 0 1 70 0z" fill="#1f8a5f"/><path d="M-12 -50v28M0 -52v30M12 -50v28" stroke="#c4f0da" stroke-width="4"/>' },
  tinker: { c: '#c5e3ff', hat: '<rect x="-36" y="-30" width="72" height="9" fill="#5b4632"/><circle cx="-13" cy="-26" r="12" fill="#ffd27a" stroke="#5b4632" stroke-width="4"/><circle cx="13" cy="-26" r="12" fill="#ffd27a" stroke="#5b4632" stroke-width="4"/>' },
  gardener: { c: '#ffd0dc', hat: '<ellipse cx="0" cy="-30" rx="46" ry="9" fill="#d9a441"/><path d="M-24 -32q4-28 24-28t24 28z" fill="#e8b95a"/><circle cx="18" cy="-36" r="7" fill="#e0567f"/>' },
};
// st: read, build, test, needs (a question, or a result to look at) or rest. part: the part of the tool it works on.
const G = [
  { id: 'dop', name: 'Doppelgeist', look: 'lantern', next: 'Show architecture health', parts: ['Setup', 'Review', 'Compare', 'Export'], s: [
    { t: 'Open code from a link', st: 'build', part: 'Code links', fresh: true, now: 'Writing the link handler', asked: 'Open a part of the code from a Jira link.', did: ['Found where links are handled', 'Wrote the link checks'] },
    { t: 'Check drift on pull requests', st: 'read', part: 'Review', now: 'Reading the drift check', asked: 'Say on the pull request when the design no longer fits.', did: ['Opened the drift check'] }] },
  { id: 'pha', name: 'Phase Advisor', look: 'scholar', next: 'Email a weekly summary', parts: ['Lesson store', 'Matcher', 'Jira panel'], s: [
    { t: 'Group lessons by part', st: 'needs', part: 'Jira panel', now: 'Has a question', asked: 'Group the lessons in the Jira panel by part.', did: ['Read the panel', 'Drafted the grouping'], need: 'A lesson can be about two parts. Where should it appear?', say: 'Which part?', o: ['Under both', 'Under the first'] }] },
  { id: 'bik', name: 'Bike Share', look: 'rider', next: 'Reserve a bike for ten minutes', parts: ['Docks', 'Rides', 'Payments'], s: [
    { t: 'Charge late returns', st: 'test', part: 'Late fees', fresh: true, now: 'Testing the late fee', asked: 'Charge €5.00 for a late return and show it on the receipt.', did: ['Added the fee', 'Added it to the receipt'] },
    { t: 'Show free docks', st: 'rest', part: 'Docks', now: 'Paused by you', asked: 'Show the free docks on the station screen.', did: ['Drew two mockups'] }] },
  { id: 'log', name: 'Log Viewer', look: 'tinker', next: 'Search in all files', parts: ['Reader', 'Search'], s: [
    { t: 'Open large files faster', st: 'read', part: 'Reader', now: 'Finding the slow part', asked: 'Open a 500 MB log in under three seconds.', did: ['Measured the current speed: 19 seconds'] }] },
  { id: 'rep', name: 'Report Maker', look: 'gardener', next: 'Add page numbers', parts: ['Templates', 'Charts', 'Cover page'], s: [
    { t: 'Add a cover page', st: 'rest', part: 'Cover page', now: 'Finished, no new work', asked: 'Add a cover page to each report.', did: ['Added the cover page', 'You accepted it yesterday'] }] },
];
const RANK = ['needs', 'test', 'build', 'read', 'rest'];
const DOING = { read: 'Reading', build: 'Building', test: 'Testing', needs: 'Needs you', rest: 'Resting' };
const NOW = { read: 'Reading the code', build: 'Making the change', test: 'Running the tests', rest: 'Paused by you', needs: 'Ready to show you' };
const ui = { g: 'pha', s: 0, demo: true }; let opts = {}, toastTimer, turnOf = 0;
const $ = (id) => document.getElementById(id), esc = (x) => String(x).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const ghost = (id) => G.find((g) => g.id === id), main = (g) => g.s.reduce((a, b) => (RANK.indexOf(b.st) < RANK.indexOf(a.st) ? b : a)), color = (st) => (st === 'needs' || st === 'rest' ? st : 'work');

/** A ghost, centred on 0,0, about 80 by 100. */
function ghostSVG(look, st) {
  const L = LOOKS[look], ink = '#2b2140', y = st === 'read' ? 0 : -4;
  const eyes = st === 'rest' ? `<path d="M-19 -4q6 6 12 0M7 -4q6 6 12 0" stroke="${ink}" stroke-width="3" fill="none" stroke-linecap="round"/>` : `<g fill="${ink}"><ellipse cx="-13" cy="${y}" rx="5" ry="${st === 'needs' ? 8 : 6}"/><ellipse cx="13" cy="${y}" rx="5" ry="${st === 'needs' ? 8 : 6}"/></g>`;
  const mouth = st === 'needs' ? `<ellipse cx="0" cy="13" rx="6" ry="7" fill="${ink}"/>` : `<path d="M-6 11q6 6 12 0" stroke="${ink}" stroke-width="3" fill="none" stroke-linecap="round"/>`;
  const prop = {
    read: '<path d="M-26 24L0 30 26 24v20L0 50-26 44z" fill="#fff" stroke="#7b4bd1" stroke-width="3"/><path d="M0 30v20" stroke="#7b4bd1" stroke-width="2"/>',
    build: '<g class="swing"><path d="M30 14L52 -16" stroke="#8a5a2a" stroke-width="6" stroke-linecap="round"/><rect x="40" y="-32" width="30" height="15" rx="3" transform="rotate(36 55 -24)" fill="#aab4c8"/></g>',
    test: '<path d="M36 6v20" stroke="#8a5a2a" stroke-width="6" stroke-linecap="round"/><circle cx="38" cy="-8" r="14" fill="#9ff0c8" fill-opacity=".55" stroke="#2f9c68" stroke-width="4"/>',
    needs: `<g class="wave"><path d="M32 12Q52 2 52 -20" stroke="${L.c}" stroke-width="15" fill="none" stroke-linecap="round"/></g>`,
    rest: '<g fill="#fff" font-weight="700"><text class="z" x="36" y="-26" font-size="21">z</text></g>', plain: '',
  }[st];
  return `<path d="M-37 40V-8a37 37 0 0 1 74 0V40q-9 12-18.5 0t-18.5 0-18.5 0T-37 40z" fill="${L.c}"/>${L.hat}${eyes}${mouth}${prop}`;
}
const icon = (look, st = 'plain') => `<svg viewBox="-64 -66 132 122" aria-hidden="true">${ghostSVG(look, st)}</svg>`;

function set(s, st, extra = {}) { s.st = st; s.now = NOW[st]; delete s.need; delete s.o; delete s.say; Object.assign(s, extra); }
const showIt = (s) => set(s, 'needs', { say: 'Look at this!', need: 'I am finished. Is this what you wanted?', o: ['Accept', 'Not yet'] });
const accept = (g, s) => { s.did.push('You accepted it'); set(s, 'rest', { now: 'Finished, no new work' }); if (s.fresh) { g.parts.push(s.part); s.fresh = false; } };
function answer(g, s, v) { if (v === 'Accept') accept(g, s); else { s.did.push(`You answered: ${v}`); set(s, 'build'); } opts.answered?.(g, s, v); changed(); toast(`${g.name} got your answer.`); }

function side() {
  const g = ghost(ui.g), s = g.s[ui.s], draft = $('msg')?.value || '', had = document.activeElement?.id === 'msg', k = document.activeElement?.dataset?.k;
  $('side').innerHTML = `<div class="who">${icon(g.look)}<div><h2>${g.name}</h2><p class="muted">${g.s.length} session${g.s.length > 1 ? 's' : ''} in this VS Code window</p></div></div>
    <div class="sess">${g.s.map((x, i) => `<button data-act="sess" data-v="${i}" data-k="sess${i}" aria-pressed="${i === ui.s}"><span class="dot ${color(x.st)}"></span><span><b>${esc(x.t)}</b><small>${DOING[x.st]}</small></span></button>`).join('')}</div>
    ${s.need ? `<div class="ask"><b>${esc(s.need)}</b>${opts.turns ? '' : `<div class="row">${s.o.map((o) => `<button class="btn" data-act="answer" data-v="${esc(o)}">${esc(o)}</button>`).join('')}</div>`}</div>` : ''}
    <h3>You asked</h3><p>${esc(s.asked)}</p><h3>Done so far</h3><ul>${s.did.map((d) => `<li>${esc(d)}</li>`).join('') || '<li>Nothing yet</li>'}</ul><h3>Now</h3><p>${esc(s.now)}</p>
    <button class="btn primary" data-act="jump" data-k="jump">Go to this session</button>
    <h3>Tell it something</h3><form class="row" style="margin-top:0" id="tell"><input id="msg" autocomplete="off" aria-label="Message to ${g.name}"><button class="btn">Send</button></form>
    ${opts.turns ? '' : `<h3>Give it an order</h3><div class="row" style="margin-top:0">${[['read', 'Just read'], ['build', 'Build'], ['test', 'Test'], ['rest', 'Rest']].map(([r, n]) => `<button class="btn" data-act="order" data-v="${r}" data-k="o-${r}" aria-pressed="${s.st === r}">${n}</button>`).join('')}</div>`}`;
  $('msg').value = draft; if (had) $('msg').focus(); else if (k) document.querySelector(`#side [data-k="${k}"]`)?.focus();
}
function changed() { const n = G.flatMap((g) => g.s).filter((s) => s.st === 'needs').length; $('count').textContent = n ? `${n} need${n > 1 ? '' : 's'} you` : 'Nobody needs you right now'; opts.draw(); side(); }
function toast(m) { $('toast').textContent = m; $('toast').hidden = false; clearTimeout(toastTimer); toastTimer = setTimeout(() => { $('toast').hidden = true; }, 4500); }
function pick(id) { ui.g = id; const g = ghost(id); ui.s = g.s.indexOf(main(g)); changed(); }
const ACT = {
  sess: (v) => { ui.s = +v; side(); }, pick, answer: (v) => { const g = ghost(ui.g); answer(g, g.s[ui.s], v); },
  choose: (v, d) => { ui.g = v; const g = ghost(v), s = main(g); ui.s = g.s.indexOf(s); answer(g, s, d.a); },
  order: (v) => { const g = ghost(ui.g), s = g.s[ui.s]; if (s.st !== v) { set(s, v); changed(); toast(`${g.name}: ${NOW[v].toLowerCase()}.`); } },
  jump: () => toast(`Would bring the ${ghost(ui.g).name} window to the front, with "${ghost(ui.g).s[ui.s].t}" open.`),
  demo: () => { ui.demo = !ui.demo; $('demo').textContent = ui.demo ? 'Stop the demo' : 'Play the demo'; },
};
/** One working session moves on: read, build, test, then it shows you the result. */
function tick() {
  if (!ui.demo) return; const busy = G.flatMap((g) => g.s.map((s) => [g, s])).filter(([, s]) => ['read', 'build', 'test'].includes(s.st)); if (!busy.length) return;
  const [, s] = busy[turnOf++ % busy.length];
  if (s.st === 'read') { s.did.push('Read the code'); set(s, 'build'); } else if (s.st === 'build') { s.did.push('Made the change'); set(s, 'test'); } else { s.did.push('Tests ran'); showIt(s); }
  changed();
}
function start(o) {
  opts = o;
  const pages = o.pages || [['studio-2.html', 'New Studio'], ['race-2.html', 'New Race'], ['house-mansion.html', 'Mansion'], ['house-studio.html', 'Studio'], ['house-apartments.html', 'Apartments'], ['action-battle.html', 'Battle'], ['action-orbit.html', 'Orbit'], ['action-race.html', 'Race'], ['ghost-town.html', 'Town'], ['ghost-turns.html', 'Turns'], ['ghost-run.html', 'Run']];
  document.body.insertAdjacentHTML('afterbegin', `<header class="top"><b>Doppelgeist</b><nav aria-label="Mockups">${pages.map(([h, n]) => `<a href="${h}" ${n === o.page ? 'aria-current="page"' : ''}>${n}</a>`).join('')}</nav><span id="count" role="status"></span><span class="grow"></span><span class="muted">Sample data</span>${o.turns ? '' : '<button class="btn" id="demo" data-act="demo">Stop the demo</button>'}</header>`);
  document.body.insertAdjacentHTML('beforeend', '<div class="toast" id="toast" role="status" hidden></div>');
  document.addEventListener('click', (e) => { const b = e.target.closest('[data-act]'); if (b) (o.act?.[b.dataset.act] || ACT[b.dataset.act])(b.dataset.v, b.dataset); });
  document.addEventListener('keydown', (e) => { if (e.target.matches?.('g[data-act]') && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); e.target.dispatchEvent(new MouseEvent('click', { bubbles: true })); } });
  document.addEventListener('submit', (e) => { e.preventDefault(); const x = $('msg').value.trim(); if (!x) return; const g = ghost(ui.g), s = g.s[ui.s]; $('msg').value = ''; s.did.push(`You said: ${x}`); if (!o.turns && (s.st === 'needs' || s.st === 'rest')) set(s, 'build'); changed(); toast(`Sent to ${g.name}.`); });
  changed(); if (!o.turns) setInterval(tick, 7000);
}
