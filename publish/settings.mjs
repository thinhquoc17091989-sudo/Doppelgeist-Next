/**
 * The project's publish settings, `.doppel/publish.json` (.kiro/specs/architecture-export, D5).
 *
 * Committed, so a team shares them, and so they may hold nothing secret: only where to publish (the
 * site, the space key, the Jira project key, page titles). Any other key is refused, a token-like
 * value is refused, and the target's site is the only site publish will ever send to.
 *
 *   { "target": "confluence", "auto": false,
 *     "confluence": { "site": "mycompany.atlassian.net", "space": "PHASE", "parentId": "123456",
 *                     "title": "Phase Advisor architecture", "label": "phase-advisor-architecture",
 *                     "jiraProject": "PA" } }
 *
 * The review's Publish settings dialog saves through `savePublishSettings`, which applies the same
 * rules `readPublishSettings` does (`checkPublishSettings`), so there is one set of rules for the file,
 * the dialog and the CLI. Every refusal names the field it concerns, for the dialog to show it there.
 */
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';

export const SETTINGS_REL = '.doppel/publish.json';
export const DEFAULT_LABEL = 'phase-advisor-architecture';

/** Each target's own keys, and the rule each value must meet. */
const TARGET_KEYS = {
  confluence: {
    site: (v) => typeof v === 'string' && /^[a-z0-9.-]+\.[a-z]{2,}$/i.test(v) ? null : 'a host name, such as mycompany.atlassian.net',
    space: (v) => typeof v === 'string' && /^[A-Za-z0-9_~-]{1,64}$/.test(v) ? null : 'a space key',
    parentId: (v) => v === undefined || (typeof v === 'string' && /^\d{1,20}$/.test(v)) ? null : 'a page id (digits)',
    title: (v) => typeof v === 'string' && v.trim().length > 0 && v.length <= 200 ? null : 'a page title of 1 to 200 characters',
    label: (v) => v === undefined || (typeof v === 'string' && /^[a-z0-9_-]{1,100}$/.test(v)) ? null : 'a label: lower-case letters, digits, - and _',
    jiraProject: (v) => v === undefined || (typeof v === 'string' && /^[A-Z][A-Z0-9_]{0,19}$/.test(v)) ? null : 'a Jira project key, such as PA',
  },
};
const REQUIRED = { confluence: ['site', 'space', 'title'] };

/** A value that looks like a credential: an API token, a bearer token, a password in a URL. */
const SECRET = /^(ATATT|ATCTT|ghp_|gho_|github_pat_|xox[abp]-|eyJ)|token=|password=|:\/\/[^/\s]*:[^/\s]*@|^[A-Za-z0-9+/_=-]{40,}$/;

