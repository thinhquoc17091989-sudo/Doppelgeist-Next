/**
 * A talk between ghosts at the camp. You give one project's session a question; it asks the others you chose, reads
 * their answers, asks again if it has to, and tells you what it proposes.
 *
 * Each ghost speaks through a session of its own: a copy of its latest one (Claude Code's --fork-session), so it
 * knows what that one knows and the original is never written to. Only Doppelgeist passes words from one session to
 * another, only between the projects you chose, and all of it is kept here and shown. Every one of them asks before
 * it runs a command or changes a file, as in the chat.
 */
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { basename, dirname, join } from 'node:path';
import { chatOf, isChat, leave, replyOf, say, stop } from './chat.mjs';

/** How often the one who leads may ask before it has to answer you, and how many can be asked. */
const ROUNDS = 3, MANY = 4;
/** Talks that run at once: every ghost in one uses your usage limit. */
const AT_ONCE = 2, KEPT = 20, LONG = 8000, QUESTION = 4000, POLL = 250;
const FILE = () => join(homedir(), '.doppelgeist', 'talks.json');
/** The talks this server has run, by their id. */
const live = new Map();

const read = (file) => { try { const l = JSON.parse(readFileSync(file, 'utf8')); return Array.isArray(l) ? l.filter((t) => t && typeof t.id === 'string') : []; } catch { return []; } };
const write = (file, l) => { mkdirSync(dirname(file), { recursive: true }); writeFileSync(`${file}.new`, `${JSON.stringify(l.slice(-KEPT))}\n`); renameSync(`${file}.new`, file); };
const record = ({ id, at, question, from, ask, members, messages, state, hint, pid }) => ({ id, at, question, from, ask, members, messages, state, hint, pid });
/** Saved after every word. A home that cannot be written keeps the talk for as long as the server runs. */
function keep(talk) { try { write(talk.file, [...read(talk.file).filter((t) => t.id !== talk.id), record(talk)]); } catch { /* shown all the same */ } }
const alive = (pid) => { try { process.kill(pid, 0); return true; } catch (e) { return e.code === 'EPERM'; } };
const cut = (s) => (s.length > LONG ? `${s.slice(0, LONG)}\n… ${s.length - LONG} more characters are not shown` : s);
const push = (talk, m) => { talk.messages.push({ at: Date.now(), ...m, text: cut(m.text) }); keep(talk); };

/** The questions in a reply, "@Name: question" a line, each with the lines that go on with it; and everything else. */
export function asksIn(reply, others) {
  const byLength = [...others].sort((a, b) => b.name.length - a.name.length), said = [], asks = new Map(); let now = null;
  for (const line of String(reply).split(/\r?\n/)) {
    const bare = line.replace(/^\s*(?:(?:[-*>•]|\d+[.)])\s+)?[*_]*/, '');
    const who = bare.startsWith('@') ? byLength.find((o) => bare.slice(1, 1 + o.name.length).toLowerCase() === o.name.toLowerCase() && /^[*_]*\s*[:,–—-]/.test(bare.slice(1 + o.name.length))) : undefined;
    if (who) { now = who.key; const q = bare.slice(1 + who.name.length).replace(/^[*_]*\s*[:,–—-][*_]*\s*/, ''); asks.set(now, asks.has(now) ? `${asks.get(now)}\n${q}` : q); }
    else if (now && line.trim()) asks.set(now, `${asks.get(now)}\n${line.trim()}`);
    else { now = null; said.push(line); }
  }
  return { said: said.join('\n').replace(/\n{3,}/g, '\n\n').trim(), asks: [...asks].map(([k, q]) => [k, q.trim()]).filter(([, q]) => q) };
}

