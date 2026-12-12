# Design: export and publish an approved architecture view

## Answers to the open questions
Checked in the code and on Doppelgeist's own design (15 views), 2026-12-10.

| Question | Answer |
|---|---|
| Is the review canvas a single `<svg>`? | Yes: `<svg id="canvas">` in `index.html`, drawn by `render()` in `src/ui/render.ts`. `render()` takes any `SVGSVGElement`; Compare already draws the approved version into a second one (`#canvasApproved`). There is no `<foreignObject>` anywhere in `src/`: every label is already SVG `<text>`. |
| How are stubs drawn today? | Two ways. **Lettered connectors**: on a dense view the layout replaces lines that would cross with a pair of circles, A at one end and A at the other (`core/stubs.ts`, `connectorName`); only the side panel says what A joins ("Review → Kiro integration"). **Buses**: a fan of links across one gap drawn as a trunk with a short stub per peer; those still reach both ends. Doppelgeist's own overview has 6 lettered connectors (three pairs). |
| How large is a typical view SVG? | On the live canvas: 5–28 KB and 64–289 elements per view (median about 15 KB). None carries an inline style: the look comes from 2,065 CSS rules and CSS variables. With styles inlined as attributes an exported view should be about 2–3 times larger, roughly 15–80 KB. |
| Is there an approval event a hook can use? | Not one meant for this. Approving is the page posting `/api/approve` once per view; the server writes `architecture/<view>.md` and records the version (`recordApproved`). The Kiro IDE hook `on-architecture-change` fires on any save of `architecture/*.md`, but it asks Kiro to generate code, and it also fires on hand edits. So export runs in the page right after a successful approval (where rendering exists), and the server runs publish after that export when it is configured to. |

Two more facts that shape the design:
- **Labels.** Since every label is already `<text>`, there is no "html" look to keep. `labels=html`
  would draw exactly what `labels=text` draws. See decision D1.
- **Font metrics.** One routine, `fitText`, cuts platform labels to the room using the browser's
  measured text width. Different fonts would cut differently, which breaks byte-identical output
  across machines. Export cuts by character count instead (the way block labels are already cut).

## Overview
```
review page (src/main.ts)
  approve ok ──► exportViews(changed)  ──┐
  "Export view" / "Export all" ─────────►├─ src/ui/export-svg.ts   draw in a hidden <svg>, clean, serialise
                                         │  src/core/export-model.ts  build model.json (pure)
                                         ▼
                        POST /api/export (dev/api-plugin.mjs)
                          writes .doppel/export/  ──► if publish.auto: spawn bin/publish.mjs (detached)
bin/publish.mjs --target confluence  ──► publish/confluence-twg.mjs ──► twg confluence content create|update
```
Nothing existing is changed except: one call in the approve flow, two menu entries, one route.

