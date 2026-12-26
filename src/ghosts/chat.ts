/** The message box under a session in the watch window, and what the session asks you there. */
import { button, el, type Answer, type Session } from './common';
import { choose, chosenFor, howButton, sent } from './how';
import { pictureRow } from './pictures';
import { slashMenu, type Command } from './slash';

/** The id of a session that has not started: this and the tool's key. */
export const NEW = 'new:';
type Question = { text: string; many: boolean; options: { label: string; about: string }[] };
type Ask = { rid: string; title?: string; detail?: string; questions?: Question[] };
export type Chat = { mine: boolean; busy: boolean; later?: boolean; asks: Ask[]; note: string };
type Send = (path: string, body: object, doing?: string) => Promise<Answer>;
/** A button's name; the part in brackets leaves when the chat is narrow, and stays its spoken name. */
const named = (b: HTMLButtonElement, name: string): void => { const full = name.replace(/[[\]]/g, ''); if (b.ariaLabel === full) return; b.ariaLabel = full; b.replaceChildren(...name.split(/(\[.*?\])/).filter(Boolean).map((t) => (t.startsWith('[') ? el('span', 'spare', t.slice(1, -1)) : t))); };
type Box = { root: HTMLElement; asks: HTMLElement; pics: ReturnType<typeof pictureRow>; text: HTMLTextAreaElement; note: HTMLElement; send: HTMLButtonElement; stop: HTMLButtonElement; how: ReturnType<typeof howButton>; go: HTMLButtonElement; save: HTMLButtonElement; copies: boolean; busy: boolean };

/** What you typed and did not send stays when you go to another mode. */
const DRAFT = 'doppelgeist.draft ';
const keep = (id: string, text: string): void => { if (text) sessionStorage.setItem(DRAFT + id, text); else sessionStorage.removeItem(DRAFT + id); };

/** Copies; the older way is for an editor panel, where the clipboard is closed to pages. */
async function copy(from: HTMLTextAreaElement, text: string): Promise<boolean> { try { await navigator.clipboard.writeText(text); return true; } catch { const was = from.value; from.value = text; from.select(); const did = document.execCommand('copy'); from.value = was; return did; } }

