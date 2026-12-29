/** The note beside a session on full screen: several notes, each a block you write in freely. */
import { button, el, type Answer } from './common';
import { clean, EMPTY_TABLE, picture, PICTURES } from './note-html';
import { resizable, setWidths, widths } from './note-table';
import { shrink } from './pictures';

type Note = { id: string; title: string; html: string; rev?: number };
type Notes = Answer & { notes?: Note[]; rev?: number; copy?: boolean; name?: string };
const OF = 'doppelgeist.noteof', FOLDED = 'doppelgeist.folded';

/** Copies as a table or formatted text, and as plain text beside it: Word and Excel take the first. */
function copy(html: string, text: string): boolean {
  const on = (e: ClipboardEvent): void => { e.clipboardData?.setData('text/html', html); e.clipboardData?.setData('text/plain', text); e.preventDefault(); };
  document.addEventListener('copy', on); try { return document.execCommand('copy'); } finally { document.removeEventListener('copy', on); }
}
export const tabbed = (table: HTMLTableElement): string => [...table.rows].map((r) => [...r.cells].map((c) => c.innerText.replace(/\s*\n\s*/g, ' ').trim()).join('\t')).join('\n');

/** A picture as data, so that it goes along when it is copied. */
function data(img: HTMLImageElement): string { const c = document.createElement('canvas'); c.width = img.naturalWidth; c.height = img.naturalHeight; c.getContext('2d')!.drawImage(img, 0, 0); return c.width ? c.toDataURL('image/png') : ''; }
const file = async (img: HTMLImageElement): Promise<File> => { const b = await (await fetch(`${PICTURES}${img.dataset.p}`)).blob(); return new File([b], img.dataset.p!, { type: b.type }); };

export type Panel = { root: HTMLElement; open: (id: string, name: string, key: string) => void; close: () => void; put: (title: string, html: string) => void; /** A picture, kept with the notes and put in one of them. */ picture: (title: string, image: Blob) => void; copyTable: (table: HTMLTableElement) => void };

