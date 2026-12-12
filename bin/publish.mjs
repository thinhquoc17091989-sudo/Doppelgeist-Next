#!/usr/bin/env node
/**
 * Publishes what `Export` wrote to .doppel/export/ to the target in .doppel/publish.json
 * (.kiro/specs/architecture-export, R9). Separate from export: an export is always kept, whatever
 * happens here.
 *
 *   node bin/publish.mjs [--root <project>] [--dry-run]
 *
 * --dry-run writes the pages it would publish to .doppel/export/publish-preview/ and sends nothing.
 * A target is a module in publish/ exporting `publish({ exp, settings, run, log })`; Confluence,
 * through the twg CLI, is the first.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { hasExport, readExport, EXPORT_REL } from '../dev/export.mjs';
import { readPublishSettings, SETTINGS_REL } from '../publish/settings.mjs';
import { parentBody, viewBody, viewTitle } from '../publish/confluence-pages.mjs';

const TARGETS = {
  confluence: async () => {
    const m = await import('../publish/confluence.mjs');
    return { publish: m.publish, runner: (s) => m.twgRunner(s.confluence.site), Stop: m.PublishStop };
  },
};

/** Publishes the export of `root`. Returns `{ ok, lines }`; never throws. */
export async function runPublish(root, { dryRun = false, runner } = {}) {
  const lines = [];
  const log = (l) => lines.push(l);
  const { settings, error } = readPublishSettings(root);
  if (error) return { ok: false, lines: [error] };
  if (!settings) return { ok: false, lines: [`Publish is not set up: write ${SETTINGS_REL} (see the README, "Publish"). The export in ${EXPORT_REL}/ is unchanged.`] };
  if (!hasExport(root)) return { ok: false, lines: [`Nothing to publish: export the architecture first (Export all, in the review). ${EXPORT_REL}/model.json is missing.`] };
  const exp = readExport(root);
  if (dryRun) {
    const dir = join(root, EXPORT_REL, 'publish-preview');
    mkdirSync(dir, { recursive: true });
    const s = settings.confluence;
    writeFileSync(join(dir, 'parent.html'), parentBody(exp.model, s));
    for (const v of exp.model.views) writeFileSync(join(dir, `${v.id.replace(/\//g, '__')}.html`), viewBody(exp.model, v, exp.svgOf(v.id), exp.mermaidOf(v.id), s));
    return { ok: true, lines: [`Dry run: ${1 + exp.model.views.length} pages written to ${EXPORT_REL}/publish-preview/, nothing sent. Titles: ${[s.title, ...exp.model.views.map((v) => viewTitle(s, v))].join(' | ')}`] };
  }
  const target = await TARGETS[settings.target]();
  try {
    const r = await target.publish({ exp, settings, run: runner ? runner(settings) : target.runner(settings), log });
    return { ok: true, lines: [...lines, `Published ${r.pages} pages to ${settings.confluence.site}, space ${settings.confluence.space}.`] };
  } catch (err) {
    const why = err instanceof target.Stop ? err.message : `Publish failed: ${err && err.message ? err.message : err}`;
    return { ok: false, lines: [...lines, why, `The export in ${EXPORT_REL}/ is unchanged.`] };
  }
}

const isMain = process.argv[1] && resolve(process.argv[1]).replace(/\\/g, '/').endsWith('bin/publish.mjs');
if (isMain) {
  const args = process.argv.slice(2);
  const at = args.indexOf('--root');
  const root = resolve(at >= 0 ? args[at + 1] : process.cwd());
  const r = await runPublish(root, { dryRun: args.includes('--dry-run') });
  for (const l of r.lines) (r.ok ? console.log : console.error)(l);
  process.exit(r.ok ? 0 : 1);
}
