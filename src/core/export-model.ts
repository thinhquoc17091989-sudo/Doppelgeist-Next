/**
 * `model.json`: the whole approved design for another tool's logic (.kiro/specs/architecture-export).
 *
 * Built by the review server from the approved files on disk, `trace.json`, the project's files and
 * `platform.md`, with each view's block positions and how each link is drawn as the page exported
 * them. Pure: same input, same output; nothing in it is the time it was made. The schema is
 * docs/schema/architecture-model.v1.json; a change that breaks a reader raises SCHEMA_VERSION.
 */
import type { Element, Model } from './model.ts';
import type { Platform } from './platform.ts';
import { filesOf } from './codemap.ts';
import { locate, type Anchor, type Place } from './locate.ts';

export const SCHEMA_VERSION = 1;

export type Drawn = 'line' | 'bus' | 'connector' | 'stub';
export interface Box { x: number; y: number; w: number; h: number }

export interface ViewInput {
  /** Path under architecture/, no extension: `codegeist-phase-advisor/evidence`. */
  id: string;
  /** The approved model, as the file on disk says. */
  model: Model;
  /** Blocks of the level above drawn here as context. */
  contexts: ReadonlySet<string>;
  /** Who approved the version in effect, when, at which commit; absent when there is no history. */
  approved?: { commit?: string; at?: string; by?: string };
  /** From the page's export: each block's box in the view's SVG, and how each link `from>to` is drawn. */
  boxes?: Record<string, Box>;
  drawn?: Record<string, Drawn>;
  /** The exported SVG's file name under .doppel/export/, when it was exported. */
  svg?: string;
}

export interface ModelInput {
  project: string;
  /**
   * The project's git remote as git gives it (`git remote get-url origin`); model.json gets its
   * https address (repositoryUrl), so a reader such as Phase Advisor links the code without being told
   * where it is. Left out when there is no remote or it is not on github.com, gitlab.com or bitbucket.org.
   */
  remote?: string | null;
  views: ViewInput[];
  /** trace.json: generated code and test per block. */
  trace?: Record<string, { codePath?: string; testPath?: string; files?: string[] }>;
  /** Every file of the project the code map sees, relative, forward slashes. */
  files: readonly string[];
  platform?: Platform | null;
  /**
   * The code as it was when each view was approved, for `where` and `reqWhere`: the project's files
   * at a commit (the working tree when `commit` is undefined), and the text of some of them. Without
   * it the model has no line data.
   */
  source?: {
    filesAt(commit: string | undefined): readonly string[];
    read(commit: string | undefined, paths: readonly string[]): Array<{ path: string; text: string }>;
  };
  /** The `%% at:` lines of each block's behaviour views, keyed `<view>/<block>`. */
  anchors?: Readonly<Record<string, readonly Anchor[]>>;
  /** Told what the lookups found wrong (an unbalanced marker): never a reason to fail the export. */
  warn?: (message: string) => void;
  /** Line data already found at a commit, kept by the caller between exports. */
  memo?: Map<string, { where: Place[]; reqWhere: Record<string, Place[]>; warnings: string[] }>;
}

/** A file is a test by where it is or what it is called. */
export const isTestFile = (f: string): boolean =>
  /(^|\/)(test|tests|__tests__|spec)\//i.test(f) || /[._-](test|spec)\.[^/]+$/i.test(f) || /(^|\/)test_[^/]+$/i.test(f);

const sortById = <T extends { id: string }>(xs: T[]) => xs.sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
const uniq = (xs: string[]) => [...new Set(xs)].sort();
const round = (b: Box): Box => ({ x: Math.round(b.x * 10) / 10, y: Math.round(b.y * 10) / 10, w: Math.round(b.w * 10) / 10, h: Math.round(b.h * 10) / 10 });

/** The view above, when the design has it: `a/b/c` → `a/b`. */
const parentOf = (id: string, ids: ReadonlySet<string>): string | null => {
  const at = id.lastIndexOf('/');
  const up = at > 0 ? id.slice(0, at) : null;
  return up && ids.has(up) ? up : null;
};

