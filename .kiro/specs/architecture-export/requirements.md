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

## Out of scope
Rendering in the other tool; marking risk (Phase Advisor's job); a hosted service; editing the
architecture from the exported files; links from blocks to code finer than a file.
