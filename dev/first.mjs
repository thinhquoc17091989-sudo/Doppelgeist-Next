/**
 * The first session of somebody who has none yet. The page never names a folder itself: it says which of the known
 * places it means, and the server knows the path. A folder that is not known yet is chosen in the computer's own
 * window, which the server opens.
 */
import { POWERSHELL } from '../bin/system-program.mjs';
import { execFile } from 'node:child_process';
import { existsSync, mkdirSync, statSync } from 'node:fs';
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
/**
 * The folder window of Windows' own Explorer. PowerShell only knows an older one, so it is asked for directly. Windows opens a
 * window of a program in the background behind all others: a second thread waits for it, keeps it above the others, and taps
 * Alt, after which Windows lets it have the keyboard.
 */
const EXPLORER = `using System; using System.Threading; using System.Runtime.InteropServices;
public static class DoppelPick {
  [ComImport, Guid("DC1C5A9C-E88A-4DDE-A5A1-60F82A20AEF7")] class Dialog { }
  [ComImport, Guid("43826D1E-E718-42EE-BC55-A1E261C37BFE"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)] interface Item { void Bind(); void Parent(); void Name(uint kind, [MarshalAs(UnmanagedType.LPWStr)] out string name); }
  [ComImport, Guid("42F85136-DB7E-439C-85F1-E4075D135FC8"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)] interface Picker {
    [PreserveSig] int Show(IntPtr owner); void Types(); void TypeIndex(); void GetTypeIndex(); void Advise(); void Unadvise(); void SetOptions(uint o); void GetOptions(out uint o);
    void DefaultFolder(Item i); void SetFolder(Item i); void GetFolder(); void Selected(); void SetName(); void GetName(); void SetTitle([MarshalAs(UnmanagedType.LPWStr)] string t); void SetOk([MarshalAs(UnmanagedType.LPWStr)] string t); void NameLabel(); void GetResult(out Item i); }
  [DllImport("shell32.dll", CharSet = CharSet.Unicode, PreserveSig = false)] static extern void SHCreateItemFromParsingName(string path, IntPtr c, [MarshalAs(UnmanagedType.LPStruct)] Guid id, out Item i);
  [DllImport("user32.dll")] static extern IntPtr GetWindow(IntPtr h, uint how); [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr h); [DllImport("user32.dll")] static extern bool SetForegroundWindow(IntPtr h);
  [DllImport("user32.dll")] static extern bool SetWindowPos(IntPtr h, IntPtr after, int x, int y, int w, int t, uint how); [DllImport("user32.dll")] static extern void keybd_event(byte key, byte scan, uint how, UIntPtr extra);
  public static string Ask(IntPtr owner, string title, string ok, string start) {
    Picker p = (Picker)new Dialog(); uint o; p.GetOptions(out o); p.SetOptions(o | 0x868); p.SetTitle(title); p.SetOk(ok);
    if (!String.IsNullOrEmpty(start)) try { Item at; SHCreateItemFromParsingName(start, IntPtr.Zero, typeof(Item).GUID, out at); p.SetFolder(at); } catch { }
    Thread t = new Thread(() => { for (int n = 0; n < 200; n++) { Thread.Sleep(50); IntPtr h = GetWindow(owner, 6); if (h == IntPtr.Zero || h == owner || !IsWindowVisible(h)) continue; SetWindowPos(h, (IntPtr)(-1), 0, 0, 0, 0, 0x43); keybd_event(0x12, 0, 0, UIntPtr.Zero); keybd_event(0x12, 0, 2, UIntPtr.Zero); SetForegroundWindow(h); return; } }); t.IsBackground = true; t.Start();
    if (p.Show(owner) != 0) return ""; Item i; p.GetResult(out i); string f; i.Name(0x80058000, out f); return f;
  }
}`;
/** The program that shows the computer's own folder window, and what it is told. Where Windows starts comes in the environment: no quote in a path is read as code. */
export function chooser(platform = process.platform, title = ASK) {
  if (platform === 'win32') return [POWERSHELL, ['-NoProfile', '-STA', '-Command', `[Console]::OutputEncoding = [Text.Encoding]::UTF8; Add-Type -AssemblyName System.Windows.Forms; Add-Type -TypeDefinition '${EXPLORER}'; $front = New-Object System.Windows.Forms.Form -Property @{ ShowInTaskbar = $false }; [Console]::Write([DoppelPick]::Ask($front.Handle, '${title}', 'Choose this folder', $env:DOPPEL_START))`]];
  if (platform === 'darwin') return ['osascript', ['-e', `POSIX path of (choose folder with prompt "${title}")`]];
  return ['zenity', ['--file-selection', '--directory', `--title=${title}`]];
}
let open = false;
/** Lets the person choose a folder, from `start` on. `any` takes one that is no project itself. Returns { folder, name }, { hint }, or { none } when they closed the window. */
export async function askFolder({ user, start = '', title, any = false, run = (exe, args, env) => new Promise((ok, no) => execFile(exe, args, { encoding: 'utf8', windowsHide: true, timeout: 10 * 60_000, env }, (e, out) => (e && (e.code === 'ENOENT' || e.killed) ? no(e) : ok(out)))) } = {}) {
  if (open) return { hint: 'The folder window is open already. It may be behind this one.' }; open = true;
  try {
    const f = String(await run(...chooser(process.platform, title), { ...process.env, DOPPEL_START: start }) ?? '').trim(); if (!f) return { none: true };
    if (!any && !fits(f, user)) return { hint: 'Choose the folder of one project, not the whole disk or home folder.' };
    return { folder: resolve(f), name: nameOf(resolve(f)) };
  } catch { return { hint: 'The folder window did not open. Open your folder in VS Code instead, and Doppelgeist from there.' }; } finally { open = false; }
}

