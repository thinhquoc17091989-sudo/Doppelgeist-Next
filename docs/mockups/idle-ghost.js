// The pixel ghosts, as in src/ghosts/sprite.ts. Used by idle-play.html.
const COLOUR = { 'lantern-b': { a: '#d9a520', d: '#8a6410', t: '#ffe79a' }, tinker: { a: '#3f92dc', d: '#1d5891', t: '#abd5fb' }, 'scholar-b': { a: '#1fa3a8', d: '#0f6569', t: '#9fe3e5' }, rider: { a: '#2fae7e', d: '#14694a', t: '#a6e8cb' }, 'rider-b': { a: '#d9534a', d: '#8f2b25', t: '#ffb9b3' } };
const INK = '#2a2142', LINE = '#2b2438', GOLD = '#ffd36b', WOOD = '#7a5233', STEEL = '#aebad0', GREEN = '#4fd79a';
const BODY = ['....######....', '..##########..', '.############.', '.############.', ...Array(7).fill('##############'), '####.####.####', '.##...##...##.'];
function cells(look, st, f) {
  const c = COLOUR[look], m = new Map(), on = (x, y, col) => m.set(`${x},${y}`, col);
  const map = (x0, y0, rows, col) => rows.forEach((r, j) => [...r].forEach((ch, i) => { if (ch === '#') on(x0 + i, y0 + j, col); }));
  map(0, 0, BODY, c.t); BODY.forEach((r, j) => [...r].forEach((ch, i) => { if (ch === '#' && (i > 11 || j > 10)) on(i, j, c.a); }));
  switch (look.split('-')[0]) {
    case 'scholar': map(2, -1, ['##########', '##########'], c.d); map(-1, -3, ['....########....', '################'], c.a); map(14, -1, ['#', '#', '#'], GOLD); break;
    case 'rider': map(0, -1, ['...########...', '..##########..', '.############.', '##############'], c.a); map(4, -1, ['#....#', '#....#', '#....#'], c.d); break;
    case 'tinker': map(0, 1, ['##############'], WOOD); map(2, -1, ['####..####', '#..#..#..#', '#..#..#..#', '####..####'], WOOD); map(3, 0, ['##....##', '##....##'], '#8fe0f5'); break;
    default: map(5, -2, ['..#.', '.##.'], c.a); map(-5, 5, ['.##.', '####'], WOOD); map(-5, 7, ['####', '####', '####'], GOLD); map(-4, 8, ['##'], '#ff8a2a'); map(-5, 10, ['####'], WOOD);
  }
  if (st === 'rest') map(2, 6, ['###....###'], INK); else { map(3, 4, ['##....##', '##....##', '##....##'], INK); on(3, 4, '#fff'); on(9, 4, '#fff'); }
  on(2, 8, '#ff8fa3'); on(11, 8, '#ff8fa3'); if (st === 'needs') map(6, 8, ['##', '##'], INK); else if (st !== 'read') map(6, 8, ['##'], INK);
  if (st === 'read') { map(1, 8, ['#####..#####', '############', '############', '############'], '#fff'); map(6, 9, ['#', '#', '#', '#'], c.d); map(2, 9 + f, ['###..###'], '#c9c4d6'); map(1, 12, ['############'], c.d); }
  if (st === 'build') { const y = f ? 1 : -1; map(14, y + 3, ['.#', '.#', '#.', '#.', '#.'], WOOD); map(13, y, ['#####', '#####', '#####'], STEEL); }
  if (st === 'test') { map(14, 3, ['.##.', '.##.'], '#fff'); map(14, 5, ['.##.', '####', '####', '####'], GREEN); on(f ? 15 : 16, 6, '#fff'); }
  if (st === 'needs') map(14, f ? 1 : 3, ['.##', '.##', '##.', '##.'], c.t);
  if (st === 'rest') map(15, f ? -5 : -4, ['####', '..#.', '.#..', '####'], c.t);
  for (const key of [...m.keys()]) { const [x, y] = key.split(',').map(Number); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (!m.has(`${x + a},${y + b}`)) on(x + a, y + b, LINE); }
  return m;
}
const sheets = new Map();
function picture(look, st, f, u) {
  const key = [look, st, f, u].join(); if (sheets.has(key)) return sheets.get(key);
  const cv = document.createElement('canvas'); cv.width = 28 * u; cv.height = 24 * u; const x = cv.getContext('2d');
  for (const [p, col] of cells(look, st, f)) { const [a, b] = p.split(',').map(Number); x.fillStyle = col; x.fillRect((a + 7) * u, (b + 7) * u, u, u); }
  sheets.set(key, cv); return cv;
}