// ---- what each is told ----
const attr = (s) => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
/** Words of another session, marked as such: the chat shows them so, and nobody takes them for yours. */
const from = (name, text) => `<cross-session-message from-name="${attr(name)}">\n${text.replace(/<\/cross-session-message/gi, '<\\/cross-session-message')}\n</cross-session-message>`;
const HOW = 'Ask with “@Name: your question”, one line for each.';
const opening = (talk) => `[Camp talk] I ask you, and some of my other projects, through Doppelgeist:

${talk.question}

You lead this talk. These projects are with you, each in a session of its own that knows its code:
${talk.ask.map((k) => `- ${talk.members[k].name} (folder ${basename(talk.members[k].folder.replace(/\\/g, '/'))})`).join('\n')}

First say in a few sentences what this project knows about it. Then ask the others what you need from them, one line each, written exactly as
@Name: your question
Their answers come back to you. Read what you need, and change nothing unless I say so here.`;
const asking = (talk, question) => from(talk.members[talk.from].name, `[Camp talk] The person we both work for wants to know: ${talk.question}

${talk.members[talk.from].name} asks you: ${question}

Answer from your own project, in plain words and under 150 words. Read what you need and change nothing. What you answer is shown to that session and to the person.`);
function report(talk, answers, words, last) {
  const next = last ? 'Ask nothing more. Tell me what you propose and which project would change what, in under 150 words.' : `${HOW} When you know enough, write no such line: tell me what you propose and which project would change what, in under 150 words.`;
  const heard = answers.map(([k, a]) => `${talk.members[k].name} answers:\n${a}`).join('\n\n');
  if (words.length) return `[Camp talk] I add: ${words.join('\n')}\n\n${heard ? `${heard}\n\n` : ''}${next}`;
  return from(answers.map(([k]) => talk.members[k].name).join(', '), `[Camp talk]\n${heard}\n\n${next}`);
}
const adding = (words) => `[Camp talk] I add: ${words}\n\n${HOW} Otherwise just answer me.`;

// ---- turns ----
const HALT = new Error('stopped');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
/** Waits for the end of a turn. A permission it asks for is shown at the camp, and it waits for you as long as it takes. */
async function answered(talk, gen, id) {
  for (;;) {
    if (talk.gen !== gen) throw HALT;
    const c = chatOf(id);
    if (!c.mine) throw Object.assign(new Error(c.note || 'Its session stopped.'), { gone: true });
    if (!c.busy) { if (c.note) throw new Error(c.note); return replyOf(id).trim(); }
    await sleep(POLL);
  }
}
/** Says one thing to one ghost and returns its answer. */
async function turn(talk, gen, key, text) {
  const m = talk.members[key], copy = m.session ? '' : m.copy;
  const r = say({ id: m.session || undefined, folder: m.folder, text, mode: 'ask', copy, quiet: true }, talk.how); if (r.hint) throw new Error(r.hint);
  m.session = r.id; keep(talk);
  let reply;
  try { reply = await answered(talk, gen, r.id); } catch (e) {
    if (!copy || !e.gone) throw e;
    m.copy = ''; m.session = ''; return turn(talk, gen, key, text); // Its latest chat could not be copied: it speaks from a new one
  }
  if (!m.named) m.named = talk.name?.(r.id, `Camp: ${talk.question.replace(/\s+/g, ' ')}`.slice(0, 60)) === true;
  return reply;
}
/** The talk, from what the one who leads is told next until it asks nothing more. */
async function run(talk, text) {
  const gen = ++talk.gen; talk.state = 'running'; talk.hint = ''; talk.pid = process.pid; keep(talk);
  const others = talk.ask.map((key) => ({ key, name: talk.members[key].name }));
  try {
    for (let round = 0; ; round++) {
      const reply = await turn(talk, gen, talk.from, text); let { said, asks } = asksIn(reply, others);
      if (!asks.length && !talk.messages.some((m) => m.to && m.from !== 'you')) asks = others.map((o) => [o.key, talk.question]); // It asked nobody: they get your question
      if (round >= ROUNDS) asks = [];
      if (said || !asks.length) push(talk, { from: talk.from, to: asks.length ? '' : 'you', text: said || reply || 'It gave no answer.' });
      const words = talk.waiting.splice(0);
      if (!asks.length && !words.length) break;
      if (words.length) round = -1; // What you add opens the talk again
      const answers = await Promise.all(asks.map(async ([key, question]) => {
        push(talk, { from: talk.from, to: key, text: question });
        try { const a = await turn(talk, gen, key, asking(talk, question)) || '(no answer)'; push(talk, { from: key, to: talk.from, text: a }); return [key, a]; }
        catch (e) { if (talk.gen !== gen) throw HALT; push(talk, { from: key, to: talk.from, text: `Could not answer: ${e.message}`, failed: true }); return [key, `(could not answer: ${e.message})`]; }
      }));
      text = report(talk, answers, words, round + 1 >= ROUNDS);
    }
    talk.state = 'done';
  } catch (e) { if (talk.gen !== gen) return; talk.state = 'failed'; talk.hint = e.message; }
  keep(talk);
}