## Export SVG (`src/ui/export-svg.ts`)
1. **Draw.** Render the view with `render()` into a hidden `<svg>` attached to the page (it must
   be in the document for computed styles), with: the approved model only (`approvedOnly`, the
   same filter Compare's approved side uses), no selection, no hover, the view's saved layout and
   engine drawing exactly as the review loads them, and a flag that turns off measured text fitting.
2. **Inline styles.** For each element, read the computed value of a fixed list of properties
   and write the ones that differ from SVG defaults as presentation attributes: `fill`,
   `fill-opacity`, `stroke`, `stroke-width`, `stroke-dasharray`, `stroke-linecap`,
   `stroke-linejoin`, `stroke-opacity`, `opacity`, `font-family`, `font-size`, `font-weight`,
   `font-style`, `text-anchor`, `dominant-baseline`, `letter-spacing`. Elements hidden by
   `display:none` or `visibility:hidden` are dropped. Then remove every `class`, `style` and
   internal attribute (`data-sig`, `data-fit`, `data-text`, `data-ends`, `data-nodes`,
   `data-letter`, `data-other`, `tabindex`). Fonts: the stack is replaced with
   `"Segoe UI", Helvetica, Arial, sans-serif` (and the mono one with `Consolas, Menlo, monospace`).
3. **Identify.** On each block group: `data-block`, and `data-detail` when it opens into a view.
   Context pills: `data-context`. Each line: `data-edge="from->to"`, taken from the model's link
   (a line drawn for several links gets one `data-edge` per link, space-separated). The verb is
   already the line's `<text>` label.
4. **Legend.** When the drawing has lettered connectors, a legend is appended below the
   diagram, inside the SVG: one row per pair, `A  Review → Kiro integration · runs agent`.
5. **Frame.** Background rectangle (light by default, dark with `theme=dark`, colours from the
   appearance tokens); `viewBox` from the drawing's bounds plus a 24 px margin; width and height
   from the viewBox. Root attributes: `data-doppelgeist-view`, `data-labels="text"`,
   `data-theme`, `data-schema="1"`.
6. **Determinism.** Numbers are rounded to one decimal; attributes are written in a fixed order;
   marker ids are fixed names (`dg-arrow-approved`, …); serialisation is our own walk of the tree,
   not `outerHTML`, so attribute order and escaping do not depend on the browser.
7. **Safety check before writing.** The serialised text is checked: no `<script`, no `on…=`
   attribute, no `foreignObject`, no `href` other than `#…`, no `url(` other than `url(#…)`. A
   failure stops that view's export with the reason; it is a bug, not a user error.

## Export model (`src/core/export-model.ts`, pure)
Built from: the approved models of every view, `platform.md`, `trace.json`, the code map (files
matched by each block's Code patterns), and the version history (approved by, at, commit). Each
block's position comes from step 1 above, so another tool can draw an overlay even when it shows
the SVG as an image.

```jsonc
{
  "schemaVersion": 1,
  "project": "codegeist-phase-advisor",
  "views": [{ "id": "codegeist-phase-advisor/evidence", "parent": "codegeist-phase-advisor",
              "title": "Evidence", "svg": "codegeist-phase-advisor/evidence.svg",
              "labels": "text", "theme": "light",
              "approved": { "commit": "9e423c6…", "at": "2026-12-09T03:58:00Z", "by": "Thinh Lam" } }],
  "blocks": [{ "id": "run-log", "name": "Run log", "view": "…/run-control",
               "type": "component", "stereotype": "Node.js module that never logs credentials",
               "role": "internal", "detail": null, "runsOn": ["node-runtime"],
               "requirements": [{ "id": "R105", "text": "…" }],
               "code": ["src/run/log.mjs"], "tests": ["test/run-log.test.mjs"],
               "box": { "x": 940, "y": 600, "w": 180, "h": 92 } }],
  "contexts": [{ "id": "operator", "view": "…/run-control", "from": "codegeist-phase-advisor" }],
  "edges": [{ "from": "cli", "to": "run-log", "verb": "step entries", "view": "…/run-control",
              "drawn": "line" }],
  "platform": [{ "id": "node-runtime", "kind": "runtime", "name": "Node.js 22", "runs": ["run-log", "cli"] }],
  "constraints": [{ "id": "C1", "text": "No credentials in logs", "source": "architecture/platform.md" }]
}
```
- `type` is the block's kind: `component | interface | ui | store | queue | external`.
  `role` is `external` for `external`, otherwise `internal`. `stereotype` is the block's own type
  words (`%% type:`), else its kind.
- **Hardware and constraints, as they exist today.** Doppelgeist has no hardware block and no
  constraint block. Hardware and runtimes are the boxes of `platform.md` (`client`, `runtime`,
  `store`, `queue`, `external`, `host`), listed under `platform` with the blocks each runs; a
  block's `runsOn` points back. Constraints are the rules of `platform.md`, under `constraints`.
  Requirements keep their text from the views' requirement tables.
- `code` and `tests` are files, not functions: the files the block's Code patterns match, plus
  the code and test paths `trace.json` records for generated blocks. A file counts as a test when
  it is under a `test/`, `tests/` or `__tests__/` folder or is named `*.test.*`, `*_test.*` or
  `*.spec.*`.
- `drawn` is `line`, `bus` or `connector`, so a reader knows when the SVG shows a letter pair.
- Metadata (`approved` per view) comes from the history; there is no export timestamp, so two
  exports of the same history are identical.
- The schema ships as `docs/schema/architecture-model.v1.json`.

## Server (`dev/api-plugin.mjs`)
`POST /api/export` with `{ views: [{ id, svg }], model }`: checks each view id is an approved
`architecture/…` path and each SVG passes the same safety check, then writes
`.doppel/export/<view id>.svg`, `.doppel/export/model.json` and copies of the views' Mermaid files
as `.doppel/export/<view id>.mmd`. Files are written to a temporary name and renamed, so a reader
never sees half a file. `.doppel/export/` is ignored by git: it is generated. Then, when
`.doppel/publish.json` says `"auto": true`, the server starts `bin/publish.mjs` detached and
returns at once.

## Publish (`bin/publish.mjs`, `publish/<target>.mjs`)
Settings, in `.doppel/publish.json`, committed so a team shares them:
```json
{ "target": "confluence", "auto": false,
  "confluence": { "site": "mycompany.atlassian.net", "space": "PHASE", "parentId": "123456",
                  "title": "Phase Advisor architecture", "label": "phase-advisor-architecture",
                  "jiraProject": "PA" } }
```
A target is a module exporting `publish({ dir, model, settings, log })`. Doppelgeist stays generic:
`bin/publish.mjs` reads the settings, checks `.doppel/export/` exists, and loads
`publish/<target>.mjs`.

**Confluence through twg** (`publish/confluence-twg.mjs`), checked against twg 1.4.5:
1. Find `twg` on the PATH; missing → stop: "twg is not installed. The export is in .doppel/export/."
2. Check the login with a read-only call (`twg confluence space get --key <space>`); an auth
   failure → stop: "twg is not logged in: run twg login, then publish again." Nothing of twg's
   configuration is read; twg is run with the user's environment and its output is not echoed.
3. Find the page by label and title (CQL search). Missing → `content create --content-type page`
   with the label added. Present → read the draft with its snapshot token and
   `content update` the whole body, which makes a new page version.
4. Pages (HTML format), each publish a new version of each:
   - **Parent page** (the label, the settings' title): a short summary (project, Jira project key,
     the views with their approval data and links to their pages), then `model.json` in
     `<pre><code class="language-json">`.
   - **One child page per view** (titled "<title> · <view title>", same label): the view's block
     table (name, type, requirements, code files) and its edges with their verbs, then its SVG in
     `<pre><code class="language-xml">` and its Mermaid in `<pre><code class="language-mermaid">`.
   The Jira app reads the code blocks.
   The site twg is logged in to must be the settings' `site`; any other site is refused, before
   anything is written.
5. **No attachments.** twg 1.4.5 has no command to upload an attachment, so the SVGs travel as
   text in the page body and are not shown as pictures on the Confluence page itself. See D2.
6. Size: one view's page is its SVG (15–80 KB) and Mermaid; the parent holds the model. Both stay
   well under Confluence's body limits.

## Tests
- `test/export-svg.test.ts` (jsdom or a stub DOM, on the sample projects):
  every approved block has `data-block` and its id is a key of `trace.json` when one exists;
  context pills have `data-context`; every link has a `data-edge`; no `<script`, `on…=`,
  `foreignObject`, external `href` or `url(`; proposed, ghost and removed elements never appear;
  `proposals: refuse` exports nothing while proposals are open; the same input twice gives
  byte-identical text; a view with lettered connectors has a legend row per pair.
- `test/export-model.test.ts`: the model validates against the v1 JSON Schema; the same history
  gives an identical model; types and roles map as above; test files are told from code files.
- `test/publish.test.ts`: with a fake `twg` on the PATH: missing twg and failed login stop with
  their messages and leave `.doppel/export/` untouched; the create and update paths call the
  expected commands; nothing that looks like a token reaches stdout.
- The existing 950 tests still pass (R10).

## As built (2026-12-10)
Where the design landed, and what building it found.
- **Files.** `src/core/export-svg.ts` (pure: tree in, file out), `src/ui/export-dom.ts` (reads the drawing and its computed look),
  `src/core/export-model.ts` and `docs/schema/architecture-model.v1.json`, `dev/export.mjs` and the
  `/api/export` route, `bin/publish.mjs`, `publish/settings.mjs`, `publish/confluence.mjs` and
  `publish/confluence-pages.mjs` (targets live in `publish/`, not `publish/<target>.mjs` beside a separate settings file).
- **Buses** did not say which links they carry; the geometry now records them (`BusShape.ends`) and the
  review writes them on the bus's paths as `data-ends`, so a bus edge gets its `data-edge` too.
- **Every edge label is shown** in the export, as the review's All labels shows them: the review hides
  crowded ones until hover, and a hidden verb is no verb.
- **Label halos** are a stroke drawn under the letters (`paint-order`); without it in the file, labels
  were smudges.
- **Dark** is the review's Kiroween Night, applied the same way, not only a dark background.
- **The server's request reader** decoded each chunk on its own and broke a character split across two
  chunks ("↗" arrived as "��"), so large exports came out different each time. It now joins the bytes
  first. Any large request benefited.
- **Sending.** Views go in batches under the server's 1 MB limit, and a send that meets a connection the
  server has just closed (an idle keep-alive, while the views were drawn) is retried.
- **`>` is not escaped** in attributes, so `data-edge="a->b"` reads as written to a text search.
- **Links to a proposed block** are left out of `model.json` even when the link itself is not marked
  proposed.
- **Measured on Doppelgeist's own design** (15 views, 59 blocks, 192 edges, 50 context pills): every
  block, pill and edge tagged; two exports byte-identical; about 480 KB in all, `model.json` 91 KB.

## Publish from the review (R12–R19, added 2026-12-12)

### Overview
```
review page                                   review server (dev/api-plugin.mjs)
  ⇪ Publish ─► settings dialog ── GET/POST /api/publish/settings ─► publish/settings.mjs (check, write)
            └► Publish dialog
                 Check connection ── POST /api/publish/check ─────► publish/confluence.mjs checkConnection
                 Preview ── export ─ POST /api/publish/preview ───► bin/publish.mjs runPublish --dry-run
                 Publish now ─ export ─ POST /api/publish ────────► publish/job.mjs: child bin/publish.mjs --progress
  toolbar status ◄── GET /api/publish/status                             │ JSON lines
  progress, notice ◄── /api/events {type:'publish'} ◄────────────────────┘ ─► .doppel/publish-log.json
approve ─► POST /api/export (reason approve, auto on) ─► the same job, trigger "approve"
```

### Settings (`publish/settings.mjs`)
- `readPublishSettings(root)` is split: `checkPublishSettings(raw)` holds today's rules, unchanged, and
  `readPublishSettings` reads the file and calls it. Each error also names its field (`site`, `space`,
  `parentId`, `title`, `jiraProject`, `label`, `auto`, or `file` for an unknown key or target), so the
  dialog shows the same message next to the field.
- `savePublishSettings(root, raw)`: normalises the site (a link becomes its host; that is the existing
  `host()`), and the parent (`…/pages/123456/…`, `?pageId=123456` or `123456` becomes `"123456"`; a
  page link whose host is not the site is refused, field `parentId`). Then `checkPublishSettings`, and
  only when it passes, writes `.doppel/publish.json` atomically (temporary name, then rename),
  formatted with two spaces. The server passes on what the page sent, unknown keys included, so the
  rules refuse them rather than the server quietly dropping them.
- `publishDefaults(root)`: title `"<project folder> architecture"`, label `phase-advisor-architecture`,
  `auto: false`.

### Check connection (`publish/confluence.mjs`)
- The probe `publish()` makes first (`twg confluence space get --key <space> --site <site>`) moves into
  `checkConnection(settings, run)`, which `publish()` then calls; there stays one probe.
  `twgRunner`'s two stops get a code (`missing` for ENOENT, `foreign` for a reply from another
  host), and a failed probe is `login` or `space` by the rule `publish()` uses today.
- Result `{ state: 'missing' | 'login' | 'foreign' | 'space' | 'ready', message }`, in R14's words.
  `missing` links to https://developer.atlassian.com/cloud/twg-cli/getting-started/installation/.
- It runs on the saved settings only. When the form has unsaved changes, the button reads **Save and
  check** and saves first, so a check never reaches a site that is not in the file.

### Preview (dry run)
- The page first exports every approved view (as **Export all** does, light, with the proposals
  choice the Export dialog last used, remembered in the page), so the preview and the publish show
  what is approved now. Views it skips for open proposals are sent as `skip`.
- `runPublish(root, { dryRun: true, skip })` writes `.doppel/export/publish-preview/` as today, and
  now also returns the pages: `{ title, view, state: 'new' | 'changed' | 'unchanged' | 'skipped',
  hash }`. `hash` is the SHA-256 of the page body Doppelgeist would send, compared by title against
  the last successful publish in the log. A skipped view's page is not written, and the project
  page's `model.json` still describes every approved view: a skipped view is approved, it only has
  proposals waiting.
- **Open the folder** asks the server to open `.doppel/export/publish-preview/` in the system file
  manager; the path is fixed on the server, never taken from the request.

### Publish now: one job per project (`publish/job.mjs`)
- The server runs `node bin/publish.mjs --root <root> --progress [--skip a,b] --trigger manual|approve`
  as a child process, not in its own process: every twg call is synchronous and may take up to two
  minutes, which would freeze the review. The child prints one JSON line per event; the job relays
  each to the open pages as `/api/events` `{ type: 'publish', … }`:
  `start { pages }`, `page { title, state: 'writing' }`, `page { title, state: 'created' | 'updated',
  id, version, url }`, `done { ok, trigger, message }`.
- A second request while one runs gets 409, "A publish is already running".
- `version` comes from the create or update reply (`version.number`), else from one read-only
  `content get <id>` without its body; which twg 1.4.5 gives is checked in task 14. `url` is built
  from the saved site and the page id (`https://<site>/wiki/pages/viewpage.action?pageId=<id>`), not
  taken from twg's reply.
- After an approval's export with `auto` on, `/api/export` starts this job (trigger `approve`) in
  place of today's detached `bin/publish.mjs`, so a failure reaches the page.

### The publish log (`.doppel/publish-log.json`)
```json
{ "entries": [ { "at": "2026-12-12T07:05:12Z", "trigger": "manual", "ok": true,
                 "site": "mycompany.atlassian.net", "space": "PHASE",
                 "pages": [ { "title": "Phase Advisor architecture", "view": null, "id": "123456", "version": 7, "hash": "…" } ] } ] }
```
Written by `runPublish` for every real publish (the review's and the CLI's), newest last, the last 50
kept. A failed publish is recorded with `ok: false` and the `PublishStop` message as `reason` (already
cleaned by `redact`), and the pages it wrote before stopping. Nothing from twg's reply is kept but
the page id and version. Set-up writes it to the project's `.gitignore`, beside `.doppel/export/`
(D9).

### Status
`GET /api/publish/status` → `{ setUp, auto, running, last, publishedSinceApproval }`. `last` is the
newest log entry (`at`, `ok`, the project page's `version`, `reason`). `publishedSinceApproval` compares
the last successful publish with the newest approval time in the version history (the same `approved.at`
that `model.json` carries). The toolbar shows "Published 12 Dec 14:05, version 7" or "Not published
since the last approval", with the site and space in its tooltip, and nothing while publish is not set
up. It is read when the page opens and after each approval and publish.

### Failure notice
When a `done { ok: false, trigger: 'approve' }` event arrives, the page shows a notice at the bottom
right, not a modal: "Publishing after the approval failed: <reason>. The approval stands." with
**Try again** (starts the job, trigger `manual`) and a close button. It stays until closed or retried.
After a reload, a failed newest log entry gives the same notice once.

### Endpoints (`dev/api-plugin.mjs`)
| Endpoint | Does |
|---|---|
| `GET /api/publish/settings` | `{ settings, error, field, defaults }`; a file that breaks a rule comes back as written, with its message |
| `POST /api/publish/settings` | `savePublishSettings`; `{ ok, settings }` or `{ ok: false, error, field }` |
| `POST /api/publish/check` | `checkConnection` on the saved settings |
| `POST /api/publish/preview` `{ skip }` | dry run; the pages and their states |
| `POST /api/publish` `{ skip }` | starts the job; 409 while one runs |
| `GET /api/publish/status` | as above |
| `POST /api/publish/open-preview` | opens the preview folder |

The local-only rules are the ones every endpoint has: the server listens on 127.0.0.1, and Vite
refuses a request whose Host is not local. The endpoints that write or send (settings, publish,
open-preview) also refuse a request whose `Origin` is not the review's own (D8).

### Page (`src/main.ts`, `index.html`, `src/ui/style.css`)
- `#btnPublish` ("⇪ Publish") after `#btnExport`, and `#publishStatus` beside it.
- `openPublishSettings()`: the form of R13, with its message under the field it concerns, the
  no-secret note under the form, **More** as a `<details>` holding the label, and **Check connection**.
- `openPublishDialog()`: site and space, a **Settings…** link, the proposals choice, **Preview** (the
  page list with new / changed / unchanged / skipped, and **Open the folder**), **Publish now**
  (progress per page, then each page with its link and version). Links open the way the review opens
  any outside link: through the extension in Kiro, a new tab in a browser.

### Tests (`test/publish-review.test.ts`, node, a fake twg runner, no network)
Settings saved and read back, links cut to the host and to the page id; a secret-looking value and an
unknown key refused with their field, nothing written; each Check connection state; preview with and
without a skipped view, and new / changed / unchanged against a log; the job after an approval with
`auto` on, succeeding and failing (the `done` event with `ok: false` and its reason, the log entry);
a reply from another site stops before any page is written; nothing that looks like a token in the log
or the events.

### As built (2026-12-12)
- **Files.** `publish/settings.mjs` (`checkPublishSettings`, `savePublishSettings`, `pageIdOf`,
  `publishDefaults`), `publish/confluence.mjs` (`checkConnection`, `publish` with `onPage` and `skip`,
  `bodyHash`), `publish/confluence-pages.mjs` (`publishPages`, `pageUrl`), `publish/log.mjs`,
  `publish/job.mjs`, `bin/publish.mjs` (`--progress`, `--skip`, `--trigger`), the `/api/publish…`
  routes, and the dialogs, status and notice in `src/main.ts`.
- **Secrets are checked before a link is cut to its host:** cutting `https://me:pw@site/` first would
  hide the password from the check.
- **The `done` event carries the log entry's time,** so a failure notice is shown once per failure,
  whether it arrives as an event or is found in the log when the page opens.
- **The toolbar status** shows a dot (green when published since the last approval, amber when not)
  that stays when a narrow toolbar cuts the text; the whole line is in its tooltip.
- **Not yet checked against twg 1.4.5:** where a create or update reply puts the new version. The
  version is read from `version` or `version.number` anywhere in the reply, else from one
  `content get <id> --detail outline --include-metadata`; task 20 confirms it.
- **Tested** with a fake twg in `test/publish-review.test.ts` (26 tests, a real review server on
  127.0.0.1 among them), and in headless Edge: the settings refusal beside its field, save, check,
  preview, publish with links and versions, the toolbar status, and the notice after a failed
  publish on approval.

## Decisions for publishing from the review (approved 2026-12-12; D6 as proposed)
- **D6 `--yes` on page writes.** The request says Doppelgeist never runs twg "with a consent or yes
  flag". Today's publish passes `-y/--yes` ("Skip confirmation prompt") and `--ack-body-formats` on
  each `content create` and `content update`: without them twg asks a question no one can answer from
  the review, and the write fails. Proposed: never `twg login`, never `twg consent`, and no `--yes` on
  anything Check connection or Preview runs; `--yes` and `--ack-body-formats` only on the page writes
  of a publish the person started (**Publish now**, **Try again**, the CLI) or allowed in advance
  (**Publish after every approval**). Pressing the button is the confirmation. The alternative,
  dropping `--yes` everywhere, means publishing only from a terminal.
- **D7 Publish runs in a child process,** with progress as JSON lines, because twg is synchronous.
- **D8 Origin check** on the endpoints that write or send. The others do not have it; a cross-site
  form post is not stopped by CORS, and these two publish to a company wiki.
- **D9 The log is per machine:** `.doppel/publish-log.json` is ignored by git, like `.doppel/export/`,
  since it changes on every publish and would conflict between people. The pages themselves carry
  the shared truth (their versions).

## Decisions (approved 2026-12-10)
- **D1 Label modes:** text only. Every file records `labels: "text"`; the field stays for a later look.
- **D2 Publishing:** one parent page per project holding a short readable summary and
  `model.json`, and one child page per view by default, holding a readable summary (the view's
  block table, and its edges with their verbs), then its SVG and Mermaid as code blocks. Image
  attachments are added later, when twg can upload them.
- **D3 Proposals:** `omit` by default; `refuse` only for the manual export.
- **D4 Determinism:** byte-identical means the same architecture, the same layout files and the
  same Doppelgeist version; block positions are in `model.json`.
- **D5 Settings:** `.doppel/publish.json`, committed. It holds no secret: only the site, the space
  key, the Jira project key and page titles. Publish refuses any site other than the one it names.