export function buildExportModel(input: ModelInput) {
  const views = [...input.views].sort((a, b) => (a.id < b.id ? -1 : 1));
  const ids = new Set(views.map((v) => v.id));
  // The block a view opens out of, so a view is named as the reviewer names it, and a block in it
  // runs where the block it is inside runs.
  const opener = new Map<string, Element>();
  for (const v of views) for (const e of v.model.elements) if (e.detail && !v.contexts.has(e.id)) opener.set(e.detail, e);
  const insideOf = (viewId: string): Element[] => {
    const out: Element[] = [];
    for (let id: string | null = viewId, guard = 0; id && guard < 20; guard++) {
      const e = opener.get(id);
      if (e) out.push(e);
      id = parentOf(id, ids) ?? (id.includes('/') ? id.slice(0, id.lastIndexOf('/')) : null);
    }
    return out;
  };
  const boxes = input.platform?.boxes ?? [];
  const holds = (b: { holds: string[] }, e: Element) => b.holds.some((h) => { const k = h.trim().toLowerCase(); return k === e.id.toLowerCase() || k === e.name.toLowerCase(); });
  const runsOn = (e: Element, viewId: string) => uniq(boxes.filter((b) => [e, ...insideOf(viewId)].some((x) => holds(b, x))).map((b) => b.id));

  const outViews = views.map((v) => {
    const parent = parentOf(v.id, ids);
    const title = opener.get(v.id)?.name || v.model.title || v.id.split('/').pop()!;
    return {
      id: v.id, parent, title,
      svg: v.svg ?? null,
      labels: 'text' as const, theme: 'light' as const,
      approved: { commit: v.approved?.commit ?? null, at: v.approved?.at ?? null, by: v.approved?.by ?? null },
    };
  });

  const reqText = new Map<string, string>();
  for (const v of views) for (const r of v.model.requirements) if (!reqText.has(r.id) || !reqText.get(r.id)) reqText.set(r.id, r.text);

  // Every file the line data needs, read in one go per commit before the blocks ask one by one.
  if (input.source) {
    const want = new Map<string | undefined, Set<string>>();
    for (const v of views) {
      const commit = v.approved?.commit ?? undefined;
      let at: readonly string[];
      try { at = input.source.filesAt(commit); } catch { continue; }
      const set = want.get(commit) ?? new Set<string>();
      for (const e of v.model.elements) if (!v.contexts.has(e.id)) for (const p of codePathsOf(e, at, input.trace?.[e.id])) set.add(p);
      want.set(commit, set);
    }
    for (const [commit, paths] of want) { try { input.source.read(commit, [...paths].sort()); } catch { /* each block reads its own then */ } }
  }

  const blocks = sortById(views.flatMap((v) => v.model.elements
    .filter((e) => !v.contexts.has(e.id) && (e.status === 'approved' || e.status === 'modified'))
    .map((e) => {
      const t = input.trace?.[e.id];
      const matched = filesOf(e, input.files);
      const all = uniq([...matched, ...(t?.files ?? []), ...(t?.codePath ? [t.codePath] : []), ...(t?.testPath ? [t.testPath] : [])].filter(Boolean));
      const box = v.boxes?.[e.id];
      const lines = input.source ? whereOf(e, v, input, t) : null;
      return {
        id: e.id, name: e.name, view: v.id,
        type: e.kind,
        stereotype: e.subtype ?? e.kind,
        role: e.kind === 'external' ? 'external' as const : 'internal' as const,
        detail: e.detail ?? null,
        runsOn: runsOn(e, v.id),
        requirements: uniq(e.req).map((id) => ({ id, text: reqText.get(id) ?? '' })),
        code: all.filter((f) => !isTestFile(f)),
        tests: all.filter(isTestFile),
        box: box ? round(box) : null,
        ...(lines?.where.length ? { where: lines.where } : {}),
        ...(lines && Object.keys(lines.reqWhere).length ? { reqWhere: lines.reqWhere } : {}),
      };
    })));

  const contexts = views.flatMap((v) => [...v.contexts].sort().map((id) => ({ id, view: v.id, from: parentOf(v.id, ids) })));

  // A link counts when both its ends are approved: one to a block that is only proposed is a proposal too.
  const settled = (v: ViewInput) => new Set(v.model.elements.filter((e) => e.status === 'approved' || e.status === 'modified').map((e) => e.id));
  const edges = views.flatMap((v) => {
    const ok = settled(v);
    return v.model.links
      .filter((l) => !l.proposed && ok.has(l.from) && ok.has(l.to))
      .map((l) => ({ from: l.from, to: l.to, verb: (l.label ?? '').replace(/\s+/g, ' ').trim(), view: v.id, drawn: v.drawn?.[`${l.from}>${l.to}`] ?? 'line' }));
  })
    .sort((a, b) => (a.view + a.from + a.to < b.view + b.from + b.to ? -1 : 1));

  const platform = sortById(boxes.map((b) => ({
    id: b.id, name: b.name, kind: b.kind, tech: b.tech ?? '',
    runs: uniq(blocks.filter((x) => x.runsOn.includes(b.id)).map((x) => x.id)),
  })));

  const constraints = (input.platform?.rules ?? []).map((text, i) => ({ id: `C${i + 1}`, text: text.trim(), source: 'architecture/platform.md' }));

  const repository = repositoryUrl(input.remote);
  return {
    schemaVersion: SCHEMA_VERSION, project: input.project, ...(repository ? { repository } : {}),
    views: outViews, blocks, contexts, edges, platform, constraints,
  };
}

