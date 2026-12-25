/**
 * The first session of somebody who has none yet. The page never names a folder itself: it says which of the known
 * places it means, and the server knows the path. A folder that is not known yet is chosen in the computer's own
 * window, which the server opens.
 */
import { execFile } from 'node:child_process';
import { existsSync, statSync } from 'node:fs';
import { homedir } from 'node:os';
import { basename, dirname, resolve } from 'node:path';
import { findClaude, say } from './chat.mjs';
import { folderKey, readSessions, toolsFrom } from './sessions.mjs';

/** A folder a session may start in: one that is there, and neither the whole disk nor the whole home folder. */
export function fits(folder, home = homedir()) {
  if (!folder) return false; const f = resolve(folder);
  try { return dirname(f) !== f && folderKey(f) !== folderKey(home) && existsSync(f) && statSync(f).isDirectory(); } catch { return false; }
}
const nameOf = (f) => basename(f.replace(/\\/g, '/')) || f;

/** The folder the person chose last, for as long as this server runs. */
let picked = '';
/** Where a first session can start: the folder just chosen, the last project that has gone quiet, the open folder. */
export function placesFor({ root = '', user, days = 90, ...where } = {}) {
  const old = toolsFrom(readSessions({ ...where, days })).filter((t) => fits(t.folder, user)).map((t) => ({ folder: t.folder, since: Math.max(...t.sessions.map((s) => s.last || s.since)) })).sort((a, b) => b.since - a.since)[0];
  const l = [...(fits(picked, user) ? [{ what: 'picked', folder: picked }] : []), ...(old ? [{ what: 'last', ...old }] : []), ...(fits(root, user) ? [{ what: 'here', folder: resolve(root) }] : [])];
  return l.filter((p, i) => l.findIndex((q) => folderKey(q.folder) === folderKey(p.folder)) === i).map((p) => ({ ...p, name: nameOf(p.folder) }));
}

const ASK = 'Choose the folder of your project';
/** The program that shows the computer's own folder window, and what it is told. */
export function chooser(platform = process.platform) {
  if (platform === 'win32') return ['powershell.exe', ['-NoProfile', '-STA', '-Command', `[Console]::OutputEncoding = [Text.Encoding]::UTF8; Add-Type -AssemblyName System.Windows.Forms; $front = New-Object System.Windows.Forms.Form -Property @{ TopMost = $true; ShowInTaskbar = $false }; $d = New-Object System.Windows.Forms.FolderBrowserDialog; $d.Description = '${ASK}'; if ($d.ShowDialog($front) -eq 'OK') { [Console]::Write($d.SelectedPath) }`]];
  if (platform === 'darwin') return ['osascript', ['-e', `POSIX path of (choose folder with prompt "${ASK}")`]];
  return ['zenity', ['--file-selection', '--directory', `--title=${ASK}`]];
}
let open = false;
/** Lets the person choose a folder. Returns { name }, { hint }, or { none } when they closed the window. */
export async function pickFolder({ user, run = (exe, args) => new Promise((ok, no) => execFile(exe, args, { encoding: 'utf8', windowsHide: true, timeout: 10 * 60_000 }, (e, out) => (e && (e.code === 'ENOENT' || e.killed) ? no(e) : ok(out)))) } = {}) {
  if (open) return { hint: 'The folder window is open already. It may be behind this one.' }; open = true;
  try {
    const f = String(await run(...chooser()) ?? '').trim(); if (!f) return { none: true };
    if (!fits(f, user)) return { hint: 'Choose the folder of one project, not the whole disk or home folder.' };
    picked = resolve(f); return { name: nameOf(picked) };
  } catch { return { hint: 'The folder window did not open. Open your folder in VS Code instead, and Doppelgeist from there.' }; } finally { open = false; }
}

/** What the page shows somebody without sessions. */
export const firstOf = ({ claude = [findClaude()], ...o } = {}) => ({ claude: !!claude[0], places: placesFor(o).map(({ what, name, since }) => ({ what, name, ...(since ? { since } : {}) })) });
/** Starts a session with its first message. Returns { id, key } or { hint }. */
export function startFirst(body, { claude, ...o } = {}) {
  const p = placesFor(o).find((x) => x.what === body.what); if (!p) return { hint: 'That folder is gone. Choose another one.' };
  const r = say({ folder: p.folder, text: body.text }, claude ? { claude } : {}); return r.hint ? r : { id: r.id, key: folderKey(p.folder) };
}
