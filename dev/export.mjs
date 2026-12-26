/**
 * Writes an export of the approved architecture to .doppel/export/ (.kiro/specs/architecture-export):
 * each view's SVG as the review page drew it, the view's Mermaid text, and model.json for the whole
 * design, built here from the approved files on disk. The page sends only what needs a drawing: each
 * view's SVG, where its blocks are, and how each link is drawn. Files are written to a temporary name
 * and renamed, so a reader never sees half a file.
 */
import { onPath } from '../bin/system-program.mjs';
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { listArchitectureFiles } from '../mcp/arch-files.mjs';
import { listFiles } from '../mcp/codemap.mjs';
import { readCurrent, readHistory } from './history.mjs';
import { parse as parseArch } from '../dist-node/core/mermaid.js';
import { contextIds } from '../dist-node/core/ports.js';
import { parsePlatform } from '../dist-node/core/platform.js';
import { parseTrace } from '../dist-node/core/trace.js';
import { buildExportModel } from '../dist-node/core/export-model.js';
import { unsafeSvg } from '../dist-node/core/export-svg.js';
import { parse as parseState } from '../dist-node/core/state.js';
import { parse as parseActivity } from '../dist-node/core/activity.js';
import { codeSource } from './code-at.mjs';

export const EXPORT_REL = '.doppel/export';
const VIEW_FILE = /\.(state|seq|activity)\.md$/i;
const VIEW_ID = /^[A-Za-z0-9_.-]+(\/[A-Za-z0-9_.-]+)*$/;
const DRAWN = new Set(['line', 'bus', 'connector', 'stub']);

/** The project's `origin` remote as git gives it, or null (no git, no origin); buildExportModel keeps only a safe https form. */
function remoteOf(root) {
  const r = spawnSync(onPath('git'), ['remote', 'get-url', 'origin'], { cwd: root, encoding: 'utf8', windowsHide: true, timeout: 5000 });
  return !r.error && r.status === 0 ? r.stdout.trim() || null : null;
}

/** Writes `text` to `file` whole: a temporary file beside it, then a rename. */
function writeWhole(file, text) {
  mkdirSync(dirname(file), { recursive: true });
  const tmp = `${file}.${process.pid}.tmp`;
  writeFileSync(tmp, text, 'utf8');
  renameSync(tmp, file);
}

/** The approved diagrams: every architecture file but the platform, behaviour views and notes. */
export function approvedViews(root) {
  return listArchitectureFiles(join(root, 'architecture'))
    .filter((name) => !VIEW_FILE.test(name))
    .map((name) => ({ id: name.replace(/\.md$/i, ''), text: readFileSync(join(root, 'architecture', ...name.split('/')), 'utf8') }));
}

/** The Mermaid of an architecture file: its fence's contents. */
export const mermaidOf = (text) => /```mermaid[^\n]*\n([\s\S]*?)```/.exec(text)?.[1] ?? '';

/** Who approved the version of `id` in effect, when, at which commit. */
function approvalOf(history, current, id) {
  const versions = (history[id] ?? []).filter((v) => v.approved);
  const v = versions.find((x) => x.at === current[id]) ?? versions[versions.length - 1];
  if (!v) return undefined;
  return { commit: v.approved.head ?? v.head ?? undefined, at: v.approved.at ?? v.at, by: v.approved.by ?? undefined };
}

/** What the page sent for each view, kept beside its SVG so model.json can be built again without it. */
const sidecarPath = (root, id) => join(root, EXPORT_REL, ...`${id}.view.json`.split('/'));
function readSidecar(root, id) {
  try { return JSON.parse(readFileSync(sidecarPath(root, id), 'utf8')); } catch { return null; }
}

/**
 * The `%% at:` lines of each block's behaviour views (`<view>/<block>.state.md`, `.activity.md`),
 * keyed `<view>/<block>`, each with the requirements of the step it is on.
 */
export function behaviourAnchors(root) {
  const out = {};
  for (const name of listArchitectureFiles(join(root, 'architecture'))) {
    const m = /^(.+)\/([^/]+)\.(state|activity)\.md$/i.exec(name);
    if (!m) continue;
    let nodes = [];
    try {
      const text = readFileSync(join(root, 'architecture', ...name.split('/')), 'utf8');
      nodes = m[3].toLowerCase() === 'state' ? parseState(text).states : parseActivity(text).nodes;
    } catch { continue; }
    const key = `${m[1]}/${m[2]}`;
    for (const n of nodes) if (n.at && n.at.trim()) (out[key] ??= []).push({ at: n.at.trim(), req: n.req ?? [] });
  }
  return out;
}

/**
 * model.json from the approved files and what earlier exports recorded. `warn` hears what the line
 * lookups found wrong (an unbalanced marker); the model is written whatever they found.
 */
/** Line data found at a commit, kept between exports by this server (export-model.ts, whereOf). */
const LINES_MEMO = new Map();
/** Each project's code at its commits, kept by this server between exports (dev/code-at.mjs). */
const SOURCES = new Map();
const sourceOf = (root) => { if (!SOURCES.has(root)) SOURCES.set(root, codeSource(root)); return SOURCES.get(root).fresh(); };

