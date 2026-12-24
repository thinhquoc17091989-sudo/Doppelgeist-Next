/** The pixel ghosts, drawn cell by cell: five kinds in three colours, each holding what it is doing. */
export type State = 'needs' | 'test' | 'build' | 'read' | 'rest';
type Colour = { a: string; d: string; t: string };
const COLOUR: Record<string, Colour> = {
  lantern: { a: '#f0893a', d: '#a9501a', t: '#ffcfa6' }, 'lantern-b': { a: '#d9a520', d: '#8a6410', t: '#ffe79a' }, 'lantern-c': { a: '#c456c9', d: '#7c2a80', t: '#efb6f1' },
  scholar: { a: '#8b68e0', d: '#4c3596', t: '#cdbcff' }, 'scholar-b': { a: '#1fa3a8', d: '#0f6569', t: '#9fe3e5' }, 'scholar-c': { a: '#5c9c93', d: '#2f625b', t: '#bfe0db' },
  rider: { a: '#2fae7e', d: '#14694a', t: '#a6e8cb' }, 'rider-b': { a: '#d9534a', d: '#8f2b25', t: '#ffb9b3' }, 'rider-c': { a: '#4a5fc9', d: '#2a3889', t: '#b7c1f7' },
  tinker: { a: '#3f92dc', d: '#1d5891', t: '#abd5fb' }, 'tinker-b': { a: '#6f7f99', d: '#414e64', t: '#c3cedf' }, 'tinker-c': { a: '#a9744a', d: '#6b4425', t: '#e3c3a5' },
  gardener: { a: '#e4638c', d: '#97305a', t: '#ffbdd1' }, 'gardener-b': { a: '#86ad35', d: '#50701a', t: '#d3e8a0' }, 'gardener-c': { a: '#e08a6a', d: '#9c4c30', t: '#fcd0bf' },
};
export const colourOf = (look: string): Colour => COLOUR[look] ?? COLOUR.lantern!;
const INK = '#2a2142', LINE = '#2b2438', GOLD = '#ffd36b', WOOD = '#7a5233', STRAW = '#efc468', STEEL = '#aebad0', GREEN = '#4fd79a';
const BODY = ['....######....', '..##########..', '.############.', '.############.', ...Array<string>(7).fill('##############'), '####.####.####', '.##...##...##.'];

/** Colour per cell "x,y"; 0,0 is the body's top left, and hats and hands go past it. */
function cells(look: string, st: State, f: number): Map<string, string> {
  const c = colourOf(look), m = new Map<string, string>(), on = (x: number, y: number, col: string): void => { m.set(`${x},${y}`, col); };
  const map = (x0: number, y0: number, rows: string[], col: string): void => rows.forEach((r, j) => [...r].forEach((ch, i) => { if (ch === '#') on(x0 + i, y0 + j, col); }));
  map(0, 0, BODY, c.t); BODY.forEach((r, j) => [...r].forEach((ch, i) => { if (ch === '#' && (i > 11 || j > 10)) on(i, j, c.a); }));
  switch (look.split('-')[0]) {
    case 'scholar': map(2, -1, ['##########', '##########'], c.d); map(-1, -3, ['....########....', '################'], c.a); map(14, -1, ['#', '#', '#'], GOLD); break;
    case 'rider': map(0, -1, ['...########...', '..##########..', '.############.', '##############'], c.a); map(4, -1, ['#....#', '#....#', '#....#'], c.d); break;
    case 'tinker': map(0, 1, ['##############'], WOOD); map(2, -1, ['####..####', '#..#..#..#', '#..#..#..#', '####..####'], WOOD); map(3, 0, ['##....##', '##....##'], '#8fe0f5'); break;
    case 'gardener': map(3, -4, ['.######.', '########'], STRAW); map(3, -2, ['########'], c.a); map(-2, -1, ['##################', '.################.'], STRAW); break;
    default: map(5, -2, ['..#.', '.##.'], c.a); map(-5, 5, ['.##.', '####'], WOOD); map(-5, 7, ['####', '####', '####'], GOLD); map(-4, 8, ['##'], '#ff8a2a'); map(-5, 10, ['####'], WOOD);
  }
  if (st === 'rest') map(2, 6, ['###....###'], INK); else { map(3, 4, ['##....##', '##....##', '##....##'], INK); on(3, 4, '#fff'); on(9, 4, '#fff'); }
  on(2, 8, '#ff8fa3'); on(11, 8, '#ff8fa3'); if (st === 'needs') map(6, 8, ['##', '##'], INK); else if (st !== 'read') map(6, 8, ['##'], INK);
  if (st === 'read') { map(1, 8, ['#####..#####', '############', '############', '############'], '#fff'); map(6, 9, ['#', '#', '#', '#'], c.d); map(2, 9 + f, ['###..###'], '#c9c4d6'); map(1, 12, ['############'], c.d); }
  if (st === 'build') { const y = f ? 1 : -1; map(14, y + 3, ['.#', '.#', '#.', '#.', '#.'], WOOD); map(13, y, ['#####', '#####', '#####'], STEEL); }
  if (st === 'test') { map(14, 3, ['.##.', '.##.'], '#fff'); map(14, 5, ['.##.', '####', '####', '####'], GREEN); on(f ? 15 : 16, 6, '#fff'); if (f) on(15, 1, GREEN); }
  if (st === 'needs') map(14, f ? 1 : 3, ['.##', '.##', '##.', '##.'], c.t);
  if (st === 'rest') map(15, f ? -5 : -4, ['####', '..#.', '.#..', '####'], c.t);
  for (const key of [...m.keys()]) { const [x, y] = key.split(',').map(Number) as [number, number]; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) if (!m.has(`${x + a},${y + b}`)) on(x + a, y + b, LINE); }
  return m;
}
/** A picture 28 by 24 cells, u pixels a cell, with the body's top left at 7,7. */
const sheets = new Map<string, HTMLCanvasElement>();
export function picture(look: string, st: State, f = 0, u = 8): HTMLCanvasElement {
  const key = [look, st, f, u].join(), old = sheets.get(key); if (old) return old;
  const cv = document.createElement('canvas'); cv.width = 28 * u; cv.height = 24 * u; const x = cv.getContext('2d')!;
  for (const [p, col] of cells(look, st, f)) { const [a, b] = p.split(',').map(Number) as [number, number]; x.fillStyle = col; x.fillRect((a + 7) * u, (b + 7) * u, u, u); }
  sheets.set(key, cv); return cv;
}
/** The same picture for the panel: a new image each time, since one canvas can only be in one place. */
const links = new Map<string, string>();
export function portrait(look: string, st: State, f = 0): HTMLImageElement { const key = `${look},${st},${f}`, img = new Image(); if (!links.has(key)) links.set(key, picture(look, st, f, 4).toDataURL()); img.src = links.get(key)!; img.alt = ''; img.className = 'portrait'; return img; }
