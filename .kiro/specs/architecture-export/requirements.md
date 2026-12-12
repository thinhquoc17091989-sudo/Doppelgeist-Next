# Requirements: export and publish an approved architecture view

## Introduction
Another tool must show the same architecture picture the Doppelgeist review shows, without
running Doppelgeist. The first one is Phase Advisor, a Jira (Forge) app that marks risky blocks in
red. Doppelgeist therefore exports each approved view as a self-contained SVG, plus one
machine-readable model of the whole design. A separate, optional publish step pushes both to a
Confluence page that the other tool reads: the model for its logic, the SVG for the picture.

Terms: a **view** is one diagram of the design, one level of the breadcrumb
(`codegeist-phase-advisor`, `codegeist-phase-advisor/evidence`, …). A **block** is an element of a
view. A **context node** is a block from the level above, drawn as a pill on the view's edge.

## Requirements

### R1 Export a view as SVG
**User story:** As the maker of another tool, I want each approved view as an SVG that looks like
the review, so I can show the same picture without running Doppelgeist.
1. The system SHALL export one SVG file per view, drawn with the layout the review uses for that view.
2. The SVG SHALL contain approved content only. A proposed, ghost or removed element, and a link
   that is only proposed, SHALL NOT appear in it.
3. WHEN proposals are open for a view, THEN the export SHALL follow the `proposals` option:
   `omit` (default) exports the approved view without them; `refuse` exports nothing for that view
   and says which proposals are open.
4. The SVG SHALL record, on its root element, the label mode and the theme it was made with.

### R2 Self-contained and safe
1. The SVG SHALL carry its styles inline: no stylesheet link, no external font, image or URL.
2. The SVG SHALL NOT contain `<script>`, any `on*` attribute, `href`/`xlink:href` to anything
   outside the file, or `<foreignObject>`.
3. The SVG SHALL name only fonts that need no download (a system font stack).

### R3 Identify blocks and edges
1. Every block's group SHALL carry `data-block="<id>"`, with the id used in `architecture/*.md`
   and in `trace.json`.
2. Every context node SHALL carry `data-context="<id>"` instead.
3. Every edge SHALL carry `data-edge="<from>-><to>"`, with block ids, and its verb as SVG text.
4. A block that opens into a view of its own SHALL also carry `data-detail="<view id>"`.

### R4 Readable on its own
1. WHEN the view draws links as lettered connector pairs (A, B, …), THEN the SVG SHALL include a
   legend inside the drawing that names each pair: letter, from, to and verb.
2. Everything a reader needs to read the picture SHALL be in the SVG; nothing SHALL depend on the
   review's side panel.

### R5 Theme
1. The export SHALL use a light background by default, with the project's block colours.
2. WHEN `theme=dark` is asked for, THEN the SVG SHALL use the review's dark colours.

### R6 Deterministic
1. WHEN the same approved architecture, layout and Doppelgeist version are exported twice, THEN the
   SVG files SHALL be byte-identical.
2. The SVG SHALL contain no time, no random or counter-based id, and no value that depends on the
   machine's fonts.

### R7 When it is exported
1. WHEN the reviewer approves one or more views in the review, THEN the system SHALL export those
   views and update `model.json`, after the approval is written.
2. The review SHALL offer an **Export view** action for the open view and **Export all** for every
   approved view.
3. Export SHALL write through the review server to `.doppel/export/`, with no headless browser.
4. A failed export SHALL NOT undo or block the approval, and SHALL say what failed.

### R8 The model (`model.json`)
**User story:** As the maker of another tool, I want one versioned file that describes every view,
block and edge, so my tool's logic does not parse SVG.
1. The system SHALL write `.doppel/export/model.json` for the project, with `"schemaVersion": 1`.
2. It SHALL list views (id, parent, title, SVG file name, label mode, theme), blocks (id, name,
   type, stereotype, role, view, requirements, code files, test files, position in the view's
   SVG) and edges (from, to, verb, view, how it is drawn).
3. It SHALL say, per view, the commit, the approval time and the approver of the approved version.
4. Types SHALL separate internal parts (component, interface, UI, store, queue) from external
   systems; platform boxes (hardware and runtimes) and constraints SHALL be listed apart from
   blocks.
5. The schema SHALL be published as a JSON Schema file and documented; a change that breaks a
   reader SHALL raise `schemaVersion`.

### R9 Publish (optional, separate from export)
1. The system SHALL provide a publish command that takes what export wrote and sends it to a
   configured target. Confluence, through the `twg` CLI, SHALL be the first target.
2. Publish SHALL NOT run unless it is configured; an optional setting runs it after each export
   that an approval caused.
3. For Confluence, publish SHALL write one parent page per project, labelled
   `phase-advisor-architecture`, titled and keyed to a Jira project as the project's publish
   settings say, holding a short summary and `model.json`; and one child page per view holding a
   readable summary (blocks, and edges with verbs), the view's SVG and its Mermaid text. Each
   publish SHALL create a new version of each page.
4. Publish SHALL use the user's own `twg` login and SHALL NOT read, store or print a token. The
   publish settings SHALL hold no secret, only the site, space key, Jira project key and page titles.
