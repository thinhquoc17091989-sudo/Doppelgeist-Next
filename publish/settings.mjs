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
 */
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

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

/**
 * The settings, checked: `{ settings }`, or `{ error }` saying what to fix. `{ settings: null }` when
 * there is no file: publish is not set up for this project.
 */
export function readPublishSettings(root) {
  const file = join(root, SETTINGS_REL);
  if (!existsSync(file)) return { settings: null };
  let raw;
  try { raw = JSON.parse(readFileSync(file, 'utf8')); } catch { return { error: `${SETTINGS_REL} is not valid JSON.` }; }
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return { error: `${SETTINGS_REL} must be a JSON object.` };
  for (const k of Object.keys(raw)) if (!['target', 'auto', ...Object.keys(TARGET_KEYS)].includes(k)) return { error: `${SETTINGS_REL} may not hold "${k}": only target, auto and the target's own settings. Never put a token or a password in it.` };
  const target = raw.target ?? 'confluence';
  if (!(target in TARGET_KEYS)) return { error: `${SETTINGS_REL}: unknown target "${target}". Known: ${Object.keys(TARGET_KEYS).join(', ')}.` };
  if (raw.auto !== undefined && typeof raw.auto !== 'boolean') return { error: `${SETTINGS_REL}: "auto" must be true or false.` };
  const own = raw[target];
  if (!own || typeof own !== 'object' || Array.isArray(own)) return { error: `${SETTINGS_REL}: "${target}" settings are missing.` };
  const rules = TARGET_KEYS[target];
  for (const k of Object.keys(own)) if (!(k in rules)) return { error: `${SETTINGS_REL}: "${target}.${k}" is not a setting. Allowed: ${Object.keys(rules).join(', ')}. Never put a token or a password in it.` };
  for (const [k, v] of Object.entries(own)) if (typeof v === 'string' && SECRET.test(v.trim())) return { error: `${SETTINGS_REL}: "${target}.${k}" looks like a secret. The file is committed: publish uses your own twg login instead.` };
  for (const k of REQUIRED[target]) if (own[k] === undefined) return { error: `${SETTINGS_REL}: "${target}.${k}" is required.` };
  const s = { ...own, ...(own.site !== undefined ? { site: host(own.site) } : {}) };
  for (const [k, check] of Object.entries(rules)) { const why = check(s[k]); if (why) return { error: `${SETTINGS_REL}: "${target}.${k}" must be ${why}.` }; }
  return { settings: { target, auto: raw.auto === true, [target]: { label: DEFAULT_LABEL, ...s } } };
}

/** The settings when they are valid, else null: for the server, deciding whether to publish after an approval. */
export const publishSettings = (root) => readPublishSettings(root).settings ?? null;
