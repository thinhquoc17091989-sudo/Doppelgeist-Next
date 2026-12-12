#!/usr/bin/env node
/**
 * Publishes what `Export` wrote to .doppel/export/ to the target in .doppel/publish.json
 * (.kiro/specs/architecture-export, R9, R15, R16). Separate from export: an export is always kept,
 * whatever happens here.
 *
 *   node bin/publish.mjs [--root <project>] [--dry-run] [--skip <view>,<view>] [--progress] [--trigger manual|approve|cli]
 *
 * --dry-run writes the pages it would publish to .doppel/export/publish-preview/ and sends nothing.
 * --skip leaves those views' pages as they are (open proposals the person chose to wait for).
 * --progress prints one JSON line per event instead of sentences: the review server reads them
 * (publish/job.mjs). Every real publish is recorded in .doppel/publish-log.json.
 * A target is a module in publish/ exporting `publish({ exp, settings, run, log, onPage, skip })`;
 * Confluence, through the twg CLI, is the first.
 */
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { hasExport, readExport, EXPORT_REL } from '../dev/export.mjs';
import { readPublishSettings, SETTINGS_REL } from '../publish/settings.mjs';
import { publishPages, viewTitle } from '../publish/confluence-pages.mjs';
import { appendPublishLog, publishedHashes, readPublishLog } from '../publish/log.mjs';
import { bodyHash } from '../publish/confluence.mjs';

const TARGETS = {
  confluence: async () => {
    const m = await import('../publish/confluence.mjs');
    return { publish: m.publish, runner: (s) => m.twgRunner(s.confluence.site), Stop: m.PublishStop };
  },
};

const previewName = (view) => (view === null ? 'parent.html' : `${view.replace(/\//g, '__')}.html`);

/**
 * Publishes the export of `root`. Never throws. Returns `{ ok, lines, message, code?, pages? }`:
 * `lines` to print, `message` the same in one sentence, `code` the kind of stop (see PublishStop),
 * `pages` on a dry run each page with its state (`new`, `changed`, `unchanged` since the last publish,
 * or `skipped`), on a publish each page written. `onEvent` hears `start`, `page` and `done`.
 */
export async function runPublish(root, { dryRun = false, runner, skip = [], trigger = 'cli', onEvent = () => {} } = {}) {
  const lines = [];
  const finish = (r) => {
    // `message` is the outcome only, without the page-by-page lines a terminal shows.
    const out = { ...r, message: r.message ?? r.lines.join(' ') };
    onEvent({ type: 'done', ok: out.ok, trigger, dryRun, message: out.message, ...(out.code ? { code: out.code } : {}), ...(out.at ? { at: out.at } : {}), ...(out.pages ? { pages: out.pages } : {}) });
    return out;
  };
  const { settings, error } = readPublishSettings(root);
  if (error) return finish({ ok: false, code: 'settings', lines: [error] });
  if (!settings) return finish({ ok: false, code: 'settings', lines: [`Publish is not set up: write ${SETTINGS_REL} (see the README, "Publish"). The export in ${EXPORT_REL}/ is unchanged.`] });
  if (!hasExport(root)) return finish({ ok: false, code: 'export', lines: [`Nothing to publish: export the architecture first (Export all, in the review). ${EXPORT_REL}/model.json is missing.`] });
  const exp = readExport(root);
  const s = settings.confluence;
  const skipped = exp.model.views.filter((v) => skip.includes(v.id));
  if (dryRun) {
    const dir = join(root, EXPORT_REL, 'publish-preview');
    rmSync(dir, { recursive: true, force: true }); // a view skipped now must not keep last time's page
    mkdirSync(dir, { recursive: true });
    const before = publishedHashes(readPublishLog(root));
    const pages = publishPages(exp, s, skip).map((p) => {
      writeFileSync(join(dir, previewName(p.view)), p.body);
      const hash = bodyHash(p.body);
      return { title: p.title, view: p.view, state: !before.has(p.title) ? 'new' : before.get(p.title) === hash ? 'unchanged' : 'changed' };
    });
    for (const v of skipped) pages.push({ title: viewTitle(s, v), view: v.id, state: 'skipped' });
    const written = pages.filter((p) => p.state !== 'skipped').length;
    return finish({ ok: true, pages, lines: [`Dry run: ${written} pages written to ${EXPORT_REL}/publish-preview/, nothing sent${skipped.length ? `; ${skipped.length} skipped` : ''}. Titles: ${pages.filter((p) => p.state !== 'skipped').map((p) => p.title).join(' | ')}`] });
  }
  const target = await TARGETS[settings.target]();
  onEvent({ type: 'start', pages: 1 + exp.model.views.length - skipped.length, site: s.site, space: s.space });
  const at = new Date().toISOString();
  try {
    const r = await target.publish({ exp, settings, run: runner ? runner(settings) : target.runner(settings), log: (l) => lines.push(l), onPage: (p) => onEvent({ type: 'page', ...p }), skip });
    appendPublishLog(root, { at, trigger, ok: true, site: s.site, space: s.space, pages: r.written });
    const said = `Published ${r.pages} pages to ${s.site}, space ${s.space}.`;
    return finish({ ok: true, at, pages: r.written, message: said, lines: [...lines, said] });
  } catch (err) {
    const stop = err instanceof target.Stop;
    const why = stop ? err.message : `Publish failed: ${err && err.message ? err.message : err}`;
    const pages = stop ? err.pages : [];
    appendPublishLog(root, { at, trigger, ok: false, site: s.site, space: s.space, reason: why, pages });
    return finish({ ok: false, at, code: stop ? err.code : 'failed', pages, message: `${why} The export in ${EXPORT_REL}/ is kept.`, lines: [...lines, why, `The export in ${EXPORT_REL}/ is unchanged.`] });
  }
}

const isMain = process.argv[1] && resolve(process.argv[1]).replace(/\\/g, '/').endsWith('bin/publish.mjs');
if (isMain) {
  const args = process.argv.slice(2);
  const value = (name) => { const at = args.indexOf(name); return at >= 0 ? args[at + 1] : undefined; };
  const root = resolve(value('--root') ?? process.cwd());
  const progress = args.includes('--progress');
  const trigger = ['manual', 'approve', 'cli'].includes(value('--trigger')) ? value('--trigger') : 'cli';
  const skip = (value('--skip') ?? '').split(',').map((x) => x.trim()).filter(Boolean);
  const r = await runPublish(root, { dryRun: args.includes('--dry-run'), skip, trigger, onEvent: progress ? (e) => process.stdout.write(`${JSON.stringify(e)}\n`) : undefined });
  if (!progress) for (const l of r.lines) (r.ok ? console.log : console.error)(l);
  process.exit(r.ok ? 0 : 1);
}
