/**
 * Whether a window of Doppelgeist is open on this computer. It shows a new proposal itself, so while one
 * is open no server and no hook opens a second window. The server such a window is on renews the note every
 * few seconds (dev/api-plugin.mjs); a note that is no longer renewed counts for nothing.
 */
import { mkdirSync, statSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';

export const EVERY = 5000;
const note = () => process.env.DOPPEL_PAGE_MARK || join(homedir(), '.doppelgeist', 'page-open');
export function markPage() { try { mkdirSync(dirname(note()), { recursive: true }); writeFileSync(note(), `${Date.now()}\n`); } catch { /* another window may open, no more */ } }
export const pageOpen = () => { try { return Date.now() - statSync(note()).mtimeMs < 3 * EVERY; } catch { return false; } };