export function notePanel(write: (id: string, text: string) => void, say: (text: string) => void, attach: (id: string, files: File[]) => void): Panel {
  let id = '', tool = '', scope = '', notes: Note[] = [], last: HTMLElement | null = null, loading = 0, ready = false;
  const waits = new Map<string, number>(), sending = new Map<string, Promise<void>>();
  const list = el('div', 'notes'), saved = el('span', 'saved'), of = el('select') as HTMLSelectElement, root = el('section', 'notepad'); root.setAttribute('aria-label', 'Your notes');
  const folded = (): Set<string> => { try { return new Set(JSON.parse(localStorage.getItem(FOLDED) ?? '[]') as string[]); } catch { return new Set(); } };

  type Where = { id: string; of: string };
  const here = (): Where => ({ id, of: of.value });
  async function ask(where: Where, body: object, keepalive = false): Promise<Notes> {
    const sent = JSON.stringify({ ...where, ...body });
    // A browser takes only a small request along when the page closes
    try { return await (await fetch('api/ghosts/notes', { method: 'POST', headers: { 'content-type': 'application/json' }, body: sent, keepalive: keepalive && sent.length < 20000 })).json() as Notes; } catch { return { ok: false, hint: 'Doppelgeist is not running any more. Your last words are not saved: copy them somewhere.' }; }
  }
  /** Saves one note; a change made while it is on its way is sent after it. */
  function send(n: Note, where: Where, keepalive = false): Promise<void> {
    window.clearTimeout(waits.get(n.id)); waits.delete(n.id);
    const next = (sending.get(n.id) ?? Promise.resolve()).then(async () => {
      const a = await ask(where, { op: 'save', note: { id: n.id, title: n.title, html: n.html }, rev: n.rev }, keepalive);
      if (!a.ok) { saved.textContent = 'Not saved'; say(a.hint ?? 'That note could not be saved.'); return; }
      if (a.copy) { say('It was also changed in another window. Yours is kept as a copy.'); await load(); return; }
      n.rev = a.rev; if (!waits.size) saved.textContent = 'Saved';
    });
    sending.set(n.id, next); return next;
  }
  const waiting = new Map<string, [Note, Where]>();
  const later = (n: Note): void => { const where = here(); waiting.set(n.id, [n, where]); window.clearTimeout(waits.get(n.id)); saved.textContent = 'Saving…'; waits.set(n.id, window.setTimeout(() => { waiting.delete(n.id); void send(n, where); }, 600)); };
  const flush = (keepalive = false): Promise<unknown> => Promise.all([...waiting.values()].map(([n, where]) => { waiting.delete(n.id); return send(n, where, keepalive); }).concat([...sending.values()]));
  window.addEventListener('pagehide', () => void flush(true));

  async function load(): Promise<void> {
    const mine = ++loading, where = here(); ready = false;
    const a = await ask(where, { op: 'read' }); if (mine !== loading) return;
    if (!a.ok) { list.replaceChildren(el('p', 'hint', a.hint ?? 'The notes could not be read.')); return; }
    notes = a.notes ?? []; ready = true; saved.textContent = 'Saved'; draw();
  }
  const bodyOf = (n: Note): HTMLElement | null => list.querySelector<HTMLElement>(`[data-note="${n.id}"] .body`);
  const changed = (n: Note, body: HTMLElement): void => { n.html = clean(body.innerHTML); later(n); };

  function block(n: Note): HTMLElement {
    const shut = folded().has(n.id), title = el('input', 'title') as HTMLInputElement, body = el('div', 'body');
    title.value = n.title; title.placeholder = 'Untitled'; title.ariaLabel = 'Title of the note'; title.maxLength = 200; title.oninput = () => { n.title = title.value; later(n); };
    body.contentEditable = 'true'; body.spellcheck = false; body.innerHTML = clean(n.html); body.setAttribute('role', 'textbox'); body.setAttribute('aria-multiline', 'true'); body.ariaLabel = `Note ${n.title || 'without a title'}`; body.hidden = shut;
    body.oninput = () => { for (const li of body.querySelectorAll('li.done')) if (!li.textContent) li.removeAttribute('class'); changed(n, body); };
    body.onfocus = () => { last = body; };
    resizable(body, () => hideTools(), () => changed(n, body));
    /* In a cell, Ctrl+A takes what is in that cell, not the whole note */
    body.onkeydown = (e) => {
      if (e.key === 'Tab' && !e.ctrlKey && !e.altKey && !e.metaKey) { tab(e, n, body); return; }
      if (!(e.ctrlKey || e.metaKey) || e.altKey || e.key.toLowerCase() !== 'a') return;
      const s = getSelection()!, at = s.anchorNode, inside = (at instanceof Element ? at : at?.parentElement)?.closest('td, th');
      if (inside && body.contains(inside)) { e.preventDefault(); s.selectAllChildren(inside); }
    };
    /* What comes from elsewhere is cleaned before it is shown */
    const insert = (e: Event, from: DataTransfer | null): void => {
      const html = clean(from?.getData('text/html') ?? ''), images = [...(from?.files ?? [])].filter((f) => f.type.startsWith('image/'));
      // A copied table or piece of a page comes as text and as a picture: then the text is meant
      if (images.length && !html.replace(/<[^>]*>/g, '').trim()) { e.preventDefault(); void keepPictures(images, body); }
      else if (from?.getData('text/html')) { e.preventDefault(); document.execCommand('insertHTML', false, html); }
      else if (from?.files.length) { e.preventDefault(); say('A note holds text, tables and pictures, not other files.'); }
    };
    body.onpaste = (e) => insert(e, e.clipboardData); body.ondrop = (e) => { const at = document.caretRangeFromPoint(e.clientX, e.clientY); if (at && e.dataTransfer && (e.dataTransfer.getData('text/html') || e.dataTransfer.files.length)) { getSelection()!.removeAllRanges(); getSelection()!.addRange(at); } insert(e, e.dataTransfer); };
    body.onmousedown = (e) => { if ((e.target as HTMLElement).tagName === 'IMG') e.preventDefault(); };
    body.onclick = (e) => { const img = e.target as HTMLElement; if (img instanceof HTMLImageElement) { resize(img, n, body); return; } const li = (e.target as HTMLElement).closest('.check > li'); if (li && e.clientX - li.getBoundingClientRect().left < 20) { li.classList.toggle('done'); changed(n, body); } };

    const fold = button(shut ? '▸' : '▾', () => { const all = folded(); if (all.has(n.id)) all.delete(n.id); else all.add(n.id); localStorage.setItem(FOLDED, JSON.stringify([...all].slice(-500))); body.hidden = all.has(n.id); fold.textContent = body.hidden ? '▸' : '▾'; fold.ariaExpanded = String(!body.hidden); }, 'flat');
    fold.ariaLabel = 'Show or fold this note'; fold.ariaExpanded = String(!shut);
    const whole = (): void => { const out = body.cloneNode(true) as HTMLElement, shown = body.querySelectorAll('img'); out.querySelectorAll('img').forEach((img, i) => { img.src = data(shown[i]!); }); if (copy(out.innerHTML, body.innerText)) say('Note copied.'); else say('It could not be copied. Select it and press Ctrl+C.'); };
    const chat = button('← To chat', () => { write(id, `About my note “${n.title || 'Untitled'}”:\n${body.innerText.trim()}\n\n`); const to = id, pictures = [...body.querySelectorAll('img')]; if (pictures.length) void Promise.all(pictures.map(file)).then((l) => attach(to, l), () => say('Its pictures could not be read.')); }, 'flat'); chat.title = 'Put this note, with its pictures, in the message box';
    const up = button('↑', () => void flush().then(() => ask(here(), { op: 'up', note: { id: n.id } })).then(load), 'flat'); up.title = 'Move up'; up.ariaLabel = 'Move this note up';
    let sure = 0;
    const drop = button('Delete', () => {
      if (!sure && (body.textContent?.trim() || body.querySelector('table, img'))) { drop.textContent = 'Delete it?'; drop.classList.add('sure'); sure = window.setTimeout(() => { sure = 0; drop.textContent = 'Delete'; drop.classList.remove('sure'); }, 3000); return; }
      window.clearTimeout(sure); void flush().then(async () => { if (n.rev !== undefined) { const a = await ask(here(), { op: 'remove', note: { id: n.id }, rev: n.rev }); if (!a.ok) say(a.hint ?? 'It could not be deleted.'); } await load(); });
    }, 'flat');
    const out = el('article', 'note-block', el('div', 'bar', fold, title, button('Copy', whole, 'flat'), chat, up, drop), body); out.dataset.note = n.id; return out;
  }
  function add(title = '', html = '<p><br></p>'): HTMLElement | null {
    if (!ready) { say('The notes are still loading.'); return null; }
    const n: Note = { id: crypto.randomUUID(), title, html: clean(html) }; notes.push(n); if (notes.length === 1) list.replaceChildren();
    const out = block(n); list.append(out); later(n); out.scrollIntoView({ block: 'nearest' }); return out;
  }
  function draw(): void {
    last = null; hideTools();
    list.replaceChildren(...(notes.length ? notes.map(block) : [el('p', 'hint', 'No note yet. Write down what you are thinking, make a table, or take something over from the chat.'), button('+ Start a note', () => { const b = add(); b?.querySelector<HTMLElement>('.body')?.focus(); })]));
  }
  const noteOf = (body: HTMLElement): Note | undefined => notes.find((x) => x.id === body.closest<HTMLElement>('[data-note]')?.dataset.note);
  /** Pictures are kept as files and shown small where the cursor was. */
  async function keepPictures(files: File[], body: HTMLElement): Promise<void> {
    const s = getSelection()!, at = s.rangeCount && body.contains(s.anchorNode) ? s.getRangeAt(0).cloneRange() : null, where = here(); saved.textContent = 'Saving…';
    let made = '';
    for (const f of files) { try { const a = await ask(where, { op: 'picture', picture: await shrink(f) }); if (a.ok && a.name) made += picture(a.name); else say(a.hint ?? 'That picture could not be kept.'); } catch { say('That picture could not be read.'); } }
    if (!made || !body.isConnected) { saved.textContent = made ? 'Not saved' : 'Saved'; return; }
    body.focus(); if (at) { s.removeAllRanges(); s.addRange(at); } else { s.selectAllChildren(body); s.collapseToEnd(); }
    document.execCommand('insertHTML', false, made); const n = noteOf(body); if (n) changed(n, body);
  }
  /** Tab in a list puts the line a level lower, Shift+Tab a level higher. In a table it goes to the next cell, and past the last one to a new row. */
  function tab(e: KeyboardEvent, n: Note, body: HTMLElement): void {
    const s = getSelection()!, at = s.anchorNode instanceof Element ? s.anchorNode : s.anchorNode?.parentElement; if (!at || !body.contains(at)) return;
    const li = at.closest('li'), cell = at.closest<HTMLTableCellElement>('td, th');
    if (li && (!cell || cell.contains(li))) {
      e.preventDefault(); if (!e.shiftKey) document.execCommand('indent'); else if (li.parentElement?.parentElement?.closest('ul, ol')) document.execCommand('outdent');
      for (const inner of body.querySelectorAll('ul.check ul:not(.check)')) inner.className = 'check';
      changed(n, body); return;
    }
    const table = cell?.closest('table'); if (!cell || !table) return;
    e.preventDefault(); const cells = [...table.querySelectorAll<HTMLTableCellElement>('td, th')]; let next = cells[cells.indexOf(cell) + (e.shiftKey ? -1 : 1)];
    if (!next && !e.shiftKey) { const row = cell.parentElement as HTMLTableRowElement, more = document.createElement('tr'); for (let i = 0; i < row.cells.length; i++) more.append(made('td')); row.after(more); next = more.cells[0]; changed(n, body); }
    if (next) s.selectAllChildren(next);
  }
  /** A click makes a small picture large and a large one small, and shows what else can be done with it. */
  function resize(img: HTMLImageElement, n: Note, body: HTMLElement): void {
    img.classList.toggle('big'); if (!img.className) img.removeAttribute('class'); changed(n, body);
    pictureTools(img, n, body);
  }
  function pictureTools(img: HTMLImageElement, n: Note, body: HTMLElement): void {
    place(img.getBoundingClientRect(),
      mark(img.classList.contains('big') ? 'Minimize' : 'Enlarge', 'Change its size', () => resize(img, n, body)),
      mark('Add to message', 'Send this picture with your next message', () => { const to = id; void file(img).then((f) => { attach(to, [f]); say('The picture is with your message.'); }, () => say('That picture could not be read.')); hideTools(); }),
      mark('Copy', 'Copy the picture', () => { const url = data(img); say(url && copy(`<img src="${url}">`, '') ? 'Picture copied.' : 'It could not be copied.'); hideTools(); }),
      mark('Delete', 'Delete the picture', () => { const r = document.createRange(); r.selectNode(img); body.focus(); getSelection()!.removeAllRanges(); getSelection()!.addRange(r); document.execCommand('delete'); changed(n, body); hideTools(); }));
  }
  document.addEventListener('mousedown', (e) => { const t = e.target as HTMLElement; if (!float.contains(t) && !(t.tagName === 'IMG' && list.contains(t))) hideTools(); });
  /** The note you are writing in, or the first open one, or a new one. */
  function target(): HTMLElement | null {
    if (last?.isConnected && !last.hidden) return last;
    const open = [...list.querySelectorAll<HTMLElement>('.body')].find((b) => !b.hidden); if (open) return open;
    return add()?.querySelector<HTMLElement>('.body') ?? null;
  }
  /** A command of the toolbar, where the cursor is in a note, else at its end. */
  function run(command: string, value?: string): void {
    const body = target(); if (!body) return;
    const s = getSelection()!; if (!body.contains(s.anchorNode)) { body.focus(); s.selectAllChildren(body); s.collapseToEnd(); }
    document.execCommand(command, false, value);
  }
  /** A table or a list goes after what the cursor is in, never inside a list line, a heading or a cell. */
  function insert_(html: string): void {
    const body = target(); if (!body) return;
    const s = getSelection()!; let top: Node | null = body.contains(s.anchorNode) && s.anchorNode !== body ? s.anchorNode : null; while (top && top.parentNode !== body) top = top.parentNode;
    const made = document.createElement('template'); made.innerHTML = html; const first = made.content.firstElementChild!;
    if (top) body.insertBefore(made.content, top.nextSibling); else body.append(made.content);
    if (top instanceof HTMLElement && /^(P|DIV)$/.test(top.tagName) && !top.textContent && !top.querySelector('table, ul, ol')) top.remove();
    body.focus(); s.selectAllChildren(first.querySelector('th, li')!); if (first.tagName === 'UL') s.collapseToEnd();
    const n = notes.find((x) => x.id === body.closest<HTMLElement>('[data-note]')?.dataset.note); if (n) changed(n, body);
  }
  const mark = (text: string, title: string, act: () => void): HTMLElement => { const b = button(text, act, 'flat'); b.title = title; b.ariaLabel = title; b.onmousedown = (e) => e.preventDefault(); return b; };
  const choose = el('input') as HTMLInputElement; choose.type = 'file'; choose.accept = 'image/png,image/jpeg,image/webp,image/gif'; choose.multiple = true; choose.hidden = true;
  of.ariaLabel = 'Whose notes these are'; of.onchange = () => { localStorage.setItem(OF, of.value); void flush().then(load); };
  root.append(el('div', 'bar tools', mark('H', 'Heading', () => run('formatBlock', 'h3')), mark('B', 'Bold', () => run('bold')), mark('I', 'Italic', () => run('italic')), mark('• List', 'List', () => run('insertUnorderedList')),
    mark('▣ Picture', 'Picture (or paste one with Ctrl+V)', () => choose.click()), mark('☐ To do', 'To do list', () => insert_('<ul class="check"><li><br></li></ul>')), mark('▦ Table', 'Table', () => insert_(EMPTY_TABLE)), mark('+ Note', 'Another note', () => add()?.querySelector<HTMLElement>('.title')?.focus()), el('span', 'end', saved, of)), list, choose);
  choose.onchange = () => { const files = [...(choose.files ?? [])], body = files.length ? target() : null; choose.value = ''; if (body) void keepPictures(files, body); };

  /* The buttons of the table you are in, or of the text you selected */
  const float = el('div', 'float'); float.hidden = true; document.body.append(float);
  let cell: HTMLTableCellElement | null = null;
  function hideTools(): void { float.hidden = true; }
  function place(rect: DOMRect, ...kids: HTMLElement[]): void { float.replaceChildren(...kids); float.hidden = false; float.style.left = `${Math.max(8, Math.min(rect.left, innerWidth - float.offsetWidth - 8))}px`; float.style.top = `${Math.max(8, rect.top - float.offsetHeight - 6)}px`; }
  const inBody = (): HTMLElement | null => cell?.closest<HTMLElement>('.body') ?? null;
  const edit = (act: (table: HTMLTableElement, row: HTMLTableRowElement, column: number) => void): void => {
    const body = inBody(), table = cell?.closest('table'); if (!body || !table || !cell) return;
    act(table, cell.parentElement as HTMLTableRowElement, cell.cellIndex); hideTools();
    const n = notes.find((x) => x.id === body.closest<HTMLElement>('[data-note]')?.dataset.note); if (n) changed(n, body);
  };
  const made = (tag: string): HTMLTableCellElement => { const c = document.createElement(tag) as HTMLTableCellElement; c.innerHTML = '<br>'; return c; };
  const copyTable = (table: HTMLTableElement): void => say(copy(clean(table.outerHTML), tabbed(table)) ? 'Table copied. Paste it in Excel, Word or a wiki.' : 'It could not be copied. Select it and press Ctrl+C.');
  const tableTools = (): HTMLElement[] => [
    mark('+ Row', 'Add a row below', () => edit((_, row) => { const r = document.createElement('tr'); for (let i = 0; i < row.cells.length; i++) r.append(made('td')); row.after(r); })),
    mark('+ Column', 'Add a column to the right', () => edit((t, _, at) => { const w = t.dataset.cols ? widths(t) : null; for (const [i, r] of [...t.rows].entries()) { const c = made(i ? 'td' : 'th'); if (r.cells[at]) r.cells[at].after(c); else r.append(c); } if (w) setWidths(t, [...w.slice(0, at + 1), w[at] ?? 120, ...w.slice(at + 1)]); })),
    mark('− Row', 'Delete this row', () => edit((t, row) => { if (t.rows.length > 1) row.remove(); else t.remove(); })),
    mark('− Column', 'Delete this column', () => edit((t, _, at) => { const w = t.dataset.cols ? widths(t) : null; for (const r of [...t.rows]) r.cells[at]?.remove(); if (![...t.rows].some((r) => r.cells.length)) t.remove(); else if (w) setWidths(t, w.filter((_, i) => i !== at)); })),
    mark('Copy table', 'Copy the table', () => { const t = cell?.closest('table'); if (t) copyTable(t); }),
    mark('Delete table', 'Delete the table', () => { const t = cell?.closest('table'); if (!t) return; const r = document.createRange(); r.selectNode(t); getSelection()!.removeAllRanges(); getSelection()!.addRange(r); document.execCommand('delete'); hideTools(); }),
  ];
  document.addEventListener('selectionchange', () => {
    const s = getSelection()!, at = s.anchorNode && (s.anchorNode.nodeType === 1 ? s.anchorNode as Element : s.anchorNode.parentElement);
    if (!root.isConnected || !at || !list.contains(at) || !at.closest('.body')) { hideTools(); return; }
    cell = at.closest<HTMLTableCellElement>('td, th');
    if (cell) place(cell.closest('table')!.getBoundingClientRect(), ...tableTools());
    else if (!s.isCollapsed) { const text = s.toString(); place(s.getRangeAt(0).getBoundingClientRect(), mark('Ask Claude about this', 'Put it in the message box', () => { write(id, `About this from my note:\n${text.trim()}\n\n`); hideTools(); }), mark('Copy', 'Copy', () => { document.execCommand('copy'); say('Copied.'); })); }
    else hideTools();
  });
  list.addEventListener('scroll', hideTools);

  const panel: Panel = {
    root,
    picture: (title, image) => { void (async () => { try { const a = await ask(here(), { op: 'picture', picture: await shrink(image) }); if (a.ok && a.name) panel.put(title, picture(a.name, true)); else say(a.hint ?? 'That picture could not be kept.'); } catch { say('That picture could not be kept.'); } })(); },
    open: (session, name, key) => {
      const fresh = session.startsWith('new:'), value = !fresh && localStorage.getItem(OF) === 'session' ? 'session' : 'tool';
      if (id === session && tool === key && scope) return;
      void flush();
      id = session; tool = key;
      of.replaceChildren(new Option(`Notes of ${name}`, 'tool'), ...(fresh ? [] : [new Option('Notes of this session', 'session')])); of.value = value;
      const next = value === 'session' ? session : key; if (next === scope && ready) return; // The same project's notes stay as they are
      scope = next; list.replaceChildren(el('p', 'hint', 'Loading…')); void load();
    },
    close: () => { hideTools(); void flush(); scope = ''; id = ''; },
    put: (title, html) => { const body = target(); if (!body) return; body.insertAdjacentHTML('beforeend', clean(`${title ? `<h3>${title}</h3>` : ''}${html}<p><br></p>`)); const n = notes.find((x) => x.id === body.closest<HTMLElement>('[data-note]')?.dataset.note); if (n) changed(n, body); body.lastElementChild?.scrollIntoView({ block: 'nearest' }); say(`Put in “${n?.title || 'Untitled'}”.`); },
    copyTable,
  };
  return panel;
}
