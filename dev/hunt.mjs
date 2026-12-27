/**
 * The server's side of the Hunt on the ghosts page. A tool's ghost gains experience only from real work in its
 * sessions: a turn that changed files, a check that passed, a commit that was made; and from the person's own
 * commits in its folder. Each message the person writes and Claude answers gives a little too. Reading gives nothing. Counting starts the first time the page is opened, so
 * every ghost begins plain. The game itself (gold, gear, the monster) is kept beside the count, in the person's
 * home folder: ~/.doppelgeist/hunt.json.
 *
 * Several pages can show the Hunt at once, in several windows with a server each. All of them share that file: what
 * happened stays in its log so that every page can show it, and one page at a time leads: only its game is kept.
 */
import { closeSync, copyFileSync, existsSync, mkdirSync, openSync, readdirSync, readFileSync, readSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { resultOf } from './review.mjs';
import { kindOf } from './sessions.mjs';
import { DAY_MOST, dayOf, give, proven, readWise, weekOf } from './wisdom.mjs';

/**
 * `works` is a result the person tried and found right: worth as much as a commit. A check is worth little, for a session
 * runs dozens a day by itself, and what it gives waits (`held`) until a commit or a result that works shows it was good for
 * something: only then does it count. Nothing of it is lost. A day has no limit: who works a lot grows a lot.
 * `talk` is a message of the person that was answered: it counts at once and proves nothing about the work that waits.
 * It has no limit either: that each level takes more than the last keeps it in balance.
 */
export const XP = { edit: 1, test: 1, talk: 0.5, commit: 10, works: 10 };
/** What the Clear Crystal adds to the XP of its ghost, in percent, by its rank (src/ghosts/hunt/quest.ts, the same). */
export const CRYSTAL = [5, 10, 15, 25];
/** A page that was not heard of for this long does not lead any more. */
export const LEASE = 12_000;
export const FILE = () => process.env.DOPPELGEIST_HUNT || join(homedir(), '.doppelgeist', 'hunt.json');
const plain = (o) => (o && typeof o === 'object' && !Array.isArray(o) ? o : {});
/** A command that writes files before it checks them. */
const ALSO = /<<-?\s*['"]?\w+|\bsed -i\b/, saidIn = (c) => (typeof c === 'string' ? c : some(c).map((x) => x.text ?? '').join('\n'));
const COMMIT = /\bgit\b[^\n;&|]*?\scommit\b/;
/** The files that hold the rules every session of a project reads. */
const RULES = /(^|[\\/])(CLAUDE\.md|\.kiro[\\/]steering[\\/][^\\/]+\.md)$/i;
/** What Claude Code writes in the person's place. */
const NOT_SAID = /^\s*(\[Request interrupted|<(command-|local-command-|bash-|task-notification|system-reminder))/;
const spoke = (r, c) => !r.isCompactSummary && (!r.origin?.kind || r.origin.kind === 'human') && !NOT_SAID.test(typeof c === 'string' ? c : c.filter((x) => x?.type === 'text').map((x) => x.text).join(' '));

/** What the XP of this week came from, by tool: results, commits, and the checks and edits those proved. */
const readWeek = (o) => ({ from: String(plain(o).from ?? ''), by: plain(plain(o).by) });
const some = (l) => (Array.isArray(l) ? l.filter((x) => x && typeof x === 'object') : []);
export function readHunt(file = FILE()) {
  let s = {}; try { s = plain(JSON.parse(readFileSync(file, 'utf8'))); } catch { /* not there yet */ }
  return { since: Number(s.since) || 0, marks: plain(s.marks), repos: plain(s.repos), xp: plain(s.xp), held: plain(s.held), week: readWeek(s.week), worked: Number(s.worked) || 0, built: Array.isArray(s.built) ? s.built : [], game: plain(s.game), log: some(s.log), made: some(s.made), wise: readWise(s.wise), owner: s.owner ? plain(s.owner) : null };
}
const rest = (ms) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
/** Runs `work` while no other window's server writes the file; null when it stays busy. */
function alone(file, patience, work) {
  const lock = `${file}.lock`, end = Date.now() + patience; mkdirSync(dirname(file), { recursive: true });
  for (;;) {
    try { closeSync(openSync(lock, 'wx')); break; } catch (e) {
      if (e.code !== 'EEXIST' && e.code !== 'EPERM') throw e;
      try { if (Date.now() - statSync(lock).mtimeMs > 10_000) rmSync(lock, { force: true }); } catch { /* just gone */ } // Left behind by a crash
      if (Date.now() >= end) return null;
      rest(15);
    }
  }
  try { return work(); } finally { rmSync(lock, { force: true }); }
}
/** Windows does not let a file be replaced while a program reads it, so that is tried again for a moment. */
function save(s, file) {
  mkdirSync(dirname(file), { recursive: true }); writeFileSync(`${file}.new`, JSON.stringify(s));
  for (let left = 10; ; left--) try { renameSync(`${file}.new`, file); return; } catch (e) { if (!left || !['EPERM', 'EACCES', 'EBUSY'].includes(e.code)) throw e; rest(20); }
}

const first = (s) => { const t = String(s ?? '').trim().split('\n')[0].replace(/\s+/g, ' ').trim(); return t.length > 80 ? `${t.slice(0, 79).trimEnd()}…` : t; };
/** The first line of the message in a `git commit` command; empty when the command does not show it. */
export function subjectOf(command) {
  const c = String(command ?? ''), at = c.search(COMMIT), rest = at < 0 ? '' : c.slice(at), here = /<<-?\s*(['"]?)\w+\1[^\n]*\n\s*([^\n]+)/.exec(rest) ?? /@(['"])\r?\n\s*([^\n]+)/.exec(rest);
  if (here) return first(here[2]);
  const m = /\s(?:-[a-zA-Z]*m|--message)[\s=]*(?:"((?:[^"\\]|\\.)*)"|'([^']*)'|([^\s"']+))/.exec(rest);
  return first(m ? (m[1]?.replace(/\\(["\\$`])/g, '$1') ?? m[2] ?? m[3]) : '');
}

/**
 * The work in some new lines of a transcript, oldest first. `mark` carries what is still open between two reads:
 * the calls that have no result yet, whether this request has already counted a change, and whether something changed
 * since the last check that counted: the same check again proves nothing new. The time and message of each commit are
 * added to `commits`. Two things give Wisdom and no XP: `fixed`, a test that failed and passes after the person said
 * something, and `rule`, a commit after a change to the project's rules. A check counts for `fixed` only when its
 * output reports the tests, so that any other command that failed is left out.
 */
export function workIn(rows, mark, commits = []) {
  const out = [], open = (mark.open = plain(mark.open));
  for (const r of rows) {
    if (r.isSidechain) continue; // A helper agent's own work
    const c = r.message?.content;
    if (r.type === 'user' && !r.isMeta && (typeof c === 'string' || (Array.isArray(c) && c.some((x) => x?.type === 'text')))) { mark.edited = false; if (spoke(r, c)) { mark.said = true; if (mark.failed) mark.told = true; } } // A new request
    if (!Array.isArray(c)) continue;
    if (mark.said && r.type === 'assistant' && !r.isApiErrorMessage && c.some((x) => x.type === 'text' || x.type === 'tool_use')) { mark.said = false; out.push('talk'); } // Answered
    for (const x of c) {
      if (r.type === 'assistant' && x.type === 'tool_use') {
        const shell = x.name === 'Bash' || x.name === 'PowerShell', what = shell && COMMIT.test(String(x.input?.command ?? '')) ? 'commit' : { build: 'edit', test: 'test' }[kindOf(x.name, x.input)];
        if (what) open[x.id] = what === 'commit' ? `commit ${subjectOf(x.input?.command)}` : what === 'test' && ALSO.test(String(x.input?.command ?? '')) ? 'test new' : what === 'edit' && RULES.test(String(x.input?.file_path ?? x.input?.path ?? '')) ? 'edit rules' : what;
      }
      if (r.type === 'user' && x.type === 'tool_result') {
        const call = open[x.tool_use_id]; if (!call) continue; delete open[x.tool_use_id]; const what = String(call).split(' ')[0];
        if (what === 'edit' || call === 'test new') { if (what === 'test' || x.is_error !== true) mark.stale = false; }
        if (call === 'edit rules' && x.is_error !== true) mark.ruled = true;
        if (what === 'test') {
          const ok = resultOf(saidIn(x.content), false)?.ok;
          if (ok === false) { mark.failed = true; mark.told = false; }
          else if (ok && x.is_error !== true) { if (mark.failed && mark.told) out.push('fixed'); mark.failed = mark.told = false; }
        }
        if (x.is_error === true || (what === 'edit' && mark.edited)) continue;
        if (what === 'test') { if (mark.stale || resultOf(saidIn(x.content), false)?.ok === false) continue; mark.stale = true; } // Many failures look like a success, because the command ended in a pipe
        if (what === 'edit') mark.edited = true;
        if (what === 'commit') commits.push({ at: Date.parse(r.timestamp) || 0, text: String(call).slice(7) });
        out.push(what);
        if (what === 'commit' && mark.ruled) { mark.ruled = false; out.push('rule'); }
      }
    }
  }
  const ids = Object.keys(open); for (const id of ids.slice(0, Math.max(0, ids.length - 50))) delete open[id]; // Calls that never answered
  return out;
}

/** The new whole lines of a transcript, from where the last read stopped. */
function newRows(path, mark, size) {
  let from = mark.at; if (size - from > 8e6) from = size - 8e6;
  const fd = openSync(path, 'r');
  try {
    const b = Buffer.alloc(size - from), got = readSync(fd, b, 0, b.length, from), end = b.lastIndexOf(10, got - 1);
    if (end < 0) return [];
    mark.at = from + end + 1;
    return b.toString('utf8', 0, end).split('\n').flatMap((l) => { try { return [JSON.parse(l)]; } catch { return []; } });
  } finally { closeSync(fd); }
}

/** Git's own list of what happened to a folder's current branch, looked for in the folder and above it. */
const logs = new Map();
function gitLog(folder) {
  const old = logs.get(folder); if (old && Date.now() - old.at < 60_000) return old.path;
  let path = null;
  for (let d = resolve(folder), up = ''; d !== up; up = d, d = dirname(d)) {
    const g = join(d, '.git'); if (!existsSync(g)) continue;
    try { path = join(statSync(g).isFile() ? resolve(d, readFileSync(g, 'utf8').replace(/^gitdir:\s*/, '').trim()) : g, 'logs', 'HEAD'); } catch { /* not readable */ } // A worktree names its place in a file
    break;
  }
  logs.set(folder, { at: Date.now(), path }); return path;
}
/** The new commits in some lines of that list. What a pull, a rebase or an amend moved is not one. */
export const commitsIn = (text) => text.split('\n').flatMap((l) => { const m = /\s(\d{9,}) [+-]\d{4}\tcommit(?: \((?:initial|merge)\))?: (.*)$/.exec(l); return m ? [{ at: Number(m[1]) * 1000, text: first(m[2]) }] : []; });
/** A session's commit shows up in its transcript and in Git. The second one to arrive is the same commit. */
function isNew(s, by, c) {
  const twin = s.made.find((m) => m.by !== by && !m.twin && Math.abs(m.at - c.at) < 600_000 && (m.text === c.text || !m.text || !c.text));
  if (twin) { twin.twin = true; return false; }
  s.made.push({ by, ...c }); s.made = s.made.slice(-40); return true;
}

/**
 * Whether the page `me` leads. The one in charge stays so while it is heard of, unless a page asks that is easier
 * to see: `rank` is 2 for the full page, 1 for the strip in VS Code, 0 for a page nobody sees.
 */
function leads(s, me, rank, now) {
  if (!me) return [false, false]; const o = s.owner, mine = o?.id === me;
  if (o && !mine && now - o.at < LEASE && !(rank > o.rank)) return [false, false];
  if (mine && o.rank === rank && now - o.at < LEASE / 4) return [true, false];
  s.owner = { id: me, rank, at: now }; return [true, true];
}

/**
 * Reads what the known sessions did since the last time and adds it to their tool. Returns the new events, or with
 * `after` every one in the log that is newer than that.
 */
export function countWork({ tools, home = join(homedir(), '.claude'), file = FILE(), now = Date.now(), me = '', rank = 0, after, reqs }) {
  const answer = (s, lead, events) => ({ xp: s.xp, held: s.held, week: s.week.from === weekOf(now) ? s.week.by : {}, worked: s.worked, game: s.game, lead, wise: { all: s.wise.all, today: s.wise.day === dayOf(now) ? s.wise.today : 0, most: DAY_MOST, last: s.wise.last }, events: (after === undefined ? events : s.log.filter((e) => e.n > after)) });
  const busy = () => { const s = readHunt(file); return answer(s, !!me && s.owner?.id === me, []); };
  try { return alone(file, 0, () => count({ tools, home, file, now, me, rank, answer, reqs })) ?? busy(); } catch { return busy(); } // Another window counts right now
}
const tenth = (n) => Math.round((Number(n) || 0) * 10) / 10;
/** Adds the XP of one piece of work to a ghost, and tells the log. That of a check or an edit waits; a commit or a result that works lets all of it count. */
function gain(s, key, what, about, now) {
  const { feats, charm } = plain(plain(s.game.gear)[key]), quick = (Array.isArray(feats) && feats.includes('study') ? 1.2 : 1) * (charm === 'crystal' ? 1 + (CRYSTAL[plain(s.game.charms).crystal] ?? 0) / 100 : 1); // The Quick Study feat, and the Clear Crystal
  const xp = tenth(XP[what] * quick), waits = what === 'edit' || what === 'test', frees = what === 'commit' || what === 'works', freed = frees ? tenth(s.held[key]) : 0;
  if (waits) s.held[key] = tenth(tenth(s.held[key]) + xp);
  else {
    s.xp[key] = tenth(tenth(s.xp[key]) + xp + freed); if (frees) delete s.held[key]; const from = weekOf(now); if (s.week.from !== from) s.week = { from, by: {} };
    const w = s.week.by[key] = { works: 0, commit: 0, proven: 0, talk: 0, ...plain(s.week.by[key]) }; w[what] = tenth(w[what] + xp); w.proven = tenth(w.proven + freed);
  }
  if (what === 'works') s.worked++; // Each one builds a house of the village again (src/ghosts/hunt/village.ts)
  const e = { n: Math.max(now, (s.log.at(-1)?.n ?? 0) + 1), tool: key, ...about, what, xp, ...(waits ? { waits } : freed ? { freed } : {}) }; s.log.push(e); return e; // The number is a time, so it grows even when the file was started anew
}
function count({ tools, home, file, now, me, rank, answer, reqs }) {
  const s = readHunt(file), tool = new Map(tools.flatMap((t) => t.sessions.map((x) => [x.id, { key: t.key, title: x.title }]))), events = [];
  let changed = !s.since; s.since ||= now;
  const [lead, asked] = leads(s, me, rank, now); changed ||= asked;
  const earn = (key, what, about) => { events.push(gain(s, key, what, about, now)); };
  const wisely = (key, what, text) => { const e = give(s, { key, what, text }, now); if (e) events.push(e); };
  /** A commit is work the person kept: Wisdom, and a house of the village for each day that has one. */
  const kept = (key, text, at) => { wisely(key, 'kept', text); const day = dayOf(at); if (!s.built.includes(day)) { s.built = [...s.built, day].slice(-60); s.worked++; } };
  let folders = []; try { folders = readdirSync(join(home, 'projects'), { withFileTypes: true }).filter((d) => d.isDirectory()); } catch { /* no transcripts yet */ }
  for (const d of folders) {
    let names = []; try { names = readdirSync(join(home, 'projects', d.name)); } catch { continue; }
    for (const name of names) {
      if (!name.endsWith('.jsonl')) continue;
      const id = name.slice(0, -6), who = tool.get(id); if (!who) continue;
      const path = join(home, 'projects', d.name, name);
      try {
        const st = statSync(path);
        let mark = s.marks[id]; if (!mark) { mark = s.marks[id] = { at: st.birthtimeMs >= s.since ? 0 : st.size }; changed = true; } // Older work does not count
        if (st.size <= mark.at) continue;
        const rows = newRows(path, mark, st.size); changed = true;
        const commits = [];
        for (const what of workIn(rows, mark, commits)) {
          if (what === 'fixed' || what === 'rule') { wisely(who.key, what, who.title); continue; }
          const c = what === 'commit' ? commits.shift() : null; if (c && !isNew(s, 'session', { ...c, at: c.at || now })) continue;
          earn(who.key, what, { id, title: who.title, ...(c ? { text: c.text } : {}) }); if (c) kept(who.key, c.text || who.title, c.at || now);
        }
      } catch { /* gone since it was listed */ }
    }
  }
  for (const id of Object.keys(s.marks)) if (!tool.has(id)) { delete s.marks[id]; changed = true; } // Older than the sessions the page shows
  // The person's own commits. Tools inside one repository share its list: it counts for the outermost.
  const seen = new Set();
  for (const t of [...tools].sort((a, b) => (a.folder ?? '').length - (b.folder ?? '').length)) {
    const path = t.folder && gitLog(t.folder); if (!path || seen.has(path)) continue; seen.add(path);
    try {
      const size = statSync(path).size, from = s.repos[path];
      if (from === undefined || size < from) { s.repos[path] = size; changed = true; continue; } // Older commits do not count
      if (size === from) continue;
      const fd = openSync(path, 'r'); let text = '';
      try { const b = Buffer.alloc(Math.min(size - from, 1e6)), got = readSync(fd, b, 0, b.length, from), end = b.lastIndexOf(10, got - 1); if (end < 0) continue; text = b.toString('utf8', 0, end); s.repos[path] = from + end + 1; } finally { closeSync(fd); }
      changed = true; for (const c of commitsIn(text)) if (isNew(s, 'git', c)) { earn(t.key, 'commit', { title: '', text: c.text }); kept(t.key, c.text, c.at); }
    } catch { /* no commit yet */ }
  }
  for (const path of Object.keys(s.repos)) if (!seen.has(path)) { delete s.repos[path]; changed = true; }
  const wiser = proven(s, tools, { dir: reqs, now }); if (wiser) { changed = true; events.push(...wiser); }
  s.log = s.log.filter((e, i, l) => (e.what !== 'edit' && e.what !== 'talk') || i >= l.length - 40).slice(-200); // Commits and checks wear a quest down, even those made while no page was open
  if (changed) try { save(s, file); } catch { return answer(readHunt(file), lead, []); } // Counted again next time, so nothing of it is told now: a commit would strike twice
  return answer(s, lead, events);
}

/** Counts something the person decided, and with `work` the XP for a result that works. Never stands in the way of the decision itself: when the file stays busy it is lost. */
export function earnWisdom(o, { file = FILE(), now = Date.now() } = {}) {
  try { return alone(file, 1000, () => { const s = readHunt(file), e = give(s, o, now), did = o.work ? gain(s, o.key, 'works', o.work, now) : null; if (e || did) { s.log = s.log.slice(-200); save(s, file); } return e; }); } catch { return null; }
}

/** Why a page may not save: any other reason passes by itself. */
export const LED = 'Another window leads the Hunt.';
/**
 * Puts a quest a person started on another page (the backlog) into the saved game. `ordered` counts them: a page that
 * holds a game from before reads it again, and cannot write over the quest. Returns why not, or ''.
 */
export function orderQuest(key, quest, { file = FILE() } = {}) {
  const q = plain(quest), name = String(q.name ?? '').replace(/\s+/g, ' ').trim().slice(0, 80), whole = (n, most) => Number.isInteger(n) && n >= 0 && n <= most;
  if (!name || !whole(q.size, 2) || !whole(q.max, 200) || !q.max || !whole(q.art, 999) || !whole(q.hue, 360)) return 'That hunt cannot be started.';
  const done = alone(file, 500, () => {
    const s = readHunt(file), quests = plain(s.game.quests), had = plain(quests[key]); if (had.name) return `It is hunting “${had.name}” already. Finish or drop that one first.`;
    quests[key] = { name, size: q.size, hp: q.max, max: q.max, commits: 0, checks: 0, since: Date.now(), art: q.art, hue: q.hue, ...(typeof q.item === 'string' ? { item: q.item.slice(0, 60) } : {}) };
    save({ ...s, game: { ...s.game, quests, ordered: (Number(s.game.ordered) || 0) + 1 } }, file); return '';
  });
  return done === null ? 'The game is being saved. Try again.' : done;
}

/**
 * Keeps the game as the page has it. The count of work is the server's and stays. Only the page that leads may; one
 * where the person just bought something takes the lead.
 */
export function saveGame(game, { file = FILE(), me = '', force = false, now = Date.now() } = {}) {
  const g = plain(game); if (!Object.keys(g).length || JSON.stringify(g).length > 2e5) return 'That game cannot be saved.';
  let done; try { done = alone(file, 500, () => {
    const s = readHunt(file), o = s.owner; if ((Number(s.game.sales) || 0) > (Number(g.sales) || 0)) return LED; // Gear was sold since this page read the game
    if ((Number(s.game.ordered) || 0) > (Number(g.ordered) || 0)) return LED; // A hunt was started from the backlog since then
    if (me && !force && o && o.id !== me && now - o.at < LEASE) return LED;
    save({ ...s, game: g, owner: me ? { id: me, rank: o?.id === me ? o.rank : force ? 2 : 0, at: now } : o }, file); return '';
  }); } catch { return 'The game could not be written.'; }
  return done === null ? 'The game is being saved in another window.' : done || null;
}

/** What each tier costs in the shop, and a step of forging (src/ghosts/hunt/rules.ts, the same). */
export const PRICES = { w: [20, 120, 700, 6000, 60000, 600000], h: [30, 180, 1100, 12000, 150000], a: [40, 240, 1500, 16000, 200000] }, forging = (step) => Math.round(500 * 1.8 ** step);
/** What a ghost has earned, and the gold its gear brings: half of what was paid. */
const worth = (s, key) => {
  const g = plain(plain(s.game.gear)[key]), own = { ...g, ...plain(g.own) }; let paid = 0; for (const [slot, l] of Object.entries(PRICES)) for (let i = 0; i < (Number(own[slot]) || 0) && i < l.length; i++) paid += l[i];
  for (let i = 0; i < Math.min(100, Number(g.f) || 0); i++) paid += forging(i); return { xp: Number(s.xp[key]) || 0, gold: Math.round(paid / 2) };
};
export const worthOf = (key, { file = FILE() } = {}) => worth(readHunt(file), key);
/**
 * Sells the gear of a ghost that retires, and keeps its place for the Trophy Hall. What it learned stays with it, and its
 * charm is free for another. The file as it was is kept beside it. Returns why not, or null.
 */
export function sellGear({ key, name, look }, { file = FILE(), now = Date.now() } = {}) {
  let done; try { done = alone(file, 1000, () => {
    if (existsSync(file)) copyFileSync(file, `${file}.before-retire`); const s = readHunt(file), g = s.game, { xp, gold } = worth(s, key), { feats, stance, cls, arm, epic, looks, shows } = plain(plain(g.gear)[key]);
    s.game = { ...g, money: (Number(g.money) || 0) + gold, sales: (Number(g.sales) || 0) + 1, gear: { ...plain(g.gear), [key]: { w: 0, h: 0, a: 0, own: { w: 0, h: 0, a: 0 }, feats, stance, cls, arm, epic, looks, shows } }, retired: { ...plain(g.retired), [key]: { name, look, xp, at: now, gear: plain(plain(g.gear)[key]) } } }; // With the gear it had: how strong it was still says which monster fits the others
    save(s, file); return '';
  }); } catch { return 'The game could not be written.'; }
  return done === null ? 'The game is being saved in another window. Try again.' : done || null;
}