7. Publish SHALL refuse any site other than the one its settings name.
5. WHEN `twg` is missing or not logged in, THEN publish SHALL stop with a message saying which, and
   SHALL leave the export files in place.
6. A new target SHALL be addable without changing export or the Confluence target.

### R10 Nothing else changes
1. The review, drift, trace, hooks, approval and Compare SHALL behave as before; export only reads
   what they produce.

### R11 Documentation
1. The README SHALL say how to export and publish, document `model.json`, the label mode, and that
   a block links to code at file level only, not to functions or lines.
2. Its "Publish to Confluence" section SHALL describe the review's Publish dialog first, and
   `.doppel/publish.json` with `bin/publish.mjs` as the alternative for scripts and CI.

## Publish from the review (added 2026-12-12)
A person sets up and runs publishing from the review, without editing `.doppel/publish.json` by
hand or opening a terminal (except for `twg login`, which stays theirs). The settings rules
(`publish/settings.mjs`), the twg probe and the publish itself (`publish/confluence.mjs`,
`bin/publish.mjs`) are reused as they are; nothing below adds a second copy of a check.

### R12 Publish in the toolbar
1. The toolbar SHALL have a **Publish** button next to **Export**.
2. WHEN publish is not set up for the project (no `.doppel/publish.json`), THEN Publish SHALL open
   **Publish settings**; otherwise it SHALL open the **Publish** dialog, which links to the settings.
3. WHEN `.doppel/publish.json` exists but breaks a rule, THEN Publish SHALL open the settings with
   the file's values and the rule's message.

### R13 Publish settings
**User story:** As a reviewer, I want to say where the architecture is published in a short form,
so I do not have to learn the file's format.
1. The form SHALL ask, in plain words, for: the Confluence site; the space key; the parent page
   (optional); the page title (default "<project> architecture"); the Jira project key (optional,
   "so a Jira app finds the pages"); **Publish after every approval** (`auto`, off by default); and,
   under **More**, the label (default `phase-advisor-architecture`).
2. A pasted link in the site field SHALL be cut to its host. A pasted page link or page id in the
   parent field SHALL become the page id; a page link on a site other than the one in the form SHALL
   be refused.
3. Save SHALL write `.doppel/publish.json` on the server, through the rules `readPublishSettings`
   applies, and SHALL show the message those rules give next to the field it concerns. An unknown
   key or a value that looks like a secret SHALL be refused, with nothing written.
4. Under the form the dialog SHALL say that the file is committed with the project and holds no
   secret: publishing uses the person's own twg login.

### R14 Check connection
1. **Check connection** SHALL run only the read-only probe, against the saved settings, and SHALL
   say exactly one of:
   - twg is not installed, with a link to the twg install page;
   - twg is not logged in to <site>: run `twg login` in a terminal, then check again;
   - twg answered from another site: nothing was sent;
   - the space cannot be read (with twg's first line, tokens removed);
   - ready: <site>, space <key>.
2. Doppelgeist SHALL NOT run `twg login` or `twg consent`, SHALL NOT ask for, show or store a token
   or a password, and SHALL NOT send anything to a site other than the saved one. (For `--yes` on
   page writes, see design D6.)

### R15 Preview
1. **Preview** SHALL be the dry run: it SHALL list the pages a publish would write (the project page
   with `model.json`, one page per view) and, per page, whether it is new, changed or unchanged
   since the last publish.
2. It SHALL offer to open `.doppel/export/publish-preview/`.
3. A view with open proposals SHALL follow the Export dialog's choice: exported as approved, or
   skipped; a skipped view SHALL be listed as skipped, with its open proposals counted.

### R16 Publish now
1. **Publish now** SHALL run the publish through the review server and SHALL show progress per page,
   then each page with a link and its new version number.
2. WHEN a publish stops, THEN the dialog SHALL give the `PublishStop` message in plain words and
   SHALL say that the export is kept. The export SHALL always be kept.
3. Only one publish SHALL run for a project at a time.

### R17 Status and failure notice
1. WHEN publish is set up, THEN the toolbar SHALL show "Published <date time>, version <n>" (the
   project page's version), or "Not published since the last approval".
2. WHEN `auto` is on and the publish after an approval fails, THEN the review SHALL show a notice
   (not a modal) with the reason and a **Try again** button. The approval SHALL stand.

### R18 Server and the publish log
1. `dev/api-plugin.mjs` SHALL have endpoints to read and save the settings, check the connection,
   preview, publish, and read the status, under the same local-only rules as the other endpoints.
2. Each publish SHALL be recorded in `.doppel/publish-log.json`: time, site, space, and each page
   with its id and version. The log SHALL hold no response body from twg.

### R19 Tests
1. With a fake twg runner and no network, tests SHALL cover: settings saved and read back; a
   secret-looking value and an unknown key refused; each Check connection outcome; preview with and
   without a skipped view; auto publish after an approval, and its failure notice; nothing sent when
   the site differs.

## Out of scope
Rendering in the other tool; marking risk (Phase Advisor's job); a hosted service; editing the
architecture from the exported files; links from blocks to code finer than a file. For publishing
from the review: storing credentials, targets other than Confluence, and showing the SVG as a
picture on the page (twg cannot attach images yet).
