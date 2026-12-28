/**
 * Sending from here to a session that is open in VS Code, once you said yes: ends it there, so it can be continued here with the same history: by closing its Claude
 * tab, or, where it has none (the side bar), by stopping its process. Claude Code saves as it goes, and starts a
 * stopped process again only when it was busy, or when somebody writes to it there.
 * Only the window that holds a session can close its tab, and Claude Code runs a session as a child of that window's
 * extension host. So the request is a file in ~/.doppelgeist that the extension in every window looks at
 * (extension/takeover.js). Not a link: any web page can open one of those.
 */
import { execFile } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { POWERSHELL } from '../bin/system-program.mjs';
import { namesOf } from './names.mjs';
import { alive, runningSessions } from './sessions.mjs';

export const DIR = () => join(homedir(), '.doppelgeist', 'close-tab');

/** The process that started this one (or 0), and the name of this one. */
export function processOf(pid, { platform = process.platform, run = execFile } = {}) {
  const none = { parent: 0, name: '' };
  if (!Number.isInteger(pid) || pid <= 0) return Promise.resolve(none);
  const [exe, args] = platform === 'win32' ? [POWERSHELL, ['-NoProfile', '-NonInteractive', '-Command', `$p = Get-CimInstance Win32_Process -Filter 'ProcessId=${pid}'; "$($p.ParentProcessId) $($p.Name)"`]] : ['/bin/ps', ['-o', 'ppid=,comm=', '-p', String(pid)]];
  return new Promise((done) => run(exe, args, { windowsHide: true, timeout: 8000 }, (err, out) => { const m = /^(\d+)\s+(.+)$/.exec(String(out ?? '').trim()); done(err || !m ? none : { parent: Number(m[1]), name: m[2].split('/').pop() }); }));
}

/** Returns why not, or null once the session has ended in VS Code. */
export async function takeOver(id, { tools, home, names, dir = DIR(), look = processOf, running = () => runningSessions({ home }), isAlive = alive, kill = (pid) => process.kill(pid), wait = 10000, step = 250 } = {}) {
  const s = tools.flatMap((t) => t.sessions).find((x) => x.id === id); if (!s || !/^[\w-]{8,64}$/.test(id)) return 'That session is gone.';
  const all = running().filter((r) => r.id === id && r.app !== 'sdk-cli'), there = all.filter((r) => r.app === 'claude-vscode');
  if (!there.length) return all.length ? 'It runs outside VS Code, so it can only be closed there.' : null;
  if (there.some((r) => r.status === 'waiting')) return 'It is waiting for your answer in VS Code. Answer it there first.';
  if (there.some((r) => r.status === 'busy')) return 'It is still working. Try again when it has finished.';
  const seen = await Promise.all(there.map((r) => look(r.pid))), hosts = seen.map((p) => p.parent).filter(Boolean); if (!hosts.length) return 'Its VS Code window could not be found. Close its tab there.';
  const name = randomUUID(), file = join(dir, `${name}.json`);
  mkdirSync(dir, { recursive: true }); writeFileSync(`${file}.new`, JSON.stringify({ id, hosts, titles: [s.title, ...namesOf(id, names)], at: Date.now() })); renameSync(`${file}.new`, file);
  const replies = () => readdirSync(dir).filter((f) => f.startsWith(`${name}.`) && f.endsWith('.reply'));
  /** No tab to close: stops the process itself, if it still is this idle session and it is Claude. */
  const end = async (why) => {
    const now = running().filter((r) => r.id === id && r.app === 'claude-vscode');
    if (now.some((r) => r.status === 'busy' || r.status === 'waiting')) return 'It has started working again. Try when it has finished.';
    const ours = now.filter((r) => there.some((t, i) => t.pid === r.pid && /^(claude|node)(\.exe)?$/i.test(seen[i].name))); if (!ours.length) return why;
    for (const r of ours) try { kill(r.pid); } catch { /* it ended by itself, or may not be stopped */ }
    for (let left = 3000; left > 0 && ours.some((r) => isAlive(r.pid)); left -= step) await new Promise((r) => setTimeout(r, step));
    return ours.some((r) => isAlive(r.pid)) ? why : null;
  };
  try {
    let said = [];
    for (let left = wait; left > 0; left -= step) {
      await new Promise((r) => setTimeout(r, step));
      if (!there.some((r) => isAlive(r.pid))) return null;
      said = replies().map((f) => readFileSync(join(dir, f), 'utf8')).filter(Boolean);
      if (said.length >= hosts.length && !said.includes('closed')) return await end(`${said[0].slice(0, 200)} Close it there.`);
    }
    return said.includes('closed') ? 'Its tab is closed, but the session is still running in VS Code.' : 'VS Code did not answer. Run “Developer: Reload Window” where the session is open, or close its tab there.';
  } finally { if (existsSync(dir)) for (const f of [`${name}.json`, ...replies()]) rmSync(join(dir, f), { force: true }); }
}
