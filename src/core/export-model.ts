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
  views: ViewInput[];
  /** trace.json: generated code and test per block. */
  trace?: Record<string, { codePath?: string; testPath?: string; files?: string[] }>;
  /** Every file of the project the code map sees, relative, forward slashes. */
  files: readonly string[];
  platform?: Platform | null;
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

  const blocks = sortById(views.flatMap((v) => v.model.elements
    .filter((e) => !v.contexts.has(e.id) && (e.status === 'approved' || e.status === 'modified'))
    .map((e) => {
      const t = input.trace?.[e.id];
      const matched = filesOf(e, input.files);
      const all = uniq([...matched, ...(t?.files ?? []), ...(t?.codePath ? [t.codePath] : []), ...(t?.testPath ? [t.testPath] : [])].filter(Boolean));
      const box = v.boxes?.[e.id];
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

  return { schemaVersion: SCHEMA_VERSION, project: input.project, views: outViews, blocks, contexts, edges, platform, constraints };
}

export type ExportModel = ReturnType<typeof buildExportModel>;
