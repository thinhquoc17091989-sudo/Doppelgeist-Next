/** The message box under a session in the watch window, and what the session asks you there. */
import { button, copyText, el, type Answer, type Session } from './common';
import { choose, chosenFor, howButton, sent } from './how';
import { pictureRow } from './pictures';
import { slashMenu, type Command } from './slash';
import { fileMenu, type Files } from './mention';

/** The id of a session that has not started: this and the tool's key. */
export const NEW = 'new:';
type Question = { text: string; many: boolean; options: { label: string; about: string }[] };
type Ask = { rid: string; title?: string; detail?: string; questions?: Question[] };
export type Chat = { mine: boolean; busy: boolean; mode?: string; later?: boolean; asks: Ask[]; note: string };
type Send = (path: string, body: object, doing?: string) => Promise<Answer>;
/** A button's name; the part in brackets leaves when the chat is narrow, and stays its spoken name. */
const named = (b: HTMLButtonElement, name: string): void => { const full = name.replace(/[[\]]/g, ''); if (b.ariaLabel === full) return; b.ariaLabel = full; b.replaceChildren(...name.split(/(\[.*?\])/).filter(Boolean).map((t) => (t.startsWith('[') ? el('span', 'spare', t.slice(1, -1)) : t))); };
type Box = { root: HTMLElement; asks: HTMLElement; pics: ReturnType<typeof pictureRow>; text: HTMLTextAreaElement; note: HTMLElement; send: HTMLButtonElement; stop: HTMLButtonElement; how: ReturnType<typeof howButton>; go: HTMLButtonElement; save: HTMLButtonElement; move: HTMLElement; there: '' | 'free' | 'working'; copies: boolean; busy: boolean };

/** What you typed and did not send stays when you go to another mode. */
const DRAFT = 'doppelgeist.draft ';
const keep = (id: string, text: string): void => { if (text) sessionStorage.setItem(DRAFT + id, text); else sessionStorage.removeItem(DRAFT + id); };