export function chatBox(ask: Send, started: (was: string, id: string) => void): { of: (id: string) => HTMLElement; update: (id: string, s?: Session, c?: Chat) => void; write: (id: string, start: string) => void } {
  const all = new Map<string, Box>();
  const send = async (id: string, b: Box): Promise<void> => {
    const pictures = b.pics.list(); if (b.busy || b.pics.busy() || (!b.text.value.trim() && !pictures.length)) return; b.busy = true; b.send.disabled = true;
    try {
      if (b.copies) {
        let text = b.text.value; if (pictures.length) { const r = await ask('pictures', { pictures }, 'Saving the picture…'); if (!r.ok || !r.files) return; text = `${text.trim()}${text.trim() ? '\n\n' : ''}Look at ${r.files.length === 1 ? 'this picture' : 'these pictures'}:\n${r.files.join('\n')}`; }
        const did = await copy(b.text, text), a = await ask('jump', { id }, 'Opening it in VS Code…'); b.note.textContent = !did ? 'It could not be copied. Select the text and press Ctrl+C.' : a.ok ? 'Copied. Paste it in VS Code with Ctrl+V and press Enter.' : ''; if (did && a.ok) b.pics.clear(); return;
      }
      const a = await ask('say', { ...(id.startsWith(NEW) ? { key: id.slice(NEW.length) } : { id }), text: b.text.value, pictures, ...sent(id) }); if (a.ok) { if (a.id && id.startsWith(NEW)) { choose(a.id, chosenFor(id)); choose(id, { auto: false }); } b.text.value = ''; keep(id, ''); b.pics.clear(); if (a.id && a.id !== id) started(id, a.id); }
    } finally { b.busy = false; b.send.disabled = false; }
  };
  /** Asks the session to write what came out of this chat to the backlog. */
  const save = async (id: string, b: Box): Promise<void> => {
    b.save.disabled = true; try { const a = await ask('backlog/save', { session: id, ...sent(id) }); if (!a.ok || !a.text) return; const did = await copy(b.text, a.text), j = await ask('jump', { id }, 'Opening it in VS Code…'); b.note.textContent = !did ? 'It could not be copied. Say “put these in the backlog” in VS Code.' : j.ok ? 'The request is copied. Paste it in VS Code with Ctrl+V and press Enter.' : ''; } finally { b.save.disabled = false; }
  };
  const make = (id: string): Box => {
    const text = el('textarea') as HTMLTextAreaElement, root = el('div', 'compose'), note = el('p', 'note'), b: Box = { root, asks: el('div', 'asks'), pics: pictureRow(root, (t) => { note.textContent = t; }), text, note, send: button('Send', () => void send(id, b), 'main'), stop: button('Stop', () => void ask('stop', { id })), how: howButton(id, id.startsWith(NEW), () => (id.startsWith(NEW) ? undefined : ask('mode', { id, ...sent(id) }))), go: button('', () => void ask('jump', { id }, 'Opening it in VS Code…')), save: button('', () => void save(id, b)), copies: false, busy: false };
    named(b.save, '[To ]backlog'); b.save.title = 'Save to backlog: it writes the ideas, tasks and bugs of this chat to your backlog, with their background'; text.rows = 3; text.value = sessionStorage.getItem(DRAFT + id) ?? ''; text.oninput = () => keep(id, text.value); text.ariaLabel = 'Your message'; b.note.setAttribute('role', 'status');
    const menu = slashMenu(text, () => ask('commands', id.startsWith(NEW) ? { key: id.slice(NEW.length) } : { id }) as Promise<{ commands?: Command[]; hint?: string }>, () => keep(id, text.value)); // Before Enter sends
    text.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); void send(id, b); } });
    b.root.append(b.asks, b.note, b.pics.root, menu, text, el('div', 'does', b.send, b.stop, b.save, b.go, b.how.root)); return b;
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
    write: (id, start) => { const t = get(id).text; if (!t.value.includes(start.trim())) t.value = `${t.value}${t.value && !t.value.endsWith('\n') ? '\n' : ''}${start}`; keep(id, t.value); t.focus(); t.setSelectionRange(t.value.length, t.value.length); },
    update: (id, s, c) => {
      const b = get(id), fresh = id.startsWith(NEW), asks = c?.asks ?? []; b.root.hidden = !fresh && !s; b.copies = !fresh && !!s?.live && !c?.mine;
      for (const x of [...b.asks.children] as HTMLElement[]) if (!asks.some((a) => a.rid === x.dataset.rid)) x.remove(); for (const a of asks) if (![...b.asks.children].some((x) => (x as HTMLElement).dataset.rid === a.rid)) b.asks.append(card(id, a));
      if (c?.note) b.note.textContent = c.note; else if (!b.copies) b.note.textContent = '';
      b.text.placeholder = `${fresh ? 'What should it do?' : b.copies ? 'Write to this session. It is open in VS Code, so your message is copied and you paste it there.' : s?.live ? 'Write to this session.' : 'Continue this session here.'} Ctrl+V adds a picture, / a skill.`; b.how.update(s, b.copies);
      named(b.send, b.copies ? 'Copy[ and go]' : 'Send'); b.stop.hidden = !c?.mine || !c.busy; b.save.hidden = fresh; b.go.hidden = fresh || (!!c?.mine && c.busy); named(b.go, c?.mine ? '[Move to ]VS Code' : s?.question ? '[Answer in ]VS Code' : s?.live ? 'Go to it' : '[Open in ]VS Code'); b.go.title = b.copies ? 'Shows it in VS Code. To chat with it here, close its tab there' : c?.mine ? 'You go on with it there' : '';
    },
  };
}