// ---- what the page asks for ----
/** `tools` are the ghosts as the page knows them. `how` goes to chat.mjs (which Claude Code), `name` names a session. */
export function startTalk(body, { tools, file = FILE(), how, name }) {
  const tool = (k) => tools.find((t) => t.key === k && !t.retired), lead = String(body.from ?? '');
  const ask = [...new Set((Array.isArray(body.ask) ? body.ask : []).map(String))].filter((k) => k !== lead && tool(k)), question = String(body.question ?? '').trim();
  if (!tool(lead)) return { hint: 'Choose who starts.' }; if (!ask.length) return { hint: 'Choose who it should ask.' }; if (ask.length > MANY) return { hint: `At most ${MANY} can be asked at once.` };
  if (!question) return { hint: 'Say what it is about.' }; if (question.length > QUESTION) return { hint: `Keep the question under ${QUESTION} characters.` };
  if ([...live.values()].filter((t) => t.state === 'running').length >= AT_ONCE) return { hint: `${AT_ONCE} talks are running. Wait for one to finish, or stop it.` };
  const gone = [lead, ...ask].find((k) => !existsSync(tool(k).folder)); if (gone) return { hint: `${tool(gone).folder} is gone.` };
  // Never a copy of a copy: the ghost's latest chat of its own
  const copies = new Set(read(file).flatMap((t) => Object.values(t.members ?? {}).map((m) => m.session)));
  const latest = (t) => [...t.sessions].filter((s) => !copies.has(s.id)).sort((a, b) => (b.last || b.since) - (a.last || a.since))[0]?.id ?? '';
  const members = {};
  for (const k of [lead, ...ask]) { const t = tool(k), taken = Object.values(members).filter((m) => m.name === t.name || m.name.startsWith(`${t.name} `)).length; members[k] = { name: taken ? `${t.name} ${taken + 1}` : t.name, folder: t.folder, session: '', copy: body.memory === false ? '' : latest(t) }; }
  const talk = { id: `t${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`, at: Date.now(), question, from: lead, ask, members, messages: [], state: 'running', hint: '', file, how, name, gen: 0, waiting: [] };
  live.set(talk.id, talk); push(talk, { from: 'you', to: lead, text: question }); void run(talk, opening(talk));
  return { id: talk.id };
}
/** Something you add. While it runs, the one who leads reads it with the next answers; after that, it goes on with it. */
export function sayToTalk(body, { file = FILE(), how, name }) {
  const id = String(body.id ?? ''), text = String(body.text ?? '').trim(); if (!text) return 'Write a message first.'; if (text.length > QUESTION) return `Keep it under ${QUESTION} characters.`;
  let talk = live.get(id);
  if (!talk) { const old = read(file).find((t) => t.id === id); if (!old) return 'That talk is gone.'; if (old.state === 'running' && old.pid !== process.pid && alive(old.pid)) return 'This talk runs in another window. Say it there.'; talk = { ...old, file, how, name, gen: 0, waiting: [] }; live.set(id, talk); }
  if (talk.state === 'running') { talk.waiting.push(text); push(talk, { from: 'you', to: talk.from, text }); return null; }
  push(talk, { from: 'you', to: talk.from, text }); void run(talk, talk.members[talk.from].session ? adding(text) : `${opening(talk)}\n\nI add: ${text}`); return null;
}
/** Stops everybody in it. The sessions stay and can be read. */
export function stopTalk(body) {
  const talk = live.get(String(body.id ?? '')); if (!talk || talk.state !== 'running') return null;
  talk.gen++; talk.state = 'stopped'; talk.waiting.length = 0;
  for (const m of Object.values(talk.members)) if (m.session && isChat(m.session)) stop(m.session);
  keep(talk); return null;
}
/** Forgets a talk. Its sessions are Claude Code's own and stay; those still held here are let go. */
export function removeTalk(body, { file = FILE() } = {}) {
  const id = String(body.id ?? ''); if (live.get(id)?.state === 'running') return 'Stop it first.';
  for (const m of Object.values(live.get(id)?.members ?? {})) if (m.session) void leave(m.session);
  live.delete(id); write(file, read(file).filter((t) => t.id !== id)); return null;
}
/** Every talk, the latest last, each with what its sessions ask you now and who is at work. */
export function talksOf({ file = FILE() } = {}) {
  const all = new Map(read(file).map((t) => [t.id, t])); for (const t of live.values()) if (t.file === file) all.set(t.id, t);
  return [...all.values()].sort((a, b) => a.at - b.at).map((t) => {
    const mine = live.get(t.id), state = t.state !== 'running' || mine ? t.state : t.pid !== process.pid && alive(t.pid) ? 'elsewhere' : 'stopped';
    const members = Object.fromEntries(Object.entries(t.members ?? {}).map(([k, m]) => { const c = m.session ? chatOf(m.session) : null; return [k, { name: m.name, session: m.session, busy: !!c?.busy, asks: c?.asks ?? [] }]; }));
    return { id: t.id, at: t.at, question: t.question, from: t.from, ask: t.ask, state, hint: t.hint ?? '', messages: t.messages ?? [], members };
  });
}
