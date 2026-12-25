/**
 * A request from the review page, given to Claude. It runs as a session of the project (dev/chat.mjs), so it is seen,
 * answered and stopped in Sessions like any other. One conversation takes the requests one after the other for as long
 * as Doppelgeist holds it; after that, or after a restart, a new one begins.
 *
 * The page waits for the notes a Kiro CLI's hooks leave: the request was taken, the turn is over. Claude Code's hooks
 * leave the same ones, but only when the project's hooks run, so what the hooks did not say is written here.
 */
import { mkdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { chatOf, isChat, replyOf, say, setMode } from './chat.mjs';
import { forClaude, setUpFor } from '../bin/which-ai.mjs';

const EVERY = 700;
export const NOT_SET_UP = 'This project is not set up for Claude yet. Press “Set up for Claude” beside where the request goes.';

/** `tell` gets { id, state, ask?, note? } whenever the session changes: works, asks, done or failed. */
export function claudeFor(root, { claude, tell = () => {}, auto = () => false } = {}) {
  let id = '', timer = null, last = '', since = 0;
  const options = claude ? { claude } : {}, note = (name, data) => { const f = join(root, '.doppel', name); let at = 0; try { at = statSync(f).mtimeMs; } catch { /* none yet */ } if (at >= since) return; mkdirSync(join(root, '.doppel'), { recursive: true }); writeFileSync(f, `${JSON.stringify({ at: new Date().toISOString(), ...data })}\n`); };
  const now = () => { if (!id) return null; const c = chatOf(id), ask = c.asks[0]; return { id, state: ask ? 'asks' : c.busy ? 'works' : c.note && !/^Auto is not available/.test(c.note) ? 'failed' : 'done', ...(ask ? { ask: ask.title ?? ask.questions?.[0]?.text ?? 'It asks you something.' } : {}), ...(c.note ? { note: c.note } : {}) }; };
  const look = () => {
    const s = now(), text = JSON.stringify(s); if (!s) return; if (text !== last) { last = text; tell(s); }
    if (s.state !== 'done' && s.state !== 'failed') return;
    clearInterval(timer); timer = null; note('cli-stopped.json', { reply: String(replyOf(id) || s.note || '').trim().slice(0, 400) });
  };
  return {
    now,
    /** Returns { where, session } or { hint }. */
    async send(request) {
      if (!setUpFor(root).claude) return { hint: NOT_SET_UP };
      const mode = auto() ? 'auto' : 'ask', text = forClaude(request); if (id && isChat(id) && !chatOf(id).busy) await setMode(id, mode); // Changed since: it ends once idle, and a new one starts below
      const again = !!id && isChat(id), started = Date.now(), r = say({ id: again ? id : undefined, folder: root, live: again, text, mode, design: true }, options); if (r.hint) return r;
      id = r.id; since = started; last = ''; clearInterval(timer); timer = setInterval(look, EVERY); timer.unref?.();
      setTimeout(() => { if (id === r.id && isChat(id)) note('cli-ack.json', { prompt: text.slice(0, 300) }); }, 6000).unref?.(); look();
      return { where: 'Claude', session: id };
    },
    close() { clearInterval(timer); timer = null; },
  };
}
