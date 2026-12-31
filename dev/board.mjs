/** The backlog page's side of the server: every tool with its items, where each item stands, and giving one to a session. */
import { existsSync } from 'node:fs';
import { basename } from 'node:path';
import { addItem, briefOf, changeItem, handOver, keepItem, keyOf, missing, moveItem, pictureOf, picturePath, readBacklog, readItem, removeItem } from './backlog.mjs';
import { findNode, hasTool, installTool } from './backlog-tool.mjs';
import { chatOf, picturesOf, say } from './chat.mjs';
import { keepDesign } from './ask-claude.mjs';
import { archOf, ASK_MAP, prepare, waitsIn } from './projects.mjs';
import { countReqs } from './requirements.mjs';

const cut = (s, n = 1200) => (s.length > n ? `${s.slice(0, n).trimEnd()}…` : s);
/**
 * Where an item stands. One that was given to a session follows it: at work while it runs or asks, to be checked
 * once it has finished its turn. Only a person says it is done.
 */
export function standing(i, sessions, chat = chatOf, now = Date.now()) {
  if (i.lane !== 'run') return { lane: i.lane }; const h = i.sessions.at(-1); if (!h) return { lane: 'check', said: '' };
  const s = sessions.find((x) => x.id === h.id), c = chat(h.id), asks = c.asks.length > 0 || !!s?.question;
  const paste = !!h.paste && !!s?.live && !c.mine && !(s.last > h.at); // Copied for a session elsewhere, which has not had it yet
  const works = paste || c.busy || now - h.at < 4000 || (s && s.state !== 'needs' && s.state !== 'rest');
  return { lane: asks || works ? 'run' : 'check', asks, since: h.at, step: paste ? 'Waiting for you to paste it there' : s?.thinks || !s?.steps.length ? 'Thinking or writing' : s.steps.at(-1), paste, said: paste ? '' : cut(c.note || s?.said || (s ? '' : 'This session is more than a week old, or was removed.')), known: !!s };
}

/** A session an item can be sent to, with how it works now. One that is open elsewhere is not Doppelgeist's to tell. */
function sendable(s) {
  const c = chatOf(s.id);
  return { id: s.id, title: s.title, app: s.app ?? '', state: s.state, since: s.since, asks: !!s.question, mine: c.mine, elsewhere: !!s.live && !c.mine, model: s.model ?? '', effort: s.effort ?? '', mode: (c.mine ? c.mode : s.mode) === 'auto' ? 'auto' : 'ask' };
}

/** Every tool that shows on the board: the ones on the track, and folders that only have items left. */
export function board({ tools, settings, looks, dir, home }) {
  const sessions = tools.flatMap((t) => t.sessions), items = readBacklog(dir), out = tools.map(({ sessions: l, ...t }) => ({ ...t, to: l.slice(0, 8).map(sendable), busy: l.filter((s) => s.state !== 'needs' && s.state !== 'rest').map((s) => ({ id: s.id, title: s.title })) }));
  for (const i of items) if (!out.some((t) => t.key === i.key)) { const mine = settings.tools[i.key] ?? {}; out.push({ key: i.key, folder: i.folder, name: mine.name || basename(i.folder.replace(/\\/g, '/')) || i.folder, look: looks.includes(mine.look) ? mine.look : looks[0], hidden: mine.hidden === true, state: 'rest', needs: 0, here: false, busy: [], to: [] }); }
  for (const t of out) t.arch = archOf(t.folder);
  const list = items.map((i) => {
    const at = out.find((t) => t.key === i.key); if (i.arch && i.lane === 'run' && at.arch === 'on') i = moveItem(i.id, 'done', { dir }) ?? i; // The map was approved, and that is what it was for
    const titles = (id) => sessions.find((s) => s.id === id)?.title ?? '', c = i.chat && sessions.find((s) => s.id === i.chat);
    return { ...i, ...standing(i, sessions), missing: missing(i), brief: i.lane === 'idea' || i.lane === 'next' ? briefOf(i) : '', chat_title: (c && c.title) || i.chat_title, chat_known: !!c, sessions: i.sessions.map((s) => ({ ...s, title: titles(s.id) })) };
  });
  return { tools: out, items: list, tool: hasTool({ home }) };
}