/** `https://site/x` or `site/` → `site`. */
const host = (s) => (typeof s === 'string' ? s.trim().replace(/^https?:\/\//i, '').replace(/\/.*$/, '').toLowerCase() : s);

/** The first own value that looks like a secret, as `{ error, field }`. */
function secretIn(target, own) {
  for (const [k, v] of Object.entries(own)) if (typeof v === 'string' && SECRET.test(v.trim())) return { error: `${SETTINGS_REL}: "${target}.${k}" looks like a secret. The file is committed: publish uses your own twg login instead.`, field: k };
  return null;
}

/**
 * The rules, on settings already parsed: `{ settings }`, or `{ error, field }` saying what to fix and
 * where. `field` is the setting's key, `auto`, or `file` for what is not a setting at all.
 */
export function checkPublishSettings(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return { error: `${SETTINGS_REL} must be a JSON object.`, field: 'file' };
  for (const k of Object.keys(raw)) if (!['target', 'auto', ...Object.keys(TARGET_KEYS)].includes(k)) return { error: `${SETTINGS_REL} may not hold "${k}": only target, auto and the target's own settings. Never put a token or a password in it.`, field: 'file' };
  const target = raw.target ?? 'confluence';
  if (!(target in TARGET_KEYS)) return { error: `${SETTINGS_REL}: unknown target "${target}". Known: ${Object.keys(TARGET_KEYS).join(', ')}.`, field: 'file' };
  if (raw.auto !== undefined && typeof raw.auto !== 'boolean') return { error: `${SETTINGS_REL}: "auto" must be true or false.`, field: 'auto' };
  const own = raw[target];
  if (!own || typeof own !== 'object' || Array.isArray(own)) return { error: `${SETTINGS_REL}: "${target}" settings are missing.`, field: 'file' };
  const rules = TARGET_KEYS[target];
  for (const k of Object.keys(own)) if (!(k in rules)) return { error: `${SETTINGS_REL}: "${target}.${k}" is not a setting. Allowed: ${Object.keys(rules).join(', ')}. Never put a token or a password in it.`, field: 'file' };
  const secret = secretIn(target, own);
  if (secret) return secret;
  for (const k of REQUIRED[target]) if (own[k] === undefined) return { error: `${SETTINGS_REL}: "${target}.${k}" is required.`, field: k };
  const s = { ...own, ...(own.site !== undefined ? { site: host(own.site) } : {}) };
  for (const [k, check] of Object.entries(rules)) { const why = check(s[k]); if (why) return { error: `${SETTINGS_REL}: "${target}.${k}" must be ${why}.`, field: k }; }
  return { settings: { target, auto: raw.auto === true, [target]: { label: DEFAULT_LABEL, ...s } } };
}

/**
 * The settings, checked: `{ settings }`, or `{ error, field, raw }` saying what to fix (`raw`: the file
 * as written, for the dialog to show). `{ settings: null }` when there is no file: publish is not set
 * up for this project.
 */
export function readPublishSettings(root) {
  const file = join(root, SETTINGS_REL);
  if (!existsSync(file)) return { settings: null };
  let raw;
  try { raw = JSON.parse(readFileSync(file, 'utf8')); } catch { return { error: `${SETTINGS_REL} is not valid JSON.`, field: 'file', raw: null }; }
  const r = checkPublishSettings(raw);
  return r.error ? { ...r, raw } : r;
}

/** The settings when they are valid, else null: for the server, deciding whether to publish after an approval. */
export const publishSettings = (root) => readPublishSettings(root).settings ?? null;

/** What the settings dialog starts from when the project has none. */
export function publishDefaults(root) {
  return { target: 'confluence', auto: false, confluence: { site: '', space: '', title: `${basename(root)} architecture`, label: DEFAULT_LABEL } };
}

/**
 * A page link or id as the page id: `…/pages/123456/Title`, `…?pageId=123456` or `123456`. A link on
 * another host than `site` is refused: the parent page must be on the site publish sends to.
 */
export function pageIdOf(value, site) {
  const v = String(value ?? '').trim();
  if (!v) return { id: undefined };
  if (/^\d{1,20}$/.test(v)) return { id: v };
  const id = /\/pages\/(\d{1,20})(?:[/?#]|$)/.exec(v)?.[1] ?? /[?&]pageId=(\d{1,20})\b/.exec(v)?.[1];
  if (!id) return { error: `${SETTINGS_REL}: "confluence.parentId" must be a page id (digits) or a link to the page.`, field: 'parentId' };
  if (/^https?:\/\//i.test(v) && site && host(v) !== host(site)) return { error: `${SETTINGS_REL}: the parent page's link is on ${host(v)}, not ${host(site)}, the site to publish to.`, field: 'parentId' };
  return { id };
}

/**
 * Saves what the settings dialog sent, by the rules above: a pasted site link becomes its host, a
 * pasted page link becomes its id, an empty optional field is left out. Anything else the request
 * holds is passed on, so the rules refuse it rather than it being dropped without a word. Writes
 * nothing unless every rule passes; then writes the file whole (a temporary file, then a rename).
 * Returns `{ settings }` or `{ error, field }`.
 */
export function savePublishSettings(root, raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return checkPublishSettings(raw);
  const target = raw.target ?? 'confluence';
  const own = raw[target];
  let next = raw;
  if (own && typeof own === 'object' && !Array.isArray(own)) {
    // Secrets first, on the values as typed: cutting a link to its host would hide a password in it.
    const secret = secretIn(target, own);
    if (secret) return secret;
    const o = {};
    for (const [k, v] of Object.entries(own)) {
      const t = typeof v === 'string' ? v.trim() : v;
      if (t === '' && k !== 'site' && k !== 'space' && k !== 'title') continue;
      o[k] = t;
    }
    if (o.parentId !== undefined) {
      const p = pageIdOf(o.parentId, o.site);
      if (p.error) return p;
      if (p.id === undefined) delete o.parentId; else o.parentId = p.id;
    }
    for (const k of ['site', 'space', 'title']) if (o[k] === '') delete o[k];
    next = { ...raw, [target]: o };
  }
  const r = checkPublishSettings(next);
  if (r.error) return r;
  const file = join(root, SETTINGS_REL);
  mkdirSync(dirname(file), { recursive: true });
  const tmp = `${file}.${process.pid}.tmp`;
  writeFileSync(tmp, `${JSON.stringify({ target: r.settings.target, auto: r.settings.auto, [r.settings.target]: r.settings[r.settings.target] }, null, 2)}\n`, 'utf8');
  renameSync(tmp, file);
  return r;
}
