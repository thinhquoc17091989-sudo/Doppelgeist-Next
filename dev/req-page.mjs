/** The requirements page's side of the server: where each requirement stands, what a person decides about it, and giving one to a session. */
import { existsSync } from 'node:fs';
import { addItem, readBacklog, readItem } from './backlog.mjs';
import { standing } from './board.mjs';
import { say } from './chat.mjs';
import { earnWisdom } from './hunt.mjs';
import { inside } from './outputs.mjs';
import { addReq, agreeTo, DIR, edit, fileOf, forget, line, prepareFile, readAll, readMine, saveMine } from './requirements.mjs';

/** Built is what the file says is built; tested is what it says a test proves. A session at work comes before both. */
export const stateOf = (r, runs) => (r.change ? 'changed' : r.draft ? 'draft' : runs ? 'building' : r.checks.length && r.checks.every((c) => c.ok) ? 'works' : r.code.length || r.checks.some((c) => c.ok) ? 'untested' : 'agreed');

export function reqPage(key, { tools, dir = DIR(), backlog }) {
  const t = tools.find((x) => x.key === key); if (!t) return { file: '', features: [], items: [], ideas: [], drafting: null }; const { mine, ...all } = readAll(t.folder, { dir, keep: true });
  const at = (h) => { if (!h) return null; const s = standing({ lane: 'run', sessions: [h] }, t.sessions); return { id: h.id, title: t.sessions.find((x) => x.id === h.id)?.title ?? '', runs: s.lane === 'run', asks: s.asks === true, step: s.step ?? '', said: s.said ?? '', known: s.known }; };
  const d = at(mine.drafting); return { ...all, items: all.items.map((r) => { const s = at(mine.sessions[r.id]); return { ...r, state: stateOf(r, s?.runs), session: s }; }), drafting: d?.runs ? d : null, ideas: readBacklog(backlog).filter((i) => i.key === key && i.lane !== 'done' && !i.arch).map((i) => ({ id: i.id, title: i.title, kind: i.kind })) };
}

const RULES = (file) => `Follow the rules at the top of ${file}.`;
export const DRAFT = (file) => `Write down what this project must do, in ${file}. It is there already, with its rules and the form at the top: read them first. Change no other file.\n\nRead the README, docs, specs, architecture/ and the code, and write each thing the project does for its users as one requirement in plain words, grouped into a few features with one line about each. As few as tell the whole story: 5 to 20. When the project states requirements already, take those over and keep their numbers. Every one is a draft, with two to four checks that show it is done. Tick a check only when you found a test for it, and name the block and the code where you know them. Do not guess: write what you are not sure of as an open question. When you are done, tell me in short what I should look at first.`;
const list = (h, l) => (l.length ? [`${h}:\n${l.map((x) => `- ${x}`).join('\n')}`] : []);
export const briefFor = (r) => [`Requirement ${r.id}: ${r.title}`, `What it must do: ${r.words}`, ...list('It is done when', r.checks.map((c) => `${c.text}${c.ok ? ' (tested already)' : ''}`)), ...list('Decided', r.decided), ...list('Still open, ask me', r.open), ...(r.block ? [`Part of the architecture: ${r.block}`] : []), ...list('Code', r.code)].join('\n\n');
const ASK = {
  build: (r, f) => `Build this requirement of the project.\n\n${briefFor(r)}\n\nFirst check what the code does already. Write a test for every check. ${RULES(f)} Tick each check in ${f} once its test passes, and bring the Block and Code lines of ${r.id} up to date. When you are done, tell me in short what changed and how to check it.`,
  tests: (r, f) => `Write the tests that are missing for this requirement. Do not change what the code does: if a test shows that it is wrong, tell me.\n\n${briefFor(r)}\n\n${RULES(f)} Tick each check in ${f} once its test passes.`,
  talk: (r, f) => `I want to make this requirement clear before anyone works on it. Do not build anything. Ask me one question at a time, with a suggestion where you have one.\n\n${briefFor(r)}\n\n${RULES(f)} When it is clear, change only ${r.id} in ${f}: ${r.draft ? 'it is a draft, so you may write its words and checks anew, and take away the open questions I answered' : 'propose the new words'}.`,
};

