/**
 * Publishes an export to Confluence through the twg CLI (.kiro/specs/architecture-export, R9).
 *
 * Uses the person's own twg login: nothing of twg's configuration is read here, no token is passed or
 * printed. Every call names the settings' site (`--site`), so twg cannot send to another one, and a
 * reply that points at another site stops the publish. A parent page per project and a child page per
 * view are found by title and label in the settings' space, created the first time, and updated after:
 * each publish is a new version of each page.
 */
import { onPath } from '../bin/system-program.mjs';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pageUrl, publishPages } from './confluence-pages.mjs';

/** Where to install twg, for the person to follow. */
export const TWG_INSTALL = 'https://developer.atlassian.com/cloud/twg-cli/getting-started/installation/';

/**
 * A publish that cannot go on, with what to do about it. `code` says which kind, for the review:
 * `missing` (no twg), `foreign` (a reply from another site), `login`, `space`, or `failed`.
 * `pages` are those written before it stopped.
 */
export class PublishStop extends Error {
  constructor(message, code = 'failed') { super(message); this.code = code; this.pages = []; }
}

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
export function twgRunner(site, { bin = onPath('twg'), spawn = spawnSync } = {}) {
  return (args) => {
    const r = spawn(bin, [...args, '--site', site, '--output', 'json'], { encoding: 'utf8', windowsHide: true, maxBuffer: 64 * 1024 * 1024, timeout: 120_000 });
    if (r.error && r.error.code === 'ENOENT') throw new PublishStop(`twg is not installed. Install the twg CLI (${TWG_INSTALL}) and run twg login in a terminal, then try again.`, 'missing');
    if (r.error) throw new PublishStop(`twg could not be run: ${redact(r.error.message)}`);
    let json = null;
    try { json = JSON.parse(r.stdout); } catch { /* not JSON: an error, or a tool too old for --output json */ }
    const foreign = hostsIn(r.stdout).find((h) => h !== site);
    if (foreign) throw new PublishStop(`twg answered from ${foreign}, not ${site}, the site in .doppel/publish.json. Nothing more was sent.`, 'foreign');
    return { status: r.status ?? 1, json, text: r.stdout ?? '', error: r.status ? firstLine(r) : '' };
  };
}

/** The page's version number in a twg reply: `version: 7` or `version: { number: 7 }`, anywhere in it. */
function versionIn(value) {
  if (!value || typeof value !== 'object') return undefined;
  if (!Array.isArray(value)) {
    const v = value.version;
    if (typeof v === 'number') return v;
    if (v && typeof v === 'object' && typeof v.number === 'number') return v.number;
  }
  for (const x of Object.values(value)) { const hit = versionIn(x); if (hit !== undefined) return hit; }
  return undefined;
}

/** The SHA-256 of a page body: whether a page changed since the last publish. */
export const bodyHash = (body) => createHash('sha256').update(body, 'utf8').digest('hex');

/**
 * Whether publishing can reach the settings' space: one read (`confluence space get`) that writes
 * nothing, run with the person's own twg login. Never runs twg login or twg consent, and passes no
 * --yes. `{ state, message, link? }`, the state one of `missing`, `login`, `foreign`, `space`, `ready`.
 * `again` ends the advice: "check again" in the review's check, "publish again" in a publish.
 */
export function checkConnection(settings, run, { again = 'check again' } = {}) {
  const s = settings.confluence;
  let probe;
  try {
    probe = run(['confluence', 'space', 'get', '--key', s.space]);
  } catch (err) {
    if (err instanceof PublishStop && err.code === 'missing') return { state: 'missing', message: `twg is not installed. Install the twg CLI, run twg login in a terminal, then ${again}.`, link: TWG_INSTALL };
    if (err instanceof PublishStop && err.code === 'foreign') return { state: 'foreign', message: `${err.message.replace(/ Nothing more was sent\.$/, '')} Nothing was sent.` };
    throw err;
  }
  if (probe.status !== 0) {
    if (/auth|log ?in|unauthori[sz]ed|forbidden|401|403|credential|token/i.test(probe.error)) return { state: 'login', message: `twg is not logged in to ${s.site}: run twg login in a terminal, then ${again}. (${probe.error})` };
    return { state: 'space', message: `Space ${s.space} cannot be read on ${s.site}: ${probe.error}` };
  }
  return { state: 'ready', message: `Ready: ${s.site}, space ${s.space}.` };
}

