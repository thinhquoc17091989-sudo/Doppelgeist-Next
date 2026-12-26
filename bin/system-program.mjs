/**
 * The programs Doppelgeist starts, by their full path. Asked for by name, Windows looks in the working folder
 * first, and that is often the person's project: a git.exe put there would run instead of Git.
 */
import { existsSync } from 'node:fs';
import { delimiter, isAbsolute, join } from 'node:path';

const win = process.platform === 'win32';
const WINDOWS = process.env.SystemRoot || 'C:\\Windows';

/** Windows' own programs, where Windows keeps them. */
export const CMD = join(WINDOWS, 'System32', 'cmd.exe');
export const POWERSHELL = join(WINDOWS, 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe');
export const TASKKILL = join(WINDOWS, 'System32', 'taskkill.exe');
export const EXPLORER = join(WINDOWS, 'explorer.exe');

/**
 * An installed program, looked for in the folders of PATH only. A folder written from the working one (".") is
 * passed over. Not installed: a full path with nothing at it, so starting it fails as "not found".
 */
export function onPath(name, { exts = win ? ['.com', '.exe'] : [''], path = process.env.PATH ?? '', exists = existsSync } = {}) {
  for (const entry of path.split(delimiter)) {
    const dir = entry.replace(/^"(.*)"$/, '$1');
    if (!isAbsolute(dir)) continue;
    for (const ext of exts) { const full = join(dir, name + ext); if (exists(full)) return full; }
  }
  return join(win ? join(WINDOWS, 'not-installed') : '/nonexistent', name + exts.at(-1));
}
