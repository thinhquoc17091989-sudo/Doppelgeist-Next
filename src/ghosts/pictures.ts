/** Pictures for a message: pasted with Ctrl+V or dropped, made small enough to send. */
import { button, el } from './common';

export type Picture = { type: string; data: string };
export const MOST_PICTURES = 4;
const EDGE = 2000, BIG = 3e6;
/** As a PNG, or as a JPEG when that would be large. */
export async function shrink(f: Blob): Promise<Picture> {
  const b = await createImageBitmap(f), k = Math.min(1, EDGE / Math.max(b.width, b.height)), c = document.createElement('canvas'); c.width = Math.max(1, Math.round(b.width * k)); c.height = Math.max(1, Math.round(b.height * k));
  const x = c.getContext('2d')!; x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(b, 0, 0, c.width, c.height); b.close(); let u = c.toDataURL('image/png'); if (u.length > BIG) u = c.toDataURL('image/jpeg', .85); return { type: u.slice(5, u.indexOf(';')), data: u.slice(u.indexOf(',') + 1) };
}
/** The row of small pictures over a message box. */
export function pictureRow(box: HTMLElement, say: (text: string) => void): { root: HTMLElement; list: () => Picture[]; clear: () => void; busy: () => boolean; add: (files: File[]) => Promise<void> } {
  const root = el('div', 'pictures'); let l: Picture[] = [], reading = 0; root.hidden = true;
  const draw = (): void => { root.hidden = !l.length; root.replaceChildren(...l.map((p, i) => { const img = el('img') as HTMLImageElement; img.src = `data:${p.type};base64,${p.data}`; img.alt = `Picture ${i + 1}`; const x = button('×', () => { l = l.filter((q) => q !== p); draw(); }); x.ariaLabel = `Remove picture ${i + 1}`; return el('span', '', img, x); })); };
  const add = async (files: File[]): Promise<void> => { for (const f of files) { if (l.length + reading >= MOST_PICTURES) { say(`${MOST_PICTURES} pictures fit in one message.`); return; } reading++; try { l.push(await shrink(f)); } catch { say('That picture could not be read.'); } finally { reading--; } draw(); } };
  const of = (d: DataTransfer | null): File[] => [...(d?.files ?? [])].filter((f) => f.type.startsWith('image/'));
  box.addEventListener('paste', (e) => { const f = of(e.clipboardData); if (f.length && !e.clipboardData!.getData('text/plain')) { e.preventDefault(); void add(f); } }); // A copied table comes as text and as a picture: the text is meant
  box.addEventListener('dragover', (e) => { if (e.dataTransfer?.types.includes('Files')) e.preventDefault(); }); box.addEventListener('drop', (e) => { if (!e.dataTransfer?.types.includes('Files')) return; e.preventDefault(); const f = of(e.dataTransfer); if (f.length) void add(f); else say('Only pictures can be dropped here.'); });
  return { root, list: () => l, clear: () => { l = []; draw(); }, busy: () => reading > 0, add };
}