const REPO_HOSTS = new Set(['github.com', 'gitlab.com', 'bitbucket.org']);

/**
 * A git remote as a plain https address, `https://<host>/<owner>/<repo>`, or null. Takes the https
 * form, scp-like ssh (`git@github.com:owner/repo.git`) and `ssh://` URLs; drops any user name or
 * token in it (a remote like `https://user:token@github.com/…` must never reach a Confluence page),
 * the `.git` ending and a trailing slash. Only github.com, gitlab.com (with subgroups) and
 * bitbucket.org; anything else, a local path included, gives null.
 */
export function repositoryUrl(remote: string | null | undefined): string | null {
  const r = String(remote ?? '').trim();
  if (!r || /\s/.test(r)) return null;
  let host: string;
  let path: string;
  const scp = /^[\w.-]+@([\w.-]+):(?!\/)(.+)$/.exec(r);
  if (scp) {
    host = scp[1]!;
    path = scp[2]!;
  } else {
    let u: URL;
    try { u = new URL(r); } catch { return null; }
    if (!['https:', 'http:', 'ssh:', 'git+ssh:'].includes(u.protocol)) return null;
    if (u.port && u.protocol.startsWith('http')) return null;
    host = u.hostname;
    try { path = decodeURIComponent(u.pathname); } catch { return null; }
  }
  host = host.toLowerCase();
  if (!REPO_HOSTS.has(host)) return null;
  const parts = path.replace(/^\/+/, '').replace(/\/+$/, '').replace(/\.git$/i, '').split('/');
  if (parts.length < 2 || (host !== 'gitlab.com' && parts.length !== 2)) return null;
  if (!parts.every((p) => /^[A-Za-z0-9_.-]+$/.test(p) && p !== '.' && p !== '..')) return null;
  return `https://${host}/${parts.join('/')}`;
}

export type ExportModel = ReturnType<typeof buildExportModel>;

/** A block's code files among `files` (a commit's), with those trace.json records: no tests. */
const codePathsOf = (e: Element, files: readonly string[], t: { codePath?: string; files?: string[] } | undefined): string[] =>
  uniq([...filesOf(e, files), ...(t?.files ?? []), ...(t?.codePath ? [t.codePath] : [])].filter((p) => p && !isTestFile(p)));

/**
 * A block's lines, and each of its requirements' (docs/open-code-from-link.md, level 1): found by
 * locate() in its code files as they were at its view's approved commit. A requirement found nowhere,
 * not even by its words, is left out rather than given made-up lines.
 */
function whereOf(e: Element, v: ViewInput, input: ModelInput, t: { codePath?: string; testPath?: string; files?: string[] } | undefined): { where: Place[]; reqWhere: Record<string, Place[]> } {
  const source = input.source!;
  const commit = v.approved?.commit ?? undefined;
  let at: readonly string[];
  try { at = source.filesAt(commit); } catch { at = input.files; }
  const paths = codePathsOf(e, at, t);
  if (!paths.length) return { where: [], reqWhere: {} };
  let files: Array<{ path: string; text: string }>;
  try { files = source.read(commit, paths); } catch { return { where: [], reqWhere: {} }; }
  const anchors = input.anchors?.[`${v.id}/${e.id}`] ?? [];
  const reqText = new Map(v.model.requirements.map((r) => [r.id, r.text] as const));
  const reqs = uniq(e.req);
  // At a commit, the same question has the same answer: kept by the caller between exports, so an
  // approval looks up only the view it changed. The working tree changes under us: never kept.
  const key = commit ? JSON.stringify([commit, v.id, e.id, e.name, e.code ?? [], paths, anchors, reqs.map((id) => [id, reqText.get(id) ?? ''])]) : null;
  const warned = new Set<string>();
  const warn = (ws: string[]) => { for (const w of ws) if (!warned.has(w)) { warned.add(w); input.warn?.(`${v.id} ${e.id}: ${w}`); } };
  const kept = key ? input.memo?.get(key) : undefined;
  if (kept) { warn(kept.warnings); return { where: kept.where, reqWhere: kept.reqWhere }; }
  const block = locate({ block: e.id, name: e.name, anchors }, files, e.code ?? []);
  warn(block.warnings);
  const reqWhere: Record<string, Place[]> = {};
  for (const id of reqs) {
    const r = locate({ block: e.id, req: id, name: e.name, anchors, reqText: reqText.get(id) ?? '' }, files, e.code ?? []);
    warn(r.warnings);
    if (r.places.length) reqWhere[id] = r.places;
  }
  if (key && input.memo) input.memo.set(key, { where: block.places, reqWhere, warnings: [...warned] });
  return { where: block.places, reqWhere };
}
