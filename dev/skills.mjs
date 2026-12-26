/**
 * What Claude Code tells about itself when it is started and asked: the skills and commands a chat can use in a folder, for
 * the menu behind “/”, and how much of your limits is used; nothing is sent to a model, no session comes of it, and the project's hooks and servers stay off.
 */
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { homedir } from 'node:os';
import { createInterface } from 'node:readline';
import { env, findClaude } from './chat.mjs';

/** Claude Code's own commands that make sense here. The others change its terminal, or have a button on this page. */
const OWN = new Set(['compact', 'context', 'usage', 'init', 'goal', 'code-review', 'security-review', 'simplify', 'debug', 'verify', 'run', 'batch', 'dataviz', 'claude-api', 'update-config', 'fewer-permission-prompts', 'recap', 'insights', 'reload-skills']);
const FROM = { project: 'This project', user: 'Yours', synced: 'claude.ai', plugin: 'Plugin' }, ORDER = ['This project', 'Yours', 'Plugin', 'claude.ai', 'Claude Code'];
export function listOf(commands) {
  return (Array.isArray(commands) ? commands : []).filter((c) => /^[\w:.-]{1,80}$/.test(c?.name) && (!c.builtin || OWN.has(c.name))).map((c) => {
    let about = String(c.description ?? ''); if (c.descriptionEnding && about.endsWith(c.descriptionEnding)) about = about.slice(0, -c.descriptionEnding.length);
    return { name: c.name, about: about.replace(/\s+/g, ' ').trim().slice(0, 300), hint: String(c.argumentHint ?? '').slice(0, 80), from: c.builtin ? 'Claude Code' : FROM[c.source] ?? 'Plugin' };
  }).sort((a, b) => ORDER.indexOf(a.from) - ORDER.indexOf(b.from) || a.name.localeCompare(b.name));
}

const seen = new Map();
/** Returns { commands } or { hint }. Asked once in a while per folder, so a new skill shows up soon. */
export function commandsOf(folder, { claude = [findClaude()], fresh = 60000, wait = 15000 } = {}) {
  const was = seen.get(folder); if (was && Date.now() - was.at < fresh) return was.got;
  const got = ask(folder, claude, wait, { subtype: 'initialize' }, (r) => ({ commands: listOf(r?.commands) }), { hint: 'Claude Code did not list its skills. You can still type one.' }); seen.set(folder, { at: Date.now(), got }); void got.then((r) => { if (r.hint) seen.delete(folder); }); return got;
}

const HOUR = 3600000, LONG = { session: ['5 hours', 5 * HOUR], weekly_all: ['Week', 168 * HOUR], weekly_scoped: ['Week', 168 * HOUR] };
/** The limits of a plan: { name, used (percent), ends, long (both in ms) }. One this page does not know is left out. */
export const limitsOf = (r) => (Array.isArray(r?.rate_limits?.limits) ? r.rate_limits.limits : []).flatMap((l) => {
  const [name, long] = (Object.hasOwn(LONG, l?.kind) && LONG[l.kind]) || [], ends = Date.parse(l?.resets_at), of = l?.scope?.model?.display_name; if (!name || typeof l.percent !== 'number' || (l.kind === 'weekly_scoped' && typeof of !== 'string')) return [];
  return [{ name: l.kind === 'weekly_scoped' ? `${name}, ${of.slice(0, 40)}` : name, used: Math.max(0, Math.min(100, Math.round(l.percent))), ends: ends || null, long }];
});
let last = null;
/** Returns { limits, at } or { hint }. They count for all your sessions together, so one answer serves every chat for almost a minute. */
export function usageOf({ claude = [findClaude()], fresh = 50000, wait = 30000 } = {}) {
  if (last && Date.now() - last.at < fresh) return last.got;
  const mine = { at: Date.now(), got: ask(homedir(), claude, wait, { subtype: 'get_usage' }, (r) => { const limits = limitsOf(r); return limits.length ? { limits, at: Date.now() } : { hint: 'Claude Code gives no limits for your plan.' }; }, { hint: 'Claude Code did not tell your limits. Type /usage in the chat to see them.' }) };
  last = mine; void mine.got.then((r) => { if (r.hint && last === mine) last = null; }); return mine.got;
}

/** One question to a Claude Code started for it. `no` is the answer when none comes. */
function ask(folder, [exe, ...first], wait, request, read, no) {
  if (!exe) return Promise.resolve({ hint: 'Claude Code was not found. Install its VS Code extension first.' }); if (!existsSync(folder)) return Promise.resolve({ hint: `${folder} is gone.` });
  return new Promise((done) => {
    const p = spawn(exe, [...first, '-p', '--input-format', 'stream-json', '--output-format', 'stream-json', '--verbose', '--strict-mcp-config', '--settings', '{"disableAllHooks":true}'], { cwd: folder, env: env(), windowsHide: true, stdio: ['pipe', 'pipe', 'ignore'] });
    const end = (r) => { clearTimeout(t); done(r); p.kill(); }, t = setTimeout(() => end(no), wait);
    p.once('error', () => end(no)); p.once('exit', () => end(no)); p.stdin.on('error', () => {});
    createInterface({ input: p.stdout }).on('line', (l) => { let m; try { m = JSON.parse(l); } catch { return; } if (m.type === 'control_response') end(m.response?.subtype === 'success' ? read(m.response.response) : no); });
    p.stdin.write(`${JSON.stringify({ type: 'control_request', request_id: 'one', request })}\n`);
  });
}
