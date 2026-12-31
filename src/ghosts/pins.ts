/**
 * Pins in the chats: a button on whatever you point at, the list of them in a chat's header, and marks at its edge.
 * A part is found again by its message's time and its place in it, so a chat drawn anew keeps its pins.
 */
import { button, el } from './common';

export type Pin = { id: string; session: string; kind: string; at: number; part: number; file: string; words: boolean; name: string; text: string; tool: string; chat: string; here: boolean };
type Part = { el: HTMLElement; session: string; kind: string; at: number; part: number; file: string };
export type Pins = { button: (id: string) => HTMLElement; mark: () => void; load: () => Promise<void> };

const flat = (s: string): string => s.replace(/\s+/g, ' ').trim();
/** The parts of an answer: its paragraphs, lists, tables and diagrams, without the buttons under them. */
const blocks = (item: Element): HTMLElement[] => [...(item.querySelector(':scope > .words')?.children ?? [])].filter((c): c is HTMLElement => !c.classList.contains('under'));

/** What a part of a chat is, from anything inside it. */
function partOf(node: Element | null): Part | null {
  const feed = node?.closest<HTMLElement>('.col .feed'), session = feed?.dataset.scroll; if (!node || !session) return null;
  const made = node.closest<HTMLElement>('.made[data-file]');
  if (made) { let under = made.closest<HTMLElement>('.feed > *'); while (under && !under.dataset.at) under = under.previousElementSibling as HTMLElement | null; return { el: made, session, kind: 'file', at: Number(under?.dataset.at ?? 0), part: -1, file: made.dataset.file! }; } // Its place in the chat is under the message above it
  const item = node.closest<HTMLElement>('[data-at]'); if (!item) return null; const kind = item.dataset.kind!, at = Number(item.dataset.at);
  if (kind !== 'said') return { el: item, session, kind, at, part: -1, file: '' };
  const l = blocks(item), part = l.findIndex((b) => b.contains(node)); return part < 0 ? null : { el: l[part]!, session, kind, at, part, file: '' };
}
function nameOf(e: HTMLElement): string {
  if (e.matches('.made')) return e.querySelector('b')?.textContent ?? 'A file';
  const table = e.querySelector('table'); if (e.matches('.wide') && table) return `Table: ${[...(table.rows[0]?.cells ?? [])].map((c) => flat(c.innerText)).join(', ')}`.slice(0, 60);
  return flat(e.innerText).slice(0, 60);
}
const textOf = (e: HTMLElement, p: { kind: string; file: string }): string => (p.kind === 'file' ? p.file : e.matches('button.made') ? nameOf(e) : e.innerText.trim());
function find(feed: HTMLElement, p: Pin): HTMLElement | undefined {
  if (p.kind === 'file') return feed.querySelector<HTMLElement>(`.made[data-file="${CSS.escape(p.file)}"]`) ?? undefined;
  const items = [...feed.querySelectorAll<HTMLElement>(`[data-at="${p.at}"][data-kind="${CSS.escape(p.kind)}"]`)], l = p.kind === 'said' ? items.flatMap((i) => blocks(i)[p.part] ?? []) : items, start = flat(p.text).slice(0, 40);
  return l.find((e) => flat(textOf(e, p)).includes(start)) ?? l[0]; // Two messages of one moment: the one with its words
}
const feedOf = (session: string): HTMLElement | null => document.querySelector<HTMLElement>(`.col .feed[data-scroll="${CSS.escape(session)}"]`);