/** The ghosts page says for each tool what is planned there, and whether it has an architecture. */
export function withProjects(tools, { dir, reqs } = {}) { const l = readBacklog(dir); return tools.map((t) => { const mine = l.filter((i) => i.key === t.key), n = (lane) => mine.filter((i) => i.lane === lane).length, map = mine.find((i) => i.arch && i.lane === 'run'); return { ...t, project: { arch: archOf(t.folder), waits: waitsIn(t.folder), reqs: countReqs(t.folder, reqs), drawing: !!map && standing(map, t.sessions).lane === 'run', next: n('next'), ideas: n('idea'), check: mine.filter((i) => standing(i, t.sessions).lane === 'check').length } }; }); }

/**
 * An item for a session that exists already, as that session works now: a running one keeps its own settings, and
 * one that is started again gets back the mode and effort it had. Claude Code brings back its model by itself.
 * One that is open elsewhere gets the words to paste.
 */
function toSession(i, b, s, pictures, { dir, o }) {
  if (!s) return { hint: 'That session is gone.' }; const words = i.arch ? ASK_MAP : briefOf(i);
  if (b.copy) { const files = i.pictures.map((p) => picturePath(p, dir)); handOver(i.id, s.id, { dir, paste: true }); if (i.arch) keepDesign(i.folder, s.id); return { id: s.id, text: files.length ? `${words}\n\nLook at ${files.length === 1 ? 'this picture' : 'these pictures'}:\n${files.join('\n')}` : words }; }
  const r = say({ id: s.id, folder: i.folder, live: s.live, text: words, pictures, mode: b.mode === 'auto' || s.mode === 'auto' ? 'auto' : 'ask', model: b.model, effort: b.effort || s.effort, design: !!i.arch }, o);
  if (r.hint) return r; handOver(i.id, r.id, { dir }); if (i.arch) keepDesign(i.folder, r.id); return { id: r.id };
}