/**
 * Publishes `exp` (dev/export.mjs readExport) with `settings.confluence`. `run` is twgRunner's
 * function; `log` says what happened, line by line; `onPage` hears of each page as it is written
 * (`{ title, view, state: 'writing' }`, then `{ …, state: 'created' | 'updated', id, version, url, hash }`).
 * A view in `skip` keeps its page as it is. Returns `{ pages, parentId, written }`; a stop carries
 * the pages written before it, on `err.pages`.
 *
 * --yes and --ack-body-formats are passed on the page writes only, which the person started (Publish
 * now, Try again, the CLI) or allowed in advance (publish after every approval): the review cannot
 * answer twg's confirmation question (design D6).
 */
export async function publish({ exp, settings, run, log = () => {}, onPage = () => {}, skip = [] }) {
  const s = settings.confluence;
  // Logged in, to this site, with this space: a read that writes nothing.
  const probe = checkConnection(settings, run, { again: 'publish again' });
  if (probe.state !== 'ready') throw new PublishStop(probe.message, probe.state);
  const dir = mkdtempSync(join(tmpdir(), 'doppel-publish-'));
  const commit = exp.model.views.map((v) => v.approved?.commit).filter(Boolean).sort().pop();
  const message = `Doppelgeist export${commit ? ` at ${commit.slice(0, 12)}` : ''}`;
  const written = [];
  try {
    let n = 0;
    /** The version a write made: from its reply, else from one read of the page that writes nothing. */
    const versionOf = (reply, id) => versionIn(reply.json) ?? versionIn(run(['confluence', 'content', 'get', id, '--detail', 'outline', '--include-metadata']).json) ?? null;
    const upsert = ({ title, view, body }, parentId, projectLabel = null) => {
      onPage({ title, view, state: 'writing' });
      const file = join(dir, `page-${++n}.html`);
      writeFileSync(file, body, 'utf8');
      const found = run(['confluence', 'search', 'query', '--cql', cqlFor(s.space, title, s.label), '--limit', '5']);
      if (found.status !== 0) throw new PublishStop(`Searching for "${title}" failed: ${found.error}`);
      const page = pagesIn(found.json).find((p) => p.title === title);
      let id, state, reply;
      if (!page) {
        reply = run(['confluence', 'content', 'create', '--content-type', 'page', '--space-id', s.space, ...(parentId ? ['--parent-id', parentId] : []),
          '--title', title, '--body-file', file, '--format', 'html', '--ack-body-formats', '--yes']);
        id = reply.status === 0 ? find(reply.json, 'id') : undefined;
        if (!id) throw new PublishStop(`Creating "${title}" failed: ${reply.error || 'twg returned no page id'}`);
        const labelled = run(['confluence', 'content', 'labels', 'add', '--id', id, '--label', s.label]);
        if (labelled.status !== 0) throw new PublishStop(`Labelling "${title}" failed: ${labelled.error}`);
        state = 'created';
      } else {
        const draft = run(['confluence', 'content', 'get', page.id, '--draft', '--detail', 'full', '--format', 'html']);
        const token = draft.status === 0 ? find(draft.json, 'snapshotToken') : undefined;
        if (!token) throw new PublishStop(`Reading "${title}" before updating it failed: ${draft.error || 'twg returned no snapshot token'}`);
        reply = run(['confluence', 'content', 'update', '--id', page.id, '--snapshot-token', token, '--body-file', file, '--format', 'html',
          '--ack-body-formats', '--version-message', message, '--yes']);
        if (reply.status !== 0) throw new PublishStop(`Updating "${title}" failed: ${reply.error}`);
        id = page.id;
        state = 'updated';
      }
      // the Jira project key as a label on the parent, on every publish: Phase Advisor finds the pages of a project by it in any space
      if (projectLabel) {
        const keyed = run(['confluence', 'content', 'labels', 'add', '--id', id, '--label', projectLabel]);
        if (keyed.status !== 0) throw new PublishStop(`Labelling "${title}" with ${projectLabel} failed: ${keyed.error}`);
      }
      const done = { title, view, state, id, version: versionOf(reply, id), url: pageUrl(s.site, id), hash: bodyHash(body) };
      written.push(done);
      onPage(done);
      log(`${state.padEnd(8)} ${title}`);
      return id;
    };
    const [project, ...views] = publishPages(exp, s, skip);
    const parentId = upsert(project, s.parentId, s.jiraProject ? s.jiraProject.toLowerCase() : null);
    for (const v of views) upsert(v, parentId);
    return { pages: written.length, parentId, written };
  } catch (err) {
    if (err instanceof PublishStop) err.pages = written;
    throw err;
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}