/** Answers POST /api/ghosts/reqs/<what>: { hint } when it did not work, else what the page needs to know. */
export async function reqAct(what, b, { tools, dir = DIR(), backlog, claude, openFile, hunt }) {
  const t = tools.find((x) => x.key === b.key), id = String(b.id ?? ''), o = claude ? { claude } : {}; if (!t) return { hint: 'That tool is gone.' }; const { folder } = t; if (!existsSync(folder)) return { hint: `${folder} is gone.` };
  const all = readAll(folder, { dir, keep: true }), r = all.items.find((x) => x.id === id), mine = all.mine, file = () => fileOf(folder).rel, wiser = (way, words) => earnWisdom({ key: t.key, what: way, about: `${id} ${words}`, text: r.title }, hunt), runs = (h) => !!h && standing({ lane: 'run', sessions: [h] }, t.sessions).lane === 'run', ask = (text) => say({ folder, text, mode: b.mode }, o);
  if (what === 'draft') { if (runs(mine.drafting)) return { hint: 'A session is writing them already.' }; const hint = prepareFile(folder); if (hint) return { hint }; const a = ask(DRAFT(file())); if (a.hint) return a; saveMine({ ...readMine(folder, dir), drafting: { id: a.id, at: Date.now() } }, dir); return { id: a.id }; }
  if (what === 'add') {
    const i = b.item ? readItem(b.item, backlog) : null; if (b.item && i?.key !== t.key) return { hint: 'That item is gone.' }; const words = line(i ? i.want || i.title : b.words); if (!words) return { hint: 'Write what it must do first.' };
    const hint = prepareFile(folder); if (hint) return { hint }; const title = line(i ? i.title : words.split(' ').slice(0, 6).join(' ').replace(/[.,;:]$/, ''), 100);
    return { req: addReq(folder, { title, words, feature: line(b.feature, 80), ...(i ? { from: 'the backlog', open: i.open.map((x) => line(x)), decided: i.decided.map((x) => line(x)), checks: i.done_when ? [{ text: line(i.done_when), test: '', ok: false }] : [] } : {}) }, { dir }) };
  }
  if (!r) return { hint: 'That requirement is gone.' };
  if (what === 'agree') {
    if (r.change) { // Only to what the person has seen
      if (String(b.now ?? '') !== r.change.now) return { hint: 'It changed again just now. Look once more.' }; if (r.change.gone) { forget(folder, id, dir); wiser('decide', ''); return {}; }
      edit(folder, id, (x) => ({ ...x, words: line(r.change.now), proposed: '', because: '', checks: x.checks.map((c) => ({ ...c, ok: false })) })); agreeTo(folder, id, dir); wiser('decide', line(r.change.now)); return {};
    }
    if (!r.draft) return {}; if (String(b.now ?? '') !== r.words) return { hint: 'It changed again just now. Look once more.' }; if (!r.words) return { hint: 'Write what it must do first.' }; if (r.open.length) return { hint: 'A question is still open. Answer it first.' }; edit(folder, id, (x) => ({ ...x, state: '' })); agreeTo(folder, id, dir); wiser('agree', r.words); return {};
  }
  if (what === 'keep') { if (!r.change) return {}; wiser('decide', `not ${r.change.now}`); if (r.change.gone) { const a = mine.agreed[id]; addReq(folder, { id, feature: a.feature }, { dir, raw: a.raw }); return {}; } edit(folder, id, (x) => ({ ...x, words: r.change.was, proposed: '', because: '' })); return {}; }
  if (what === 'delete') { if (runs(mine.sessions[id])) return { hint: 'A session is working on it. Stop it first, or wait until it has finished.' }; edit(folder, id, () => null); forget(folder, id, dir); return {}; }
  if (what === 'backlog') { const n = addItem({ kind: 'task', title: r.title, want: r.words, decided: r.decided, open: r.open, files: r.code, done_when: r.checks.map((c) => c.text).join('\n'), why: `Requirement ${id} in ${file()}` }, { folder, lane: 'next', ...(backlog ? { dir: backlog } : {}) }); return n ? {} : { hint: 'It could not be put there.' }; }
  if (what === 'code') { const f = r.code.includes(b.file) && inside(folder, b.file); return f ? { hint: await openFile(folder, f.full) ?? undefined } : { hint: 'That file is not there any more.' }; }
  if (r.change && what !== 'talk') return { hint: 'Decide about the change first.' };
  if (what === 'write') { // The person's own words: agreed as they are, and what was tested before has to be tested again
    const words = line(b.words), title = line(b.title, 100); if (!words || !title) return { hint: 'It needs a name, and what it must do.' }; const checks = (Array.isArray(b.checks) ? b.checks : []).map((c) => line(c)).filter(Boolean).slice(0, 30), feature = line(b.feature, 80);
    const save = (x) => ({ ...x, title, words, checks: checks.map((c) => { const old = x.checks.find((y) => y.text === c); return { text: c, test: old?.test ?? '', ok: !!old?.ok && words === x.words }; }) }), next = edit(folder, id, save);
    if (feature !== next.feature) { edit(folder, id, () => null); addReq(folder, { ...next, feature }, { dir }); } if (!r.draft) agreeTo(folder, id, dir); return {};
  }
  if (what === 'answer') { const q = String(b.open ?? ''), a = line(b.text); if (!a) return { hint: 'Write your answer first.' }; edit(folder, id, (x) => ({ ...x, open: x.open.filter((y) => y !== q), decided: x.open.includes(q) ? [...x.decided, `${q} ${a}`] : x.decided })); return {}; }
  if (Object.hasOwn(ASK, what)) {
    if (what !== 'talk' && r.draft) return { hint: 'Agree to it first.' }; if (runs(mine.sessions[id])) return { hint: 'A session is working on it already.' }; const a = ask(ASK[what](r, file())); if (a.hint) return a;
    if (what !== 'talk') { const m = readMine(folder, dir); m.sessions[id] = { id: a.id, at: Date.now() }; saveMine(m, dir); } return { id: a.id };
  }
  return null;
}
