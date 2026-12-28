/** The columns of a table in a note keep their widths while you write, and are dragged at their right borders. */
const LEAST = 40, NEAR = 6;

const count = (table: HTMLTableElement): number => Math.max(0, ...[...table.rows].map((r) => [...r.cells].reduce((n, c) => n + c.colSpan, 0)));
/** The width of each column: as it was set, else as it is shown. */
export function widths(table: HTMLTableElement): number[] {
  const n = count(table), set = (table.dataset.cols ?? '').split(',').map(Number); if (set.length === n && set.every((w) => w > 0)) return set;
  const row = [...table.rows].find((r) => r.cells.length === n);
  return row ? [...row.cells].map((c) => Math.round(c.getBoundingClientRect().width)) : Array<number>(n).fill(Math.round(table.getBoundingClientRect().width / (n || 1)));
}
/** Written on the table, so that it is kept with the note (note-html.ts builds the columns from it again). */
export function setWidths(table: HTMLTableElement, to: number[]): void {
  table.querySelector(':scope > colgroup')?.remove();
  if (!to.length) { delete table.dataset.cols; table.style.width = ''; return; }
  const group = document.createElement('colgroup'); for (const w of to) { const c = document.createElement('col'); c.style.width = `${w}px`; group.append(c); }
  table.prepend(group); table.dataset.cols = to.join(','); table.style.width = `${to.reduce((a, b) => a + b, 0)}px`;
}

/** The column whose right border is under the pointer. */
function border(e: PointerEvent): { table: HTMLTableElement; column: number } | null {
  const cell = (e.target as Element).closest?.('td, th') as HTMLTableCellElement | null, table = cell?.closest('table'); if (!cell || !table) return null;
  const r = cell.getBoundingClientRect(), before = [...(cell.parentElement as HTMLTableRowElement).cells].slice(0, cell.cellIndex).reduce((n, c) => n + c.colSpan, 0);
  if (r.right - e.clientX <= NEAR) return { table, column: before + cell.colSpan - 1 };
  return e.clientX - r.left <= NEAR && before ? { table, column: before - 1 } : null;
}
export function resizable(body: HTMLElement, starts: () => void, done: () => void): void {
  let drag: { table: HTMLTableElement; column: number; from: number; was: number[]; moved: boolean } | null = null;
  body.addEventListener('pointerdown', (e) => {
    const at = e.button === 0 ? border(e) : null; if (!at) return;
    e.preventDefault(); body.setPointerCapture(e.pointerId); starts(); drag = { ...at, from: e.clientX, was: widths(at.table), moved: false };
  });
  body.addEventListener('pointermove', (e) => {
    if (!drag) { body.style.cursor = border(e) ? 'col-resize' : ''; return; }
    const to = [...drag.was]; to[drag.column] = Math.max(LEAST, Math.round(drag.was[drag.column]! + e.clientX - drag.from));
    if (drag.moved || to[drag.column] !== drag.was[drag.column]) { drag.moved = true; setWidths(drag.table, to); }
  });
  const end = (): void => { if (!drag) return; const { moved } = drag; drag = null; body.style.cursor = ''; if (moved) done(); };
  body.addEventListener('pointerup', end); body.addEventListener('pointercancel', end);
}
