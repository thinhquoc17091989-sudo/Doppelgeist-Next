#!/usr/bin/env node
/**
 * The tool a Claude Code session uses to save to the person's backlog, so a brainstorm ends in items that still
 * make sense weeks later. Claude Code starts it in every project (dev/backlog-tool.mjs puts it there), so it is
 * small and needs no packages: JSON-RPC, one message per line. Only protocol messages may go to stdout.
 */
import { readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { createInterface } from 'node:readline';
import { addItem, changeItem, keyOf, missing, readBacklog, readItem } from '../dev/backlog.mjs';

const FOLDER = process.env.CLAUDE_PROJECT_DIR || process.cwd();
/** The session that started this tool. Its own file is asked first: /clear gives a running program a new session. */
function session() {
  try { const s = JSON.parse(readFileSync(join(homedir(), '.claude', 'sessions', `${process.ppid}.json`), 'utf8')); if (typeof s.sessionId === 'string') return { id: s.sessionId, title: s.nameSource === 'derived' ? '' : String(s.name ?? '') }; } catch { /* another program, or an older version */ }
  return { id: process.env.CLAUDE_CODE_SESSION_ID ?? '', title: '' };
}

const str = (description) => ({ type: 'string', description }), list = (description) => ({ type: 'array', items: { type: 'string' }, description });
const FIELDS = {
  title: str('Short and plain, as the person would say it. Not a sentence.'), kind: { type: 'string', enum: ['idea', 'bug', 'task'], description: 'idea: not decided yet. task: decided work. bug: something is wrong.' },
  want: str('What the person wants, in one to three sentences.'), why: str('Why they want it: the need behind it.'),
  happens: str('Bug: what happens now, with the exact error text if there is one.'), should: str('Bug: what should happen instead.'), steps: list('Bug: the steps that make it happen, one per entry, with the environment when it matters.'), tried: list('What was already tried, and what came of it.'),
  decided: list('What was decided in the conversation.'), rejected: { type: 'array', items: { type: 'object', properties: { what: { type: 'string' }, why: { type: 'string' } }, required: ['what'] }, description: 'What was turned down, and why, so nobody proposes it again.' },
  open: list('Questions still open.'), files: list('Files and mockups involved, relative to the project.'), done_when: str('How the person will know it is done.'), quote: str('One line of the person\'s own words that says it best, copied exactly.'),
};
const TOOLS = [
  { name: 'add_to_backlog', description: 'Saves ideas, tasks and bugs to the person\'s Doppelgeist backlog. Use it when they ask to put something in the backlog or to remember it for later, never on your own. Saving is all they asked for then: do not start on the items or change any files. A new session will start on an item weeks later without this conversation, so write down everything it needs: the reason, what was decided, what was rejected and why, the files. One item per separate piece of work. If something important is missing, such as how to make a bug happen, ask the person before you save; if they do not know, leave the field out and never make it up. Call list_backlog first when an item may be there already.', inputSchema: { type: 'object', properties: { items: { type: 'array', minItems: 1, maxItems: 20, items: { type: 'object', properties: FIELDS, required: ['title', 'kind'] } } }, required: ['items'] } },
  { name: 'list_backlog', description: 'The person\'s Doppelgeist backlog for this project: every item that is not done, with its id.', inputSchema: { type: 'object', properties: {} }, annotations: { readOnlyHint: true } },
  { name: 'update_backlog_item', description: 'Completes or corrects one item of the person\'s Doppelgeist backlog in this project. Only the fields you give change; a list you give replaces the old list, so include what should stay.', inputSchema: { type: 'object', properties: { id: str('The item\'s id.'), ...FIELDS }, required: ['id'] } },
];
const lines = (l) => l.map((i) => `- ${i.title} (${i.kind}, id ${i.id})${missing(i) ? `. Missing: ${missing(i)}` : ''}`).join('\n');
function run(name, a) {
  if (name === 'add_to_backlog') { const s = session(), l = (Array.isArray(a.items) ? a.items : []).slice(0, 20).map((i) => addItem(i, { folder: FOLDER, chat: s.id, chat_title: s.title, fresh: true })).filter(Boolean); if (!l.length) throw new Error('Nothing was saved: every item needs a title.'); return `Saved ${l.length === 1 ? '1 item' : `${l.length} items`} to the backlog. The person finds them there as new.\n${lines(l)}`; }
  if (name === 'list_backlog') { const l = readBacklog().filter((i) => i.key === keyOf(FOLDER) && i.lane !== 'done'); return l.length ? lines(l) : 'The backlog of this project is empty.'; }
  if (name === 'update_backlog_item') { const i = readItem(a.id); if (!i || i.key !== keyOf(FOLDER)) throw new Error('There is no such item in this project. list_backlog gives the ids.'); return `Changed.\n${lines([changeItem(i.id, a)])}`; }
  throw new Error(`There is no tool ${name}.`);
}

const send = (o) => process.stdout.write(`${JSON.stringify({ jsonrpc: '2.0', ...o })}\n`);
createInterface({ input: process.stdin }).on('line', (l) => {
  let m; try { m = JSON.parse(l); } catch { return; } if (m?.id === undefined || !m.method) return; // Only requests are answered
  if (m.method === 'initialize') return send({ id: m.id, result: { protocolVersion: String(m.params?.protocolVersion ?? '2025-06-18'), capabilities: { tools: {} }, serverInfo: { name: 'doppelgeist-backlog', title: 'Doppelgeist backlog', version: '1' } } });
  if (m.method === 'ping') return send({ id: m.id, result: {} }); if (m.method === 'tools/list') return send({ id: m.id, result: { tools: TOOLS } });
  if (m.method !== 'tools/call') return send({ id: m.id, error: { code: -32601, message: 'Not supported.' } });
  try { send({ id: m.id, result: { content: [{ type: 'text', text: run(m.params?.name, m.params?.arguments ?? {}) }] } }); } catch (e) { send({ id: m.id, result: { isError: true, content: [{ type: 'text', text: e.message }] } }); }
});
