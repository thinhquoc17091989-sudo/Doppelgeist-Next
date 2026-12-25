/**
 * What a project must do, one requirement at a time, in one readable file of the project: requirements.md. Sessions
 * read and write that file too. So the words a person agreed to are also kept on their own computer
 * (~/.doppelgeist/requirements): when the file says something else, the page shows it as a change to agree to.
 */
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';
import { keyOf } from './backlog.mjs';

export const DIR = () => join(homedir(), '.doppelgeist', 'requirements');
const MARK = '<!-- doppelgeist:requirements', PLACES = ['requirements.md', 'doppel/requirements.md'];
/** The rules stand in the file, so every AI that reads it knows them. */
const HEAD = `# Requirements

${MARK}
What this project must do. A person agrees to every requirement. When you are an AI working here:
- Never change the words of a requirement or its checks, and never remove one. To change the words, add two lines
  to it: "- Proposed: <all the new words>" and "- Because: <why, in one sentence>". The person decides.
- A new requirement gets the next free number and the line "- State: draft". Only the person takes that line away.
- Tick a check only when a test for it exists and passes, and name the test: "- [x] <check> (\`test/file.ts\`)".
- Keep "- Block:" (the part of the architecture) and "- Code:" (the files, each in backticks) up to date.
- Write questions for the person as "- Open: <question>". Use plain words: one sentence says what it must do.
The form of one:
  ## Paying
  What a ride costs, and when.
  ### R1 Late return
  A bike that comes back up to 10 minutes late costs nothing extra.
  - State: draft
  - [ ] 9 minutes late costs nothing
  - Block: Price rules
  - Code: \`prices/late.ts\`
-->
`;
const read = (f) => { try { return readFileSync(f, 'utf8'); } catch { return ''; } };
/** In one step, so nobody reads half a file. Windows refuses that for a moment while another program looks at it. */
function put(f, text) {
  mkdirSync(dirname(f), { recursive: true }); writeFileSync(`${f}.new`, text);
  for (let n = 0; ; n++) try { renameSync(`${f}.new`, f); return; } catch (e) { if (n > 9) { rmSync(`${f}.new`, { force: true }); throw e; } Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 20); }
}
/** One line of text that cannot be read as something else in the file. */
export const line = (v, n = 1000) => String(v ?? '').replace(/\s+/g, ' ').replace(/^[\s#>*-]+/, '').trim().slice(0, n).trim();

/** The project's file; where it goes when there is none yet. A requirements.md of the project's own is left alone. */
export function fileOf(folder) { const has = PLACES.find((p) => read(join(folder, p)).includes(MARK)); return { rel: has ?? PLACES.find((p) => !existsSync(join(folder, p))) ?? null, has: !!has }; }

const MANY = { open: 'Open', decided: 'Decided' }, ONE = { state: 'State', block: 'Block', from: 'From', proposed: 'Proposed', because: 'Because' }, KEY = /^- (State|Block|Code|From|Proposed|Because|Open|Decided):\s*(.*)$/i;
/** The features of a file with their requirements. `at` and `end` are the lines of each. */
export function parse(text) {
  const lines = text.replace(/\r\n/g, '\n').split('\n'), features = [], items = [], seen = new Set(); let f = null, r = null, comment = false, fence = false;
  const close = (n) => { if (r) { while (n > r.at + 1 && !lines[n - 1].trim()) n--; r.end = n; r.raw = lines.slice(r.at, n).join('\n'); } r = null; };
  lines.forEach((l, n) => {
    if (comment) { if (l.includes('-->')) comment = false; return; } if (l.startsWith('<!--') && !fence) { comment = !l.includes('-->'); return; } if (/^\s*```/.test(l)) fence = !fence; if (fence || /^\s*```/.test(l)) { if (r) r.rest.push(l); return; }
    const h = /^(#{1,3})\s+(.+?)\s*$/.exec(l), id = h?.[1].length === 3 && /^(R\d{1,5})\b[.:)]?\s*(.*)$/.exec(h[2]);
    if (h) { close(n); if (h[1].length === 2) features.push(f = { name: h[2], about: '', at: n }); else if (h[1].length === 1) f = null; if (id && !seen.has(id[1])) { seen.add(id[1]); items.push(r = { id: id[1], title: id[2] || id[1], feature: f?.name ?? '', words: '', checks: [], code: [], open: [], decided: [], state: '', block: '', from: '', proposed: '', because: '', rest: [], at: n }); } return; }
    if (!r) { if (f && l.trim() && !items.some((x) => x.at > f.at)) f.about = `${f.about} ${l.trim()}`.trim(); return; } if (!l.trim()) return;
    const c = /^\s*[-*] \[([ xX])\]\s*(.+?)\s*$/.exec(l), k = KEY.exec(l);
    if (c) { const t = /^(.*?)\s*\(\s*`([^`]+)`\s*\)$/.exec(c[2]); r.checks.push({ text: t ? t[1] : c[2], test: t ? t[2] : '', ok: c[1] !== ' ' }); } else if (k) {
      const name = k[1].toLowerCase(), v = k[2].trim(); if (name === 'code') r.code.push(...(v.includes('`') ? [...v.matchAll(/`([^`]+)`/g)].map((m) => m[1]) : v.split(',').map((x) => x.trim()).filter(Boolean))); else if (MANY[name]) { if (v) r[name].push(v); } else r[name] = v;
    } else if (!r.checks.length && !r.rest.length && !/^\s*[-*] /.test(l)) r.words = `${r.words} ${l.trim()}`.trim(); else r.rest.push(l);
  }); close(lines.length); return { features: features.map(({ at, ...x }) => x), items };
}
const write = (r) => [`### ${r.id} ${r.title}`, r.words, '', ...['state'].filter((k) => r[k]).map((k) => `- ${ONE[k]}: ${r[k]}`), ...r.checks.map((c) => `- [${c.ok ? 'x' : ' '}] ${c.text}${c.test ? ` (\`${c.test}\`)` : ''}`), ...Object.keys(ONE).filter((k) => k !== 'state' && r[k]).map((k) => `- ${ONE[k]}: ${r[k]}`), ...(r.code.length ? [`- Code: ${r.code.map((c) => `\`${c}\``).join(', ')}`] : []), ...Object.keys(MANY).flatMap((k) => r[k].map((v) => `- ${MANY[k]}: ${v}`)), ...r.rest].join('\n');

/* What is kept on the person's own computer: the words they agreed to, the drafts they have not, and the sessions */
const mineOf = (folder, dir) => join(dir, `${createHash('sha256').update(keyOf(folder)).digest('hex').slice(0, 24)}.json`), obj = (o) => (o && typeof o === 'object' && !Array.isArray(o) ? o : {});
export function readMine(folder, dir = DIR()) { let o = {}; try { o = obj(JSON.parse(read(mineOf(folder, dir)))); } catch { /* none yet */ } return { folder, agreed: obj(o.agreed), drafts: Array.isArray(o.drafts) ? o.drafts : [], sessions: obj(o.sessions), drafting: o.drafting?.id ? o.drafting : null }; }
export function saveMine(m, dir = DIR()) { put(mineOf(m.folder, dir), `${JSON.stringify(m, null, 1)}\n`); }

/**
 * Every requirement as the person should see it: `change` is what differs from the words they agreed to. With `keep`
 * what is new to them is remembered: requirements met for the first time count as agreed, unless they are drafts.
 */
export function readAll(folder, { dir = DIR(), keep = false } = {}) {
  const at = fileOf(folder), mine = readMine(folder, dir); if (!at.has) return { file: '', features: [], items: [], mine };
  const { features, items } = parse(read(join(folder, at.rel))), was = JSON.stringify(mine), drafts = new Set(mine.drafts);
  const out = items.map((r) => {
    const a = mine.agreed[r.id], draft = /^draft/i.test(r.state) ? !a : !a && drafts.has(r.id), change = draft ? null : r.proposed ? { was: a?.words ?? r.words, now: r.proposed, why: r.because } : a && a.words !== r.words ? { was: a.words, now: r.words, why: r.because } : null;
    if (draft) drafts.add(r.id); else if (!a || (!change && a.raw !== r.raw)) mine.agreed[r.id] = { words: a?.words ?? r.words, raw: r.raw, feature: r.feature, title: r.title }; const { raw, rest, at: _, end, state, proposed, because, ...x } = r; return { ...x, draft, change };
  });
  for (const [id, a] of Object.entries(mine.agreed)) if (!items.some((r) => r.id === id)) { const r = parse(String(a.raw)).items[0]; if (r) { const { raw, rest, at: _, end, state, proposed, because, ...x } = r; out.push({ ...x, feature: a.feature, draft: false, change: { was: a.words, now: '', why: '', gone: true } }); } }
  mine.drafts = [...drafts].filter((id) => items.some((r) => r.id === id) && !mine.agreed[id]); if (keep && JSON.stringify(mine) !== was) saveMine(mine, dir);
  return { file: at.rel, features, items: out, mine };
}
/** Remembers one as it stands in the file now: these are the words the person agreed to. */
export function agreeTo(folder, id, dir = DIR()) { const r = parse(read(join(folder, fileOf(folder).rel ?? ''))).items.find((x) => x.id === id), m = readMine(folder, dir); if (!r) return; m.agreed[id] = { words: r.words, raw: r.raw, feature: r.feature, title: r.title }; m.drafts = m.drafts.filter((d) => d !== id); saveMine(m, dir); }
/** Forgets one that is gone for good. */
export function forget(folder, id, dir = DIR()) { const m = readMine(folder, dir); delete m.agreed[id]; delete m.sessions[id]; m.drafts = m.drafts.filter((d) => d !== id); saveMine(m, dir); }
/** How many a project has, and how many wait for the person. Changes nothing. */
export function countReqs(folder, dir = DIR()) { try { const { items } = readAll(folder, { dir }); return { n: items.length, need: items.filter((r) => r.draft || r.change).length }; } catch { return { n: 0, need: 0 }; } }

/** Changes one requirement in the file, and leaves every other line as it is. `null` from `how` removes it. */
export function edit(folder, id, how) {
  const { rel, has } = fileOf(folder), f = join(folder, rel ?? ''), text = has ? read(f) : '', r = parse(text).items.find((x) => x.id === id); if (!r) return null; const next = how(r), lines = text.replace(/\r\n/g, '\n').split('\n'); let end = r.end; if (!next) while (end < lines.length && !lines[end].trim()) end++;
  lines.splice(r.at, end - r.at, ...(next ? write(next).split('\n') : [])); put(f, lines.join(text.includes('\r\n') ? '\r\n' : '\n')); return next ?? r;
}
/** The file with its rules, for the first requirement. Returns why not, or null. */
export function prepareFile(folder) { if (!existsSync(folder)) return `${folder} is gone.`; const { rel, has } = fileOf(folder); if (has) return null; if (!rel) return 'This project has files named requirements.md of its own already.'; put(join(folder, rel), HEAD); return null; }
/** Adds one at the end of its feature. `raw` puts back one that was removed. */
export function addReq(folder, o, { dir = DIR(), raw = '' } = {}) {
  const { rel } = fileOf(folder), f = join(folder, rel), text = read(f), nl = text.includes('\r\n') ? '\r\n' : '\n', lines = text.replace(/\r\n/g, '\n').trimEnd().split('\n'), now = parse(lines.join('\n')), feature = line(o.feature, 80) || (now.features.length ? 'Other' : '');
  const id = o.id ?? `R${Math.max(0, ...now.items.map((r) => Number(r.id.slice(1))), ...Object.keys(readMine(folder, dir).agreed).map((x) => Number(x.slice(1)) || 0)) + 1}`;
  const body = raw || write({ id, title: line(o.title, 100), words: line(o.words), state: 'draft', checks: [], code: [], open: [], decided: [], rest: [], ...o, ...(o.title ? { title: line(o.title, 100) } : {}) });
  const heads = lines.flatMap((l, n) => (/^#{1,2}\s/.test(l) ? [[n, l]] : [])), start = feature ? now.features.findIndex((x) => x.name === feature) : -1, at = start < 0 ? -1 : heads.findIndex(([, l]) => l.replace(/^##\s+/, '').trim() === feature);
  if (at < 0) lines.push('', ...(feature ? [`## ${feature}`, ''] : []), ...body.split('\n')); else { let end = heads[at + 1]?.[0] ?? lines.length; while (!lines[end - 1].trim()) end--; lines.splice(end, 0, '', ...body.split('\n')); }
  put(f, `${lines.join(nl).replace(/\r?\n/g, nl)}${nl}`); return id;
}
