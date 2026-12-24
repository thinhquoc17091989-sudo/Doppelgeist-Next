// Pixel ghosts for the second Race, drawn cell by cell on one grid. Three looks: 'glow' (soft shading), 'ink' (dark outline)
// and 'mono' (grey, and only a ghost that needs you has colour). f is the frame, 0 or 1. Load after ghost-day.js.
const BODY = ['....######....', '..##########..', '.############.', '.############.', ...Array(7).fill('##############'), '####.####.####', '.##...##...##.'];
let sprite = 'glow', INKC = '#2b2438';
const GREY = { a: '#9a96ab', d: '#5f5b72', l: '#ffffff', t: '#dedbe8' }, HOT = { a: '#f0793a', d: '#9b4517', l: '#fff0e2', t: '#ffc08a' };
function cells(look, st, f = 0) {
  const c = sprite === 'mono' ? (st === 'needs' ? HOT : GREY) : ART[look], mono = sprite === 'mono', m = new Map(), kind = look.split('-')[0], K = (n) => (mono ? { gold: c.a, wood: c.d, glass: '#fff', straw: c.a, steel: c.d, green: c.a }[n] : { gold: '#ffd36b', wood: '#7a5233', glass: '#8fe0f5', straw: '#efc468', steel: '#aebad0', green: '#4fd79a' }[n]);
  const on = (x, y, col) => m.set(`${x},${y}`, col), map = (x0, y0, rows, col) => rows.forEach((r, j) => [...r].forEach((ch, i) => { if (ch === '#') on(x0 + i, y0 + j, col); }));
  map(0, 0, BODY, c.t); BODY.forEach((r, j) => [...r].forEach((ch, i) => { if (ch !== '#') return; if (sprite === 'mono') { if (j > 8 && (i + j) % 2) on(i, j, c.a); } else if (i > 11 || j > 10) on(i, j, c.a); else if (sprite === 'glow' && ((i < 3 && j < 5 && j > 1) || (j === 1 && i < 7))) on(i, j, '#ffffff'); }));
  ({ lantern: () => { map(5, -2, ['..#.', '.##.'], c.a); map(-5, 5, ['.##.', '####'], K('wood')); map(-5, 7, ['####', '####', '####'], K('gold')); map(-4, 8, ['##'], mono ? '#fff' : '#ff8a2a'); map(-5, 10, ['####'], K('wood')); },
    scholar: () => { map(2, -1, ['##########', '##########'], c.d); map(-1, -3, ['....########....', '################'], mono ? c.d : c.a); map(14, -1, ['#', '#', '#'], K('gold')); },
    rider: () => { map(0, -1, ['...########...', '..##########..', '.############.', '##############'], c.a); map(4, -1, ['#....#', '#....#', '#....#'], c.d); },
    tinker: () => { map(0, 1, ['##############'], K('wood')); map(2, -1, ['####..####', '#..#..#..#', '#..#..#..#', '####..####'], K('wood')); map(3, 0, ['##....##', '##....##'], K('glass')); },
    gardener: () => { map(3, -4, ['.######.', '########'], K('straw')); map(3, -2, ['########'], c.a); map(-2, -1, ['##################', '.################.'], K('straw')); } })[kind]();
  const eye = mono ? '#2b2438' : INK;
  if (st === 'rest') map(2, 6, ['###....###'], eye); else { map(3, 4, ['##....##', '##....##', '##....##'], eye); for (const x of [3, 9]) on(x, 4, '#fff'); } if (!mono) { on(2, 8, '#ff8fa3'); on(11, 8, '#ff8fa3'); } if (st === 'needs') map(6, 8, ['##', '##'], eye); else if (st !== 'read') map(6, 8, ['##'], eye);
  ({ read: () => { map(1, 8, ['#####..#####', '############', '############', '############'], '#fff'); map(6, 9, ['#', '#', '#', '#'], c.d); map(2, 9 + f, ['###..###'], '#c9c4d6'); map(1, 12, ['############'], c.d); },
    build: () => { const y = f ? 1 : -1; map(14, y + 3, ['.#', '.#', '#.', '#.', '#.'], K('wood')); map(13, y, ['#####', '#####', '#####'], K('steel')); },
    test: () => { map(14, 3, ['.##.', '.##.'], '#ffffff'); map(14, 5, ['.##.', '####', '####', '####'], K('green')); on(f ? 15 : 16, 6, '#fff'); if (f) on(15, 1, K('green')); },
    needs: () => map(14, f ? 1 : 3, ['.##', '.##', '##.', '##.'], c.t), rest: () => map(15, f ? -5 : -4, ['####', '..#.', '.#..', '####'], mono ? c.a : c.t), plain: () => {} })[st]();
  if (sprite === 'ink') for (const key of [...m.keys()]) { const [x, y] = key.split(',').map(Number); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (!m.has(`${x + a},${y + b}`)) on(x + a, y + b, INKC); }
  return m;
}
const clayGhost = ghostSVG;
/** The same grid as SVG, centred on 0,0 with 5 units a cell. */
ghostSVG = (look, st, f = 0) => `<g shape-rendering="crispEdges">${[...cells(look, st, f)].map(([p, col]) => { const [x, y] = p.split(',').map(Number); return `<rect x="${x * 5 - 35}" y="${y * 5 - 27}" width="5" height="5" fill="${col}"/>`; }).join('')}</g>`;
const sheets = new Map();
/** The same grid as a picture, u canvas pixels a cell, with the body's top left cell at 7,7. */
function pic(look, st, f, u = 8) { const k = [sprite, look, st, f, u].join(); if (!sheets.has(k)) { const c = document.createElement('canvas'); c.width = 28 * u; c.height = 24 * u; const y = c.getContext('2d'); for (const [p, col] of cells(look, st, f)) { const [a, b] = p.split(',').map(Number); y.fillStyle = col; y.fillRect((a + 7) * u, (b + 7) * u, u, u); } sheets.set(k, c); } return sheets.get(k); }
