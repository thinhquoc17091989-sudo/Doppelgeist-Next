/**
 * The record of each publish, `.doppel/publish-log.json` (.kiro/specs/architecture-export, R18.2):
 * when, from what (the review, an approval, the CLI), to which site and space, and each page written
 * with its id and version. Nothing of twg's replies is kept but those. Per machine: ignored by git
 * (D9), since it changes on every publish; the pages' own versions are what the team shares.
 */
import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

export const LOG_REL = '.doppel/publish-log.json';
const KEEP = 50;

/** The entries, oldest first; none when there is no log or it cannot be read. */
export function readPublishLog(root) {
  try {
    const j = JSON.parse(readFileSync(join(root, LOG_REL), 'utf8'));
    return Array.isArray(j?.entries) ? j.entries.filter((e) => e && typeof e === 'object') : [];
  } catch { return []; }
}

/** Adds an entry, keeping the newest fifty. Only the fields below are written, whatever `entry` holds. */
export function appendPublishLog(root, entry) {
  const clean = {
    at: String(entry.at), trigger: String(entry.trigger ?? 'cli'), ok: entry.ok === true,
    site: String(entry.site ?? ''), space: String(entry.space ?? ''),
    ...(entry.reason ? { reason: String(entry.reason) } : {}),
    pages: (Array.isArray(entry.pages) ? entry.pages : []).map((p) => ({
      title: String(p.title), view: p.view ?? null, id: String(p.id),
      version: typeof p.version === 'number' ? p.version : null, hash: String(p.hash ?? ''),
    })),
  };
  const entries = [...readPublishLog(root), clean].slice(-KEEP);
  const file = join(root, LOG_REL);
  mkdirSync(dirname(file), { recursive: true });
  const tmp = `${file}.${process.pid}.tmp`;
  writeFileSync(tmp, `${JSON.stringify({ entries }, null, 1)}\n`, 'utf8');
  renameSync(tmp, file);
  return clean;
}

/** The newest successful publish, or null. */
export const lastPublished = (entries) => [...entries].reverse().find((e) => e.ok) ?? null;

/**
 * Each page's hash as last published, by title: a page published in an earlier run keeps its hash
 * even when the newest run stopped before reaching it.
 */
export function publishedHashes(entries) {
  const out = new Map();
  for (const e of entries) for (const p of e.pages ?? []) if (p.hash) out.set(p.title, p.hash);
  return out;
}