const isFolder = (f) => { try { return statSync(f).isDirectory(); } catch { return false; } };
/** Where the person wants new projects, for as long as this server runs. */
let parent = '';
export const newIn = (folder) => { parent = folder; };
/** Where a new project goes: the place just chosen, else where most of the others are, else beside the open one. */
export function placeForNew({ tools = [], root = '', user = homedir() } = {}) {
  if (parent && isFolder(parent)) return parent; const n = new Map();
  for (const t of tools) if (isFolder(t.folder)) { const up = dirname(resolve(t.folder)), k = folderKey(up), x = n.get(k) ?? { up, n: 0 }; x.n++; n.set(k, x); }
  return [...n.values()].sort((a, b) => b.n - a.n)[0]?.up ?? (fits(root, user) ? dirname(resolve(root)) : user);
}
/** Makes the folder of a new project. Returns { folder } or { hint }. */
export function makeFolder(name, where) {
  const n = String(name ?? '').trim(); if (!n) return { hint: 'Give your project a name first.' };
  if (n.length > 80 || /[<>:"/\\|?*\u0000-\u001f]|^\.+$|\.$/.test(n) || /^(con|prn|aux|nul|com\d|lpt\d)(\.|$)/i.test(n)) return { hint: 'A folder cannot have that name. Letters, numbers, spaces and - _ are fine.' };
  const folder = resolve(where, n); try { mkdirSync(folder); return { folder }; } catch (e) { return { hint: e.code === 'EEXIST' ? `“${n}” is there already. Use “Choose a folder…” to add it.` : `The folder could not be made: ${e.message}` }; }
}

/** The same for a first session. The page gets the name alone. */
export async function pickFolder(o) { const { folder, ...r } = await askFolder(o); if (folder) picked = folder; return r; }

/** What the page shows somebody without sessions. */
export const firstOf = ({ claude = [findClaude()], ...o } = {}) => ({ claude: !!claude[0], places: placesFor(o).map(({ what, name, since }) => ({ what, name, ...(since ? { since } : {}) })) });
/** Starts a session with its first message. Returns { id, key } or { hint }. */
export function startFirst(body, { claude, ...o } = {}) {
  const p = placesFor(o).find((x) => x.what === body.what); if (!p) return { hint: 'That folder is gone. Choose another one.' };
  const r = say({ folder: p.folder, text: body.text }, claude ? { claude } : {}); return r.hint ? r : { id: r.id, key: folderKey(p.folder) };
}
