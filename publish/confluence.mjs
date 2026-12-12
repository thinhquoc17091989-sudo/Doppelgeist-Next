/**
 * Publishes an export to Confluence through the twg CLI (.kiro/specs/architecture-export, R9).
 *
 * Uses the person's own twg login: nothing of twg's configuration is read here, no token is passed or
 * printed. Every call names the settings' site (`--site`), so twg cannot send to another one, and a
 * reply that points at another site stops the publish. A parent page per project and a child page per
 * view are found by title and label in the settings' space, created the first time, and updated after:
 * each publish is a new version of each page.
 */
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { parentBody, viewBody, viewTitle } from './confluence-pages.mjs';

/** A publish that cannot go on, with what to do about it. */
export class PublishStop extends Error {}

/** Whatever looks like a token, out of anything shown to the person. */
export const redact = (s) => String(s ?? '')
  .replace(/\b(Bearer|Basic|token|authorization)(\s*[:=]?\s*)\S+/gi, '$1$2…')
  .replace(/\beyJ[\w-]+\.[\w-]+(?:\.[\w-]+)?/g, '…')
  .replace(/\bAT[A-Z]{2}T[\w-]{10,}/g, '…')
  .replace(/[A-Za-z0-9+/_=-]{32,}/g, '…');

/** The first line of twg's complaint, safe to show. */
const firstLine = (r) => redact(`${r.stderr ?? ''}\n${r.stdout ?? ''}`.split(/\r?\n/).map((l) => l.trim()).find((l) => l && !/^upgrade available/i.test(l)) ?? `exit ${r.status}`);

/** Every object in a JSON reply that has an id and a title: pages, in whatever envelope twg puts them. */
function pagesIn(value, out = []) {
  if (Array.isArray(value)) { for (const v of value) pagesIn(v, out); return out; }
  if (value && typeof value === 'object') {
    if ((typeof value.id === 'string' || typeof value.id === 'number') && typeof value.title === 'string') out.push({ id: String(value.id), title: value.title });
    for (const v of Object.values(value)) if (v && typeof v === 'object') pagesIn(v, out);
  }
  return out;
}
/** The first value of `key` anywhere in a JSON reply. */
function find(value, key) {
  if (!value || typeof value !== 'object') return undefined;
  if (!Array.isArray(value) && value[key] !== undefined && typeof value[key] !== 'object') return String(value[key]);
  for (const v of Object.values(value)) { const hit = find(v, key); if (hit !== undefined) return hit; }
  return undefined;
}
/** Hosts of the Confluence links in a reply. */
const hostsIn = (text) => [...String(text).matchAll(/https?:\/\/([a-z0-9.-]+)(?=\/wiki\b)/gi)].map((m) => m[1].toLowerCase());

/** The CQL for a page by space, exact title and label. */
const cqlFor = (space, title, label) => `type=page AND space="${space.replace(/"/g, '')}" AND title="${title.replace(/["\\]/g, ' ')}" AND label="${label}"`;

/**
 * `twg` as a function: arguments in, `{ status, json, text }` out. `bin` and `spawn` are for tests.
 */
export function twgRunner(site, { bin = 'twg', spawn = spawnSync } = {}) {
  return (args) => {
    const r = spawn(bin, [...args, '--site', site, '--output', 'json'], { encoding: 'utf8', windowsHide: true, maxBuffer: 64 * 1024 * 1024, timeout: 120_000 });
    if (r.error && r.error.code === 'ENOENT') throw new PublishStop('twg is not installed. Install the twg CLI and log in (twg login), then publish again.');
    if (r.error) throw new PublishStop(`twg could not be run: ${redact(r.error.message)}`);
    let json = null;
    try { json = JSON.parse(r.stdout); } catch { /* not JSON: an error, or a tool too old for --output json */ }
    const foreign = hostsIn(r.stdout).find((h) => h !== site);
    if (foreign) throw new PublishStop(`twg answered from ${foreign}, not ${site}, the site in .doppel/publish.json. Nothing more was sent.`);
    return { status: r.status ?? 1, json, text: r.stdout ?? '', error: r.status ? firstLine(r) : '' };
  };
}

/**
 * Publishes `exp` (dev/export.mjs readExport) with `settings.confluence`. `run` is twgRunner's
 * function; `log` says what happened, line by line.
 */
export async function publish({ exp, settings, run, log = () => {} }) {
  const s = settings.confluence;
  // Logged in, to this site, with this space: a read that writes nothing.
  const probe = run(['confluence', 'space', 'get', '--key', s.space]);
  if (probe.status !== 0) {
    if (/auth|log ?in|unauthori[sz]ed|forbidden|401|403|credential|token/i.test(probe.error)) throw new PublishStop(`twg is not logged in to ${s.site}: run twg login for that site, then publish again. (${probe.error})`);
    throw new PublishStop(`Cannot read space ${s.space} on ${s.site}: ${probe.error}`);
  }
  const dir = mkdtempSync(join(tmpdir(), 'doppel-publish-'));
  const commit = exp.model.views.map((v) => v.approved?.commit).filter(Boolean).sort().pop();
  const message = `Doppelgeist export${commit ? ` at ${commit.slice(0, 12)}` : ''}`;
  try {
    let n = 0;
    const upsert = (title, body, parentId) => {
      const file = join(dir, `page-${++n}.html`);
      writeFileSync(file, body, 'utf8');
      const found = run(['confluence', 'search', 'query', '--cql', cqlFor(s.space, title, s.label), '--limit', '5']);
      if (found.status !== 0) throw new PublishStop(`Searching for "${title}" failed: ${found.error}`);
      const page = pagesIn(found.json).find((p) => p.title === title);
      if (!page) {
        const made = run(['confluence', 'content', 'create', '--content-type', 'page', '--space-id', s.space, ...(parentId ? ['--parent-id', parentId] : []),
          '--title', title, '--body-file', file, '--format', 'html', '--ack-body-formats', '--yes']);
        const id = made.status === 0 ? find(made.json, 'id') : undefined;
        if (!id) throw new PublishStop(`Creating "${title}" failed: ${made.error || 'twg returned no page id'}`);
        const labelled = run(['confluence', 'content', 'labels', 'add', '--id', id, '--label', s.label]);
        if (labelled.status !== 0) throw new PublishStop(`Labelling "${title}" failed: ${labelled.error}`);
        log(`created  ${title}`);
        return id;
      }
      const draft = run(['confluence', 'content', 'get', page.id, '--draft', '--detail', 'full', '--format', 'html']);
      const token = draft.status === 0 ? find(draft.json, 'snapshotToken') : undefined;
      if (!token) throw new PublishStop(`Reading "${title}" before updating it failed: ${draft.error || 'twg returned no snapshot token'}`);
      const updated = run(['confluence', 'content', 'update', '--id', page.id, '--snapshot-token', token, '--body-file', file, '--format', 'html',
        '--ack-body-formats', '--version-message', message, '--yes']);
      if (updated.status !== 0) throw new PublishStop(`Updating "${title}" failed: ${updated.error}`);
      log(`updated  ${title}`);
      return page.id;
    };
    const parentId = upsert(s.title, parentBody(exp.model, s), s.parentId);
    for (const view of exp.model.views) upsert(viewTitle(s, view), viewBody(exp.model, view, exp.svgOf(view.id), exp.mermaidOf(view.id), s), parentId);
    return { pages: 1 + exp.model.views.length, parentId };
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}