const SAVE = 'Put what we worked out in this chat in my backlog, with the add_to_backlog tool: every idea, task and bug that is not done yet, each with its background. Look at the backlog first, so nothing is there twice. If something important is missing, ask me before you save. If you do not have that tool, tell me to start this session again.';
const TALK = (i, start) => `${start} Do not build anything and do not change any files. Ask me one question at a time, with a suggestion where you have one. When it is clear, save what we agreed with the update_backlog_item tool (id ${i.id}).\n\n${briefOf(i)}`;
/** Answers POST /api/ghosts/backlog/<what>: { hint } when it did not work, else what the page needs to know. */
export async function boardAct(what, b, { tools, items = readBacklog, dir, home, claude, install = installTool, root }) {
  const id = String(b.id ?? ''), i = id ? readItem(id, dir) : null, gone = { hint: 'That item is gone.' }, sessions = tools.flatMap((t) => t.sessions), o = claude ? { claude } : {}, folder = tools.find((t) => t.key === b.key)?.folder ?? items(dir).find((x) => x.key === b.key)?.folder;
  const send = (to, text, pictures) => { const s = sessions.find((x) => x.id === to); return say({ id: s?.id, folder: i?.folder ?? folder, live: s?.live, text, pictures, mode: b.mode, design: !!i?.arch }, o); };
  if (what === 'tool') return { hint: install({ home }) ?? undefined };
  if (what === 'save') { // From the session window: this chat's results. A session open in VS Code gets the words to paste
    const s = sessions.find((x) => x.id === b.session); if (!s) return { hint: 'That session is gone.' }; if (!hasTool({ home }) && ((s.live && !s.chat) || !findNode())) return { hint: s.live && !s.chat ? 'A session open in VS Code or a terminal cannot save yet. Open the backlog and turn it on there.' : 'Saving needs Node.js. Install it from nodejs.org, then try again.' }; return s.live && !s.chat ? { text: SAVE } : say({ id: s.id, folder: tools.find((t) => t.sessions.includes(s)).folder, live: s.live, text: SAVE, mode: b.mode, model: b.model, effort: b.effort }, o);
  }
  if (what === 'add') { const pictures = picturesOf(b.pictures); if (!folder) return { hint: 'Choose a tool first.' }; if (!pictures) return { hint: 'A picture could not be added. Up to four fit, as PNG, JPEG or WebP.' }; const n = addItem(b.item, { folder, pictures, dir }); return n ? { id: n.id } : { hint: 'Write what it is about first.' }; }
  if (what === 'map') { // The first map of a project's architecture is work like any other: it stands on the board and has a session
    if (!folder) return { hint: 'That tool is gone.' }; if (!existsSync(folder)) return { hint: `${folder} is gone.` }; if (archOf(folder) !== 'no') return { hint: 'This project has a map already. Open it.' }; if (items(dir).some((x) => x.key === keyOf(folder) && x.arch && standing(x, sessions).lane === 'run')) return { hint: 'A session is drawing this map already.' };
    if (b.how === 'self' && b.kiro !== true && b.claude !== true && b.copilot !== true) return {}; const hint = await prepare(folder, { kiro: b.kiro === true, claude: b.claude === true, copilot: b.copilot === true }); if (hint || b.how === 'self') return { hint: hint ?? undefined }; const r = say({ folder, text: ASK_MAP, mode: b.mode, design: true }, o); if (r.hint) return r; // The architecture tools never ask: they check the map and hand it over
    for (const x of items(dir)) if (x.key === keyOf(folder) && x.arch && x.lane !== 'done') removeItem(x.id, dir); const n = addItem({ kind: 'task', title: 'Draw the architecture', want: 'Read the project and propose a first map of its parts. Change no code.', done_when: 'You approved the map.' }, { folder, arch: true, dir }); handOver(n.id, r.id, { dir }); keepDesign(folder, r.id); return { id: r.id };
  }
  if (!i) return gone;
  if (what === 'change') return changeItem(id, b.item, dir) ? {} : gone; if (what === 'keep') return keepItem(id, dir) ? {} : gone; if (what === 'delete') return removeItem(id, dir) ? {} : gone;
  if (what === 'move') { if (b.lane === 'run') return { hint: 'Start it instead.' }; const at = standing(i, sessions); if (at.lane === 'run' && !at.paste) return { hint: 'A session is working on it. Stop it first, or wait until it has finished.' }; return moveItem(id, b.lane, { before: String(b.before ?? ''), folder: folder ?? '', dir }) ? {} : { hint: 'It could not be moved there.' }; }
  if (what === 'start') {
    if (standing(i, sessions).lane === 'run') return { hint: 'A session is working on it already.' }; const pictures = i.pictures.map((p) => pictureOf(p, dir)).filter(Boolean).map((p) => ({ type: p.type, data: p.body.toString('base64') }));
    if (i.arch) { const hint = await prepare(i.folder); if (hint) return { hint }; }
    if (b.session) return toSession(i, b, tools.find((t) => t.key === i.key)?.sessions.find((s) => s.id === b.session), pictures, { dir, o });
    const r = send(b.where === 'chat' ? i.chat : '', i.arch ? ASK_MAP : briefOf(i), pictures); if (r.hint) return r; handOver(id, r.id, { dir }); if (i.arch) keepDesign(i.folder, r.id); return { id: r.id };
  }
  if (what === 'ask' || what === 'talk') {
    if (!hasTool({ home }) && !findNode()) return { hint: 'The answer is written into the item with Node.js. Install it from nodejs.org, then try again.' };
    if (what === 'talk') return send('', TALK(i, 'I want to complete this item of my backlog before anyone works on it.')); if (!sessions.some((s) => s.id === i.chat)) return { hint: 'That chat is more than a week old, or was removed. Talk it through instead.' }; const r = send(i.chat, TALK(i, `This item of my backlog came from our chat, and something is missing: ${missing(i) || 'its background'}. Fill in what you still know, and ask me the rest.`)); return r.hint ? { hint: `${r.hint} Or talk it through in a new session.` } : r;
  }
  return null;
}
