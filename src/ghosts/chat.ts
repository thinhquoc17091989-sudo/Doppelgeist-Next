/** The message box under a session in the watch window, and what the session asks you there. */
import { button, el, type Answer, type Session } from './common';
import { pictureRow } from './pictures';

/** The id of a session that has not started: this and the tool's key. */
export const NEW = 'new:';
type Question = { text: string; many: boolean; options: { label: string; about: string }[] };
type Ask = { rid: string; title?: string; detail?: string; questions?: Question[] };
export type Chat = { mine: boolean; busy: boolean; later?: boolean; asks: Ask[]; note: string };
type Send = (path: string, body: object, doing?: string) => Promise<Answer>;
type Box = { root: HTMLElement; asks: HTMLElement; pics: ReturnType<typeof pictureRow>; text: HTMLTextAreaElement; note: HTMLElement; hint: HTMLElement; send: HTMLButtonElement; stop: HTMLButtonElement; mode: HTMLSelectElement; go: HTMLButtonElement; save: HTMLButtonElement; copies: boolean; busy: boolean };

/** The sessions that may work on their own. Every other one asks each time. */
const AUTO = 'doppelgeist.auto';
function autos(): string[] { try { const l: unknown = JSON.parse(localStorage.getItem(AUTO) ?? '[]'); return Array.isArray(l) ? l.filter((x): x is string => typeof x === 'string') : []; } catch { return []; } }
function setAuto(id: string, on: boolean): void { const l = autos().filter((x) => x !== id); localStorage.setItem(AUTO, JSON.stringify(on ? [...l, id].slice(-200) : l)); }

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
      const mode = b.mode.value, a = await ask('say', id.startsWith(NEW) ? { key: id.slice(NEW.length), text: b.text.value, pictures, mode } : { id, text: b.text.value, pictures, mode }); if (a.ok) { if (a.id && id.startsWith(NEW)) { setAuto(a.id, mode === 'auto'); setAuto(id, false); } b.text.value = ''; b.pics.clear(); if (a.id && a.id !== id) started(id, a.id); }
    } finally { b.busy = false; b.send.disabled = false; }
  };
  /** Asks the session to write what came out of this chat to the backlog. */
  const save = async (id: string, b: Box): Promise<void> => {
    b.save.disabled = true; try { const a = await ask('backlog/save', { session: id, mode: b.mode.value }); if (!a.ok || !a.text) return; const did = await copy(b.text, a.text), j = await ask('jump', { id }, 'Opening it in VS Code…'); b.note.textContent = !did ? 'It could not be copied. Say “put these in the backlog” in VS Code.' : j.ok ? 'The request is copied. Paste it in VS Code with Ctrl+V and press Enter.' : ''; } finally { b.save.disabled = false; }
  };
  const make = (id: string): Box => {
    const text = el('textarea') as HTMLTextAreaElement, root = el('div', 'compose'), note = el('p', 'note'), b: Box = { root, asks: el('div', 'asks'), pics: pictureRow(root, (t) => { note.textContent = t; }), text, note, hint: el('p', 'hint'), send: button('Send', () => void send(id, b), 'main'), stop: button('Stop', () => void ask('stop', { id })), mode: el('select') as HTMLSelectElement, go: button('', () => void ask('jump', { id }, 'Opening it in VS Code…')), save: button('Save to backlog', () => void save(id, b)), copies: false, busy: false };
    b.save.title = 'It writes the ideas, tasks and bugs of this chat to your backlog, with their background'; text.rows = 3; text.ariaLabel = 'Your message'; b.note.setAttribute('role', 'status');
    text.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); void send(id, b); } });
    for (const [v, t] of [['ask', 'Ask me every time'], ['auto', 'Auto']] as const) { const o = el('option', '', t) as HTMLOptionElement; o.value = v; b.mode.append(o); }
    b.mode.ariaLabel = 'When it asks you'; b.mode.dataset.k = `mode ${id}`; b.mode.onchange = () => { setAuto(id, b.mode.value === 'auto'); if (!id.startsWith(NEW)) void ask('mode', { id, mode: b.mode.value }); };
    b.root.append(b.asks, b.note, b.pics.root, text, b.hint, el('div', 'does', b.send, b.stop, b.save, b.go, b.mode)); return b;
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
    write: (id, start) => { const t = get(id).text; if (!t.value.includes(start.trim())) t.value = `${t.value}${t.value && !t.value.endsWith('\n') ? '\n' : ''}${start}`; t.focus(); t.setSelectionRange(t.value.length, t.value.length); },
    update: (id, s, c) => {
      const b = get(id), fresh = id.startsWith(NEW), asks = c?.asks ?? []; b.root.hidden = !fresh && !s; b.copies = !fresh && !!s?.live && !c?.mine;
      for (const x of [...b.asks.children] as HTMLElement[]) if (!asks.some((a) => a.rid === x.dataset.rid)) x.remove(); for (const a of asks) if (![...b.asks.children].some((x) => (x as HTMLElement).dataset.rid === a.rid)) b.asks.append(card(id, a));
      if (c?.note) b.note.textContent = c.note; else if (!b.copies) b.note.textContent = '';
      b.text.placeholder = fresh ? 'What should it do?' : b.copies ? 'Write to this session' : s?.live ? 'Write to this session' : 'Continue this session here';
      const auto = autos().includes(id); if (document.activeElement !== b.mode) b.mode.value = auto ? 'auto' : 'ask'; b.mode.hidden = b.copies;
      b.hint.textContent = b.copies ? 'It is open in VS Code, so your message is copied and you paste it there. To chat with it here, close its tab in VS Code.' : c?.later ? 'This starts with your next message, after it has finished.' : `${auto ? 'It works on its own. Claude Code checks each step, and may stop a risky one or ask you.' : 'It asks you here before every command and file change.'} Ctrl+V adds a picture.`;
      b.send.textContent = b.copies ? 'Copy and go there' : 'Send'; b.stop.hidden = !c?.mine || !c.busy; b.go.hidden = b.save.hidden = fresh; b.go.disabled = !!c?.mine && c.busy; b.go.textContent = c?.mine ? 'Move to VS Code' : s?.question ? 'Answer in VS Code' : s?.live ? 'Go to this session' : 'Open in VS Code';
    },
  };
}