export function chatBox(ask: Send, started: (was: string, id: string) => void): { of: (id: string) => HTMLElement; update: (id: string, s?: Session, c?: Chat) => void; write: (id: string, start: string) => void; attach: (id: string, files: File[]) => void } {
  const all = new Map<string, Box>();
  /** `how`: nothing yet, so a session that is open in VS Code is asked about first; 'copy' takes the message there; 'here' sends it from here. */
  const send = async (id: string, b: Box, how?: 'copy' | 'here'): Promise<void> => {
    const pictures = b.pics.list(); if (b.busy || b.pics.busy() || (!b.text.value.trim() && !pictures.length)) return;
    if (!how && b.copies && b.there) return question(id, b);
    b.busy = true; b.send.disabled = true;
    try {
      if (how !== 'here' && b.copies) {
        let text = b.text.value; if (pictures.length) { const r = await ask('pictures', { pictures }, 'Saving the picture…'); if (!r.ok || !r.files) return; text = `${text.trim()}${text.trim() ? '\n\n' : ''}Look at ${r.files.length === 1 ? 'this picture' : 'these pictures'}:\n${r.files.join('\n')}`; }
        const did = await copyText(text), a = await ask('jump', { id }, 'Opening it in VS Code…'); b.note.textContent = !did ? 'It could not be copied. Select the text and press Ctrl+C.' : a.ok ? 'Copied. Paste it in VS Code with Ctrl+V and press Enter.' : ''; if (did && a.ok) b.pics.clear(); return;
      }
      const a = await ask('say', { ...(id.startsWith(NEW) ? { key: id.slice(NEW.length) } : { id }), text: b.text.value, pictures, ...sent(id) }); if (a.ok) { if (a.id && id.startsWith(NEW)) { choose(a.id, chosenFor(id)); choose(id, { auto: false }); } b.text.value = ''; keep(id, ''); b.pics.clear(); if (a.id && a.id !== id) started(id, a.id); }
    } finally { b.busy = false; b.send.disabled = false; }
  };
  /** A session is run from one place only: closing it in VS Code is asked, never just done. */
  const question = (id: string, b: Box): void => {
    const free = b.there === 'free', done = (): void => { b.move.hidden = true; };
    const yes = async (): Promise<void> => { for (const x of b.move.querySelectorAll('button')) x.disabled = true; if ((await ask('takeover', { id }, 'Closing it in VS Code…')).ok) { done(); await send(id, b, 'here'); b.text.focus(); } else for (const x of b.move.querySelectorAll('button')) x.disabled = false; };
    b.move.dataset.there = b.there; b.move.hidden = false;
    b.move.replaceChildren(el('b', '', free ? 'Close it in VS Code and send from here?' : 'It is still busy in VS Code'), el('p', 'hint', free ? 'A session is run from one place only. It keeps its history. Anything it still runs in the background may stop.' : 'It can be closed there when it has finished. Or take your message to VS Code.'),
      el('div', 'does', ...(free ? [button('Close and send', () => void yes(), 'main')] : []), button('Copy and go', () => { done(); void send(id, b, 'copy'); }, free ? '' : 'main'), button('Cancel', done)));
  };
  /** Asks the session to write what came out of this chat to the backlog. */
  const save = async (id: string, b: Box): Promise<void> => {
    b.save.disabled = true; try { const a = await ask('backlog/save', { session: id, ...sent(id) }); if (!a.ok || !a.text) return; const did = await copyText(a.text), j = await ask('jump', { id }, 'Opening it in VS Code…'); b.note.textContent = !did ? 'It could not be copied. Say “put these in the backlog” in VS Code.' : j.ok ? 'The request is copied. Paste it in VS Code with Ctrl+V and press Enter.' : ''; } finally { b.save.disabled = false; }
  };
  const make = (id: string): Box => {
    const text = el('textarea') as HTMLTextAreaElement, root = el('div', 'compose'), note = el('p', 'note'), b: Box = { root, asks: el('div', 'asks'), pics: pictureRow(root, (t) => { note.textContent = t; }), text, note, send: button('Send', () => void send(id, b), 'main'), stop: button('Stop', () => void ask('stop', { id })), how: howButton(id, id.startsWith(NEW), () => (id.startsWith(NEW) ? undefined : ask('mode', { id, ...sent(id) }))), go: button('', () => void ask('jump', { id }, 'Opening it in VS Code…')), save: button('', () => void save(id, b)), move: el('div', 'ask move'), there: '', copies: false, busy: false };
    b.move.hidden = true;
    named(b.save, '[To ]backlog'); b.save.title = 'Save to backlog: it writes the ideas, tasks and bugs of this chat to your backlog, with their background'; text.rows = 3; text.value = sessionStorage.getItem(DRAFT + id) ?? ''; text.oninput = () => keep(id, text.value); text.ariaLabel = 'Your message'; b.note.setAttribute('role', 'status');
    const menu = slashMenu(text, () => ask('commands', id.startsWith(NEW) ? { key: id.slice(NEW.length) } : { id }) as Promise<{ commands?: Command[]; hint?: string }>, () => keep(id, text.value)); // Before Enter sends
    // Asked for itself, not through `ask`: that reads the chats again after each, and this is asked at each letter
    const found = fileMenu(text, async (q) => { try { const a = await (await fetch('api/ghosts/files', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ...(id.startsWith(NEW) ? { key: id.slice(NEW.length) } : { id }), q }) })).json() as Files; return a; } catch { return { hint: 'The files could not be listed.' }; } }, () => keep(id, text.value));
    text.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); void send(id, b); } });
    b.root.append(b.asks, b.move, b.note, b.pics.root, menu, found, text, el('div', 'does', b.send, b.stop, b.save, b.go, b.how.root)); return b;
  };
  /** One request. It stays as it is while you decide, whatever else is redrawn. */
  const card = (id: string, a: Ask): HTMLElement => {
    const c = el('div', 'ask'); c.dataset.rid = a.rid; const answer = (body: object): void => { for (const x of c.querySelectorAll('button')) x.disabled = true; void ask('decide', { id, rid: a.rid, ...body }).then((r) => { if (!r.ok) for (const x of c.querySelectorAll('button')) x.disabled = false; }); };
    if (!a.questions) { c.append(el('b', '', a.title ?? ''), el('pre', '', a.detail ?? ''), el('div', 'does', button('Allow once', () => answer({ allow: true }), 'main'), button('Refuse', () => answer({ allow: false })))); return c; }
    const read = a.questions.map((q, i) => {
      const f = el('fieldset', '', el('legend', '', q.text)), own = el('input') as HTMLInputElement; own.placeholder = 'Or your own answer'; own.ariaLabel = `Your own answer: ${q.text}`;
      const marks = q.options.map((o) => { const m = el('input') as HTMLInputElement; m.type = q.many ? 'checkbox' : 'radio'; m.name = `${a.rid} ${i}`; f.append(el('label', '', m, el('span', '', o.label, ...(o.about ? [el('small', '', o.about)] : [])))); if (!q.many) m.onchange = () => { own.value = ''; }; return m; });
      if (!q.many) own.oninput = () => { for (const m of marks) m.checked = false; }; f.append(own); c.append(f);
      return (): (number | string)[] => [...marks.flatMap((m, n) => (m.checked ? [n] : [])), ...(own.value.trim() ? [own.value.trim()] : [])];
    });
    c.append(el('div', 'does', button('Answer', () => answer({ allow: true, answers: read.map((x) => x()) }), 'main'), button('Refuse', () => answer({ allow: false })))); return c;
  };
  const get = (id: string): Box => { let b = all.get(id); if (!b) all.set(id, b = make(id)); return b; };
  return {
    of: (id) => get(id).root,
    attach: (id, files) => void get(id).pics.add(files),
    write: (id, start) => { const t = get(id).text; if (!t.value.includes(start.trim())) t.value = `${t.value}${t.value && !t.value.endsWith('\n') ? '\n' : ''}${start}`; keep(id, t.value); t.focus(); t.setSelectionRange(t.value.length, t.value.length); },
    update: (id, s, c) => {
      const b = get(id), fresh = id.startsWith(NEW), asks = c?.asks ?? []; b.root.hidden = !fresh && !s; b.copies = !fresh && !!s?.live && !c?.mine;
      b.there = !b.copies || s?.app !== 'claude-vscode' ? '' : !s.question && ['needs', 'rest'].includes(s.state) ? 'free' : 'working';
      if (!b.move.hidden) { if (!b.there) b.move.hidden = true; else if (b.move.dataset.there !== b.there) question(id, b); }
      for (const x of [...b.asks.children] as HTMLElement[]) if (!asks.some((a) => a.rid === x.dataset.rid)) x.remove(); for (const a of asks) if (![...b.asks.children].some((x) => (x as HTMLElement).dataset.rid === a.rid)) b.asks.append(card(id, a));
      if (c?.note) b.note.textContent = c.note; else if (!b.copies) b.note.textContent = '';
      b.text.placeholder = `${fresh ? 'What should it do?' : b.there ? 'Write to this session. It is open in VS Code, so you are asked before it is sent from here.' : b.copies ? 'Write to this session. It is open elsewhere, so your message is copied and you paste it there.' : s?.live ? 'Write to this session.' : 'Continue this session here.'} Ctrl+V adds a picture, / a skill, @ a file.`; b.how.update(s, b.copies);
      named(b.send, b.copies && !b.there ? 'Copy[ and go]' : 'Send'); b.stop.hidden = !c?.mine || !c.busy; b.save.hidden = fresh; b.go.hidden = fresh || (!!c?.mine && c.busy); named(b.go, c?.mine ? '[Move to ]VS Code' : s?.question ? '[Answer in ]VS Code' : s?.live ? 'Go to it' : '[Open in ]VS Code'); b.go.title = b.copies ? 'Shows it in VS Code' : c?.mine ? 'You go on with it there' : '';
    },
  };
}