export function pinning(o: { open: (session: string, from: string) => void; say: (text: string) => void }): Pins {
  let pins: Pin[] = [], of = '', all = false, reading = '', waiting: Pin | null = null, at: HTMLElement | null = null;
  const pop = el('div', 'pinlist'); pop.popover = 'auto'; pop.role = 'dialog'; pop.ariaLabel = 'Pins';
  const hover = button('📌', () => {}, 'pinbtn'), chosen = button('📌 Pin', () => {}, 'pinfloat'); hover.hidden = chosen.hidden = true;
  document.body.append(pop, hover, chosen);

  const call = async (body: object): Promise<void> => {
    try {
      const a = await (await fetch('api/ghosts/pins', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })).json() as { ok: boolean; hint?: string; pins?: Pin[] };
      if (!a.ok || !a.pins) return o.say(a.hint ?? 'That pin could not be saved.'); pins = a.pins; mark(); if (pop.matches(':popover-open')) fill();
    } catch { o.say('Doppelgeist could not be reached, so the pin was not saved.'); }
  };
  /** The pin on all of a part; pins on some of its words are beside it. */
  const whole = (p: Part): Pin | undefined => pins.find((x) => !x.words && x.session === p.session && (p.kind === 'file' ? x.file === p.file : x.kind === p.kind && x.at === p.at && x.part === p.part && find(feedOf(p.session)!, x) === p.el));
  const add = (p: Part, words = ''): void => void call({ op: 'add', pin: { session: p.session, kind: p.kind, at: p.at, part: p.part, file: p.file, words: !!words, name: words ? flat(words).slice(0, 60) : nameOf(p.el), text: words || textOf(p.el, p) } });

  function mark(): void {
    for (const e of document.querySelectorAll('.pinned')) e.classList.remove('pinned');
    for (const e of document.querySelectorAll('.pinticks')) e.remove();
    for (const feed of document.querySelectorAll<HTMLElement>('.col .feed')) {
      const col = feed.closest<HTMLElement>('.col')!, mine = pins.filter((p) => p.session === feed.dataset.scroll); if (!mine.length) continue;
      const ticks = el('div', 'pinticks'); ticks.style.top = `${feed.offsetTop}px`; ticks.style.height = `${feed.offsetHeight}px`; const top = feed.getBoundingClientRect().top;
      for (const p of mine) { const e = find(feed, p); if (!e) continue; e.classList.add('pinned'); const t = button('', () => jump(p)); t.title = t.ariaLabel = `Pin: ${p.name}`; t.style.top = `${Math.min(99, Math.max(0, (e.getBoundingClientRect().top - top + feed.scrollTop) / feed.scrollHeight * 100))}%`; ticks.append(t); }
      if (ticks.childElementCount) col.append(ticks);
    }
    for (const b of document.querySelectorAll<HTMLElement>('[data-pins]')) count(b);
    if (waiting && feedOf(waiting.session)?.querySelector('[data-at]')) { const p = waiting; waiting = null; jump(p); }
  }
  const count = (b: HTMLElement): void => { const n = pins.filter((p) => p.session === b.dataset.pins).length; b.replaceChildren('📌', ...(n ? [el('i', '', String(n))] : [])); b.title = b.ariaLabel = n ? `Pins: ${n} in this chat` : 'Pins'; };

  /** To the pinned part. A chat that is not on screen is opened first; a part the chat no longer shows is read from the pin. */
  function jump(p: Pin): void {
    const feed = feedOf(p.session);
    if (!feed) { if (p.here) { waiting = p; pop.hidePopover(); o.open(p.session, of); } else read(p); return; }
    let e = find(feed, p);
    if (!e && p.kind === 'file') { for (const more of feed.querySelectorAll<HTMLElement>('.madebox .more[aria-expanded="false"]')) more.click(); e = find(feed, p); }
    if (!e) return read(p);
    pop.hidePopover(); hover.hidden = true; e.scrollIntoView({ block: 'center' }); e.classList.remove('pinflash'); void e.offsetWidth; e.classList.add('pinflash'); window.setTimeout(() => e.classList.remove('pinflash'), 1700);
  }
  function read(p: Pin): void { reading = reading === p.id ? '' : p.id; if (!pop.matches(':popover-open')) { all = p.session !== of; pop.showPopover(); } fill(); place(); }

  function row(p: Pin): HTMLElement {
    const name = el('b', '', p.name), open = el('button', 'pingo') as HTMLButtonElement; open.type = 'button'; open.append(name, el('small', '', p.session === of ? (p.words ? 'Words you chose' : p.kind === 'file' ? 'A file' : p.kind === 'you' ? 'Your message' : 'From an answer') : `${p.tool} · ${p.here ? p.chat : `${p.chat} (no longer listed)`}`));
    open.onclick = () => { if (!name.isContentEditable) jump(p); };
    const rename = button('✎', () => {
      name.contentEditable = 'plaintext-only'; name.focus(); getSelection()?.selectAllChildren(name);
      name.onkeydown = (e) => { e.stopPropagation(); if (e.key === 'Enter') { e.preventDefault(); name.blur(); } if (e.key === 'Escape') { e.preventDefault(); name.textContent = p.name; name.blur(); } };
      name.onkeyup = (e) => { if (e.key === ' ') e.preventDefault(); }; // A space in the name does not press the row
      name.onblur = () => { name.removeAttribute('contenteditable'); const v = flat(name.textContent ?? ''); if (v && v !== p.name) void call({ op: 'rename', id: p.id, name: v }); else name.textContent = p.name; };
    }), drop = button('✕', () => void call({ op: 'remove', id: p.id }));
    rename.title = rename.ariaLabel = `Rename ${p.name}`; drop.title = drop.ariaLabel = `Unpin ${p.name}`;
    return el('div', 'pinrow', el('div', 'pinline', open, rename, drop), ...(reading === p.id ? [el('p', 'kept', el('small', '', 'The chat does not show this any more. It said:'), p.text)] : []));
  }
  function fill(): void {
    if (pop.querySelector('[contenteditable]')) return; // A name is being typed
    const which = el('div', 'which', ...([[false, 'This chat'], [true, 'All chats']] as const).map(([v, t]) => { const b = button(t, () => { all = v; fill(); place(); }); b.setAttribute('aria-pressed', String(all === v)); return b; }));
    const l = all ? [...pins].reverse() : pins.filter((p) => p.session === of).sort((a, b) => a.at - b.at || a.part - b.part);
    pop.replaceChildren(which, ...(l.length ? l.map(row) : [el('p', 'none', 'No pins yet. Point at any part of a chat and press 📌.')]));
  }
  const place = (): void => { if (!at?.isConnected) at = document.querySelector<HTMLElement>(`[data-pins="${CSS.escape(of)}"]`); if (!at) return; const r = at.getBoundingClientRect(); pop.style.left = `${Math.max(8, Math.min(r.right - pop.offsetWidth, innerWidth - pop.offsetWidth - 8))}px`; pop.style.top = `${r.bottom + 6}px`; };
  pop.addEventListener('toggle', (e) => { if ((e as ToggleEvent).newState === 'open') place(); else reading = ''; });

  // The button follows what you point at
  let over: Part | null = null;
  const show = (p: Part): void => {
    over = p; const r = p.el.getBoundingClientRect(), f = p.el.closest('.feed')!.getBoundingClientRect(), side = p.el.querySelector(':scope > .open, :scope > .copy')?.getBoundingClientRect(), on = !!whole(p);
    hover.hidden = false; hover.classList.toggle('on', on); hover.title = hover.ariaLabel = on ? 'Unpin this' : 'Pin this';
    hover.style.left = `${p.kind === 'you' ? r.left - 20 : side ? side.left - 30 : Math.min(r.right, f.right - 14) - 28}px`; hover.style.top = `${Math.max(f.top, r.top) + 1}px`;
  };
  document.addEventListener('mouseover', (e) => {
    const t = e.target as Element; if (hover.contains(t) || chosen.contains(t)) return;
    const p = partOf(t); if (p) show(p); else if (!t.closest('.col .feed')) hover.hidden = true; // Between two parts it waits, so it can be reached
  });
  document.addEventListener('scroll', () => { hover.hidden = chosen.hidden = true; }, true);
  hover.onclick = () => { if (!over) return; const was = whole(over); if (was) void call({ op: 'remove', id: was.id }); else add(over); hover.hidden = true; };

  // Selected words can be pinned by themselves
  let picked: { part: Part; words: string } | null = null;
  document.addEventListener('mouseup', (e) => {
    if (chosen.contains(e.target as Node)) return; chosen.hidden = true;
    const s = getSelection(), words = String(s).trim(), node = s?.anchorNode, part = words && node ? partOf(node instanceof Element ? node : node.parentElement) : null; if (!part || !s) return;
    picked = { part, words }; const r = s.getRangeAt(0).getBoundingClientRect(); chosen.hidden = false; chosen.style.left = `${Math.max(8, r.left)}px`; chosen.style.top = `${Math.max(8, r.top - chosen.offsetHeight - 6)}px`;
  });
  chosen.onmousedown = (e) => e.preventDefault(); // The selection stays
  chosen.onclick = () => { if (picked) add(picked.part, picked.words); chosen.hidden = true; getSelection()?.removeAllRanges(); };
  window.addEventListener('resize', () => { hover.hidden = chosen.hidden = true; if (pop.matches(':popover-open')) pop.hidePopover(); mark(); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) void call({ op: 'list' }); }); // Pinned in another window

  return {
    button: (id) => {
      const b = button('', () => { of = id; at = b; all = false; reading = ''; fill(); }, 'pinsopen'); b.popoverTargetElement = pop; b.dataset.pins = id; b.dataset.k = `pins ${id}`; count(b); return b;
    },
    mark, load: () => call({ op: 'list' }),
  };
}