export function buildModel(root, { warn = (m) => console.warn(`Doppelgeist export: ${m}`) } = {}) {
  const views = approvedViews(root);
  const parsed = new Map(views.map((v) => [v.id, parseArch(v.text)]));
  const history = readHistory(root);
  const current = readCurrent(root);
  let trace = {};
  try { trace = parseTrace(readFileSync(join(root, 'trace.json'), 'utf8')); } catch { /* none yet */ }
  let platform = null;
  const platformFile = join(root, 'architecture', 'platform.md');
  if (existsSync(platformFile)) { try { platform = parsePlatform(readFileSync(platformFile, 'utf8')); } catch { /* not readable as a platform */ } }
  const inputs = views.map((v) => {
    const model = parsed.get(v.id);
    const at = v.id.lastIndexOf('/');
    const up = at > 0 ? parsed.get(v.id.slice(0, at)) : undefined;
    const side = readSidecar(root, v.id);
    const svg = existsSync(join(root, EXPORT_REL, ...`${v.id}.svg`.split('/'))) ? `${v.id}.svg` : undefined;
    return {
      id: v.id, model, contexts: contextIds(model, up ?? null),
      approved: approvalOf(history, current, v.id),
      ...(side?.boxes ? { boxes: side.boxes } : {}),
      ...(side?.drawn ? { drawn: side.drawn } : {}),
      ...(svg ? { svg } : {}),
    };
  });
  return buildExportModel({ project: basename(root), remote: remoteOf(root), views: inputs, trace, files: listFiles(root).map((f) => f.path), platform,
    source: sourceOf(root), anchors: behaviourAnchors(root), warn,
    memo: LINES_MEMO.size > 20_000 ? (LINES_MEMO.clear(), LINES_MEMO) : LINES_MEMO });
}

/**
 * Writes what the page exported: each view's SVG, its Mermaid and its sidecar, then model.json for the
 * whole design. Refuses, writing nothing, a view that is not an approved diagram or an SVG that is not
 * safe to hand on. `views`: [{ id, svg, boxes, drawn }].
 */
export function writeExport(root, views) {
  const known = new Map(approvedViews(root).map((v) => [v.id, v]));
  const refused = [];
  const ok = [];
  for (const v of Array.isArray(views) ? views : []) {
    const id = String(v?.id ?? '');
    if (!VIEW_ID.test(id) || id.split('/').includes('..') || !known.has(id)) { refused.push({ id, why: 'not an approved diagram of this project' }); continue; }
    const svg = String(v?.svg ?? '');
    const unsafe = svg.startsWith('<svg') ? unsafeSvg(svg) : 'it is not an SVG';
    if (unsafe) { refused.push({ id, why: unsafe }); continue; }
    ok.push({ id, svg, boxes: v?.boxes, drawn: v?.drawn });
  }
  for (const v of ok) {
    const base = join(root, EXPORT_REL, ...v.id.split('/'));
    writeWhole(`${base}.svg`, v.svg);
    writeWhole(`${base}.mmd`, mermaidOf(known.get(v.id).text));
    const boxes = {};
    for (const [k, b] of Object.entries(v.boxes && typeof v.boxes === 'object' ? v.boxes : {})) {
      if (b && [b.x, b.y, b.w, b.h].every((n) => typeof n === 'number' && Number.isFinite(n))) boxes[k] = { x: b.x, y: b.y, w: b.w, h: b.h };
    }
    const drawn = {};
    for (const [k, d] of Object.entries(v.drawn && typeof v.drawn === 'object' ? v.drawn : {})) if (DRAWN.has(d)) drawn[k] = d;
    writeWhole(`${base}.view.json`, `${JSON.stringify({ boxes, drawn }, null, 1)}\n`);
  }
  const warnings = [];
  const model = buildModel(root, { warn: (m) => { warnings.push(m); console.warn(`Doppelgeist export: ${m}`); } });
  writeWhole(join(root, EXPORT_REL, 'model.json'), `${JSON.stringify(model, null, 1)}\n`);
  return { written: ok.map((v) => v.id), refused, views: model.views.length, warnings };
}

/** The export's files, for a publisher: model.json, and each view's SVG and Mermaid when there are any. */
export function readExport(root) {
  const dir = join(root, EXPORT_REL);
  const model = JSON.parse(readFileSync(join(dir, 'model.json'), 'utf8'));
  const read = (rel) => { try { return readFileSync(join(dir, ...rel.split('/')), 'utf8'); } catch { return null; } };
  return { dir, model, svgOf: (id) => read(`${id}.svg`), mermaidOf: (id) => read(`${id}.mmd`) };
}

/** Whether an export has been written. */
export const hasExport = (root) => existsSync(join(root, EXPORT_REL, 'model.json'));

// Listing helper for tests and the publisher.
export function exportedViews(root) {
  const dir = join(root, EXPORT_REL);
  const out = [];
  const walk = (d, prefix) => {
    if (!existsSync(d)) return;
    for (const e of readdirSync(d, { withFileTypes: true })) {
      const rel = prefix ? `${prefix}/${e.name}` : e.name;
      if (e.isDirectory()) walk(join(d, e.name), rel);
      else if (e.name.endsWith('.svg')) out.push(rel.slice(0, -4));
    }
  };
  walk(dir, '');
  return out.sort();
}
