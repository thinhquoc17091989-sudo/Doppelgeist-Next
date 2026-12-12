# Tasks: export and publish an approved architecture view

Approved 2026-12-10 with decisions D1–D5 (design.md). Built the same day; see "As built" in design.md.

## Export
- [x] 1. Text fitting by character count when drawing for export, so no output depends on the
  machine's fonts (`fitText` keeps measuring in the review). (R6.2)
- [x] 2. Draw a view's approved model into a hidden SVG with the review's layout
  (`exportViews`, `drawForExport` in `src/main.ts`); read its computed look
  (`src/ui/export-dom.ts`); write the file (`src/core/export-svg.ts`). (R1.1, R1.2, R2, R5)
  - [x] 2.1 `data-block`, `data-context`, `data-detail`, `data-edge`; buses carry their links. (R3)
  - [x] 2.2 Legend for lettered connectors inside the SVG. (R4)
  - [x] 2.3 Background, viewBox, root attributes; light default, dark as Kiroween Night. (R1.4, R5)
  - [x] 2.4 Own serialiser: rounded numbers, fixed attribute order, fixed marker ids. (R6)
  - [x] 2.5 Safety check on the serialised text, in the page and again on the server. (R2)
  - [x] 2.6 `proposals: omit | refuse`. (R1.3)
- [x] 3. `src/core/export-model.ts` and `docs/schema/architecture-model.v1.json`: views, blocks,
  contexts, edges, platform, constraints, approval data, block positions. (R8)
- [x] 4. `POST /api/export` (`dev/export.mjs`): check, write `.doppel/export/` atomically, Mermaid
  copies; `.doppel/export/` in the `.gitignore` setup writes. (R7.3)
- [x] 5. In the review: export the approved views after a successful Approve, without blocking or
  undoing it; **⤓ Export** for one view or all. (R7.1, R7.2, R7.4)

## Publish
- [x] 6. `bin/publish.mjs` and the target interface; `.doppel/publish.json` (`publish/settings.mjs`);
  the server starts publish after an approval export when `auto` is set. (R9.1, R9.2, R9.6)
- [x] 7. `publish/confluence.mjs` and `publish/confluence-pages.mjs`: find twg, check the login, send
  only to the settings' site, then find or create the labelled parent page and one child page per
  view, each updated as a new version. (R9.3–R9.5, R9.7, D2, D5)
- [ ] 8. Try it once against a real Confluence space with the user, before calling it done. Not done
  yet: publish is tested against a fake twg and with `--dry-run` only.

## Tests and docs
- [x] 9. `test/export-svg.test.ts`, `test/export-model.test.ts`, `test/export-publish.test.ts`; the
  existing tests still pass. (R10)
- [x] 10. README: export, publish, the `model.json` schema, the label mode, and that block-to-code
  links are file level. (R11)
- [x] 11. A lesson in `docs/lessons-learned.md`; rebuild and install the extension (0.1.83).

## Publish from the review (R12–R19; D6–D9 approved 2026-12-12, built the same day)
- [x] 12. `publish/settings.mjs`: `checkPublishSettings` split out of `readPublishSettings`, a field on
  each error, `savePublishSettings` (site link to host, page link or id to the id, written
  atomically), `publishDefaults`. (R13.2, R13.3)
- [x] 13. `publish/confluence.mjs`: `checkConnection` with the five states, `publish()` calling it;
  codes on `twgRunner`'s stops. (R14)
- [x] 14. `bin/publish.mjs`: `--progress` JSON lines, `--skip`, `--trigger`; page states for the dry
  run; page id, version and link per written page (check what twg 1.4.5 replies); the log in
  `.doppel/publish-log.json`, kept to 50 entries; `.gitignore` setup gains it. (R15.1, R15.3, R16.1, R18.2)
- [x] 15. `publish/job.mjs`: one job per project, the child process, events relayed to `/api/events`;
  `/api/export` starts it after an approval when `auto` is on. (R16.3, R17.2)
- [x] 16. `dev/api-plugin.mjs`: the seven endpoints, and the Origin check on the ones that write or
  send. (R18.1, D8)
- [x] 17. Review page: **⇪ Publish**, the settings dialog, the Publish dialog (check, preview, publish
  now, progress, results), the toolbar status, the failure notice with **Try again**. (R12, R13.1,
  R13.4, R15.2, R16, R17)
- [x] 18. `test/publish-review.test.ts`; the existing tests still pass. (R19)
- [x] 19. README "Publish to Confluence": the dialog first, the file and `bin/publish.mjs` for scripts
  and CI; a lesson; rebuild the extension as 0.1.84 (a new dialog and server routes). (R11.2)
- [ ] 20. Try the dialog once against a real Confluence space with the user, with task 8.
