# Requirements

<!-- doppelgeist:requirements
What this project must do. A person agrees to every requirement. When you are an AI working here:
- Never change the words of a requirement or its checks, and never remove one. To change the words, add two lines
  to it: "- Proposed: <all the new words>" and "- Because: <why, in one sentence>". The person decides.
- A new requirement gets the next free number and the line "- State: draft". Only the person takes that line away.
- Tick a check only when a test for it exists and passes, and name the test: "- [x] <check> (`test/file.ts`)".
- Keep "- Block:" (the part of the architecture) and "- Code:" (the files, each in backticks) up to date.
- Write questions for the person as "- Open: <question>". Use plain words: one sentence says what it must do.
The form of one:
  ## Paying
  What a ride costs, and when.
  ### R1 Late return
  A bike that comes back up to 10 minutes late costs nothing extra.
  - State: draft
  - [ ] 9 minutes late costs nothing
  - Block: Price rules
  - Code: `prices/late.ts`
-->

## Review and approve the design
The AI proposes, a person decides, and the approved design is plain text in the project.

### R1 Show proposals
Kiro proposes an architecture as Mermaid, and proposed, modified and removed blocks are shown inside the approved diagram.

- State: draft
- [x] A proposal drawn over an approved diagram keeps every approved block it does not mention (`test/overlay.test.ts`)
- [x] A block the proposal changes is marked as modified (`test/overlay.test.ts`)
- [x] A block the proposal marks removed is dropped only when that is approved (`test/removed.test.ts`)
- [ ] On screen a proposed block is dashed, a changed one amber and a removed one faded
- Block: Review
- Code: `src/core/review.ts`, `src/ui/render.ts`, `src/ui/style.css`

### R2 Inspect and edit a design
A reviewer can inspect, describe, move, add and remove blocks and links in the browser, offline.

- State: draft
- [x] A block can be described, renamed and rejected, and its links follow (`test/review.test.ts`)
- [x] A block or link the reviewer adds stays proposed until approved (`test/ghost.test.ts`)
- [ ] The review page works with the network switched off
- Block: ReviewPage
- Code: `src/core/review.ts`, `src/core/ghost.ts`, `src/ui/render.ts`

### R3 Approve into text files
Approve writes the diagram to architecture/ as Markdown with a Mermaid flowchart and an attributes table.

- State: draft
- [x] An approved diagram is written into architecture/, in the folder its level implies (`test/extension-proposal.test.ts`)
- [x] A diagram printed and read again is the same, with its groups (`test/mermaid.test.ts`)
- [x] Approving one diagram leaves the other proposals waiting (`test/extension-proposal.test.ts`)
- Block: ReviewServer
- Code: `dev/api-plugin.mjs`, `src/core/mermaid.ts`
- Open: `.kiro/specs/architecture-review-loop` still says approvals are written as `.puml`; is that spec out of date?

### R4 Keep large designs readable
Large designs are split into levels and arranged readably (subsystem frames, buses, zoom, automatic layout).

- State: draft
- [x] A design over the block limit is told to split into levels (`test/limits.test.ts`)
- [x] Each subsystem gets one named frame, and zooming keeps the same centre (`test/render.test.ts`)
- [x] Automatic layout places every block and draws the same diagram the same way every time (`test/auto.test.ts`)
- Block: LayoutEngine
- Code: `src/core/limits.ts`, `src/core/auto.ts`, `src/core/layout.ts`, `src/core/elk.ts`

### R9 Show how a block behaves
A block can be opened into the blocks inside it, or into state machines, sequences and activity flows of its code.

- State: draft
- [x] A block with several modules opens into a component diagram, and a single module into behaviour views (`test/inner-kind.test.ts`)
- [x] State machines and sequences are drawn with every state, message and label (`test/render-dynamic.test.ts`)
- [x] A step that names its line of code is found there (`test/code-anchor.test.ts`)
- Block: ReviewPage
- Code: `src/core/inner.ts`, `src/core/state.ts`, `src/core/sequence.ts`, `src/core/activity.ts`, `src/ui/render-dynamic.ts`

### R10 Sketch a design with help
A person can start a design from a one-line brief or by hand, with suggestions for the next blocks.

- State: draft
- [x] A sketch from a brief asks for numbered requirements, each served by a block (`test/ghost-request.test.ts`)
- [x] A suggested block changes nothing until the person keeps it (`test/ghost.test.ts`)
- [x] Kiro is asked again only when enough has changed (`test/ghost.test.ts`)
- Block: ReviewPage
- Code: `src/core/ghost.ts`, `src/core/packs.ts`, `src/ui/ghost.ts`, `bin/ghost-request.mjs`
- Open: The README calls this "Draw mode" and "Ghost mode"; which name do users see, now that "ghost" also means a tool on the ghosts page?

### R20 Show what the system runs on
The design also says where the blocks run and with which technology, and a person approves that too.

- State: draft
- [x] Each box of the platform is read with its technology and what it holds (`test/platform.test.ts`)
- [x] A change the reviewer makes waits for approval and remembers what it was (`test/platform.test.ts`)
- [x] A block follows its subsystem's box unless a box names it (`test/platform.test.ts`)
- Block: DiagramModel
- Code: `src/core/platform.ts`

## Keep code and design together
The code is built from the approved design, and a difference between the two is noticed.

### R5 Generate traced code
Code and tests generated per approved block carry @doppel markers and are recorded in trace.json with their requirements.

- State: draft
- [x] Asking for code sends one request for the chosen approved blocks (`test/generate-handoff.test.ts`)
- [x] Recording a block says when its code or test is not marked (`test/generate-handoff.test.ts`)
- [x] trace.json lists can be filtered by requirement (`test/mcp-server.test.ts`)
- Block: KiroIntegration
- Code: `src/core/trace.ts`, `mcp/update-trace.mjs`, `bin/cli-bridge.mjs`

### R6 Report drift
Drift (code without a block, a block without code, stale blocks, changed code) is reported to the person and to Kiro through the check_drift tool.

- State: draft
- [x] check_drift reports the drift of the project it was pointed at (`test/mcp-server.test.ts`)
- [x] Code changed since approval is named per block, even when the file keeps its size (`test/codemap.test.ts`)
- [x] A new use between blocks that no diagram draws is reported (`test/codemap.test.ts`)
- [x] The commits behind each changed block are listed, with who and why (`test/commits.test.ts`)
- Block: DriftTrace
- Code: `src/core/codemap.ts`, `src/core/trace.ts`, `mcp/check-drift.mjs`, `dev/commits.mjs`

### R11 Go from design to code and back
A person can jump from a block or requirement to its code, from a file to its block, and share that place as a link.

- State: draft
- [x] A block or requirement is located in its own files, and a guess is labelled as one (`test/locate.test.ts`)
- [x] A link is checked and opens the place in the reader's own copy (`test/open-link.test.ts`)
- [x] Someone without a copy is sent to the file on the web (`test/open-link.test.ts`)
- Block: Extension
- Code: `src/core/locate.ts`, `extension/open-link.js`

## History
What changed in the design, why, and who approved it.

### R8 Compare versions
Design history and a baseline are kept so any version can be compared with another.

- State: draft
- [x] Each diagram keeps its own versions, and an earlier one can be put back (`test/history.test.ts`)
- [x] A comparison says which requirements were reworded, added or dropped (`test/compare.test.ts`)
- [x] A comparison lists the code changed between the two versions (`test/commits.test.ts`)
- [x] Each version and each baseline is its own file, so approvals on two branches do not collide (`test/team-files.test.ts`)
- Block: ReviewServer
- Code: `dev/history.mjs`, `src/core/compare.ts`, `src/core/changes.ts`

## Set up a project
Doppelgeist goes into a project only when a person asks, with or without Kiro.

### R7 Install into a project and editor
Doppel installs into any project (steering, hooks, MCP registration, CLI agent) and into VS Code or Kiro as an extension.

- State: draft
- [x] Setup merges into what is there and never overwrites the person's own steering (`test/init.test.ts`)
- [x] A project without architecture is asked nothing (`test/extension-quiet.test.ts`)
- [x] Cleaning removes the design and keeps the code, the setup and the look (`test/clean-architecture.test.ts`)
- [ ] The packed vsix installs and opens the review in VS Code and in Kiro
- Block: Setup
- Code: `bin/init.mjs`, `bin/clean-architecture.mjs`, `extension/extension.js`, `extension/setup.js`
- Open: The words say "Doppel"; should they say "Doppelgeist"?

### R12 Work with any AI
Without Kiro, a person can have the AI they already use map the project, then review and approve the map.

- State: draft
- [x] The guide is written into the project and the prompt names it (`test/extension-any-ai.test.ts`)
- [x] The guide's example is read as blocks with code and requirements (`test/extension-any-ai.test.ts`)
- [ ] A map written by another AI (Copilot, Claude Code, Cursor, Codex) opens and can be approved
- Block: Extension
- Code: `extension/any-ai.js`, `extension/map-architecture.md`

## Share the design
Other tools and people can use the approved design without running Doppelgeist.

### R13 Export the approved design
Each approved view is exported as a self-contained picture and text, with one machine-readable model of the whole design.

- State: draft
- [x] The model lists only approved blocks and matches its published schema (`test/export-model.test.ts`)
- [x] An unsafe picture, or a view that is not approved, is refused (`test/export-publish.test.ts`)
- [x] The same design gives the same files (`test/export-svg.test.ts`)
- Code: `src/core/export-model.ts`, `src/core/export-svg.ts`, `dev/export.mjs`
- Open: Should export keep its own requirements in `.kiro/specs/architecture-export` (numbered R1 onwards, clashing with these), or move under this one?

### R14 Publish to Confluence
A person can publish the export to Confluence with their own login, and see what would change first.

- State: draft
- [x] A preview lists each page as new, changed or unchanged and sends nothing (`test/publish-review.test.ts`)
- [x] Publishing stops when the login is missing or answers from another site (`test/export-publish.test.ts`)
- [x] A token or password is never shown (`test/export-publish.test.ts`)
- [ ] A real publish makes the pages in a Confluence space
- Code: `publish/confluence.mjs`, `publish/settings.mjs`, `bin/publish.mjs`

## Work with AI sessions
One place for every AI session on this computer and the work waiting for it.

### R15 See all sessions
A person sees every tool they use Claude Code in, which sessions need them, and can jump to one.

- State: draft
- [x] There is one ghost per folder, with how many of its sessions wait (`test/sessions.test.ts`)
- [x] Going to a session brings its window to the front and opens it (`test/ghosts.test.ts`)
- [x] A finished session can be let rest, and a ghost renamed, restyled or hidden (`test/ghosts.test.ts`)
- [x] A start opens where the person left off (`test/ghosts.test.ts`)
- Code: `dev/sessions.mjs`, `dev/ghosts.mjs`, `src/ghosts/main.ts`
- Open: The sessions, backlog, requirements and Hunt pages are in no diagram in `architecture/`; which blocks should they be?

### R16 Watch and chat with sessions
A person can follow several sessions side by side and send them messages and pictures without leaving the window.

- State: draft
- [x] A new or closed session can be chatted with, and one open elsewhere is never touched (`test/chat.test.ts`)
- [x] Every command waits for the person unless they chose Auto for that session (`test/chat.test.ts`)
- [x] Mockups and pictures a session made are shown in a sandbox (`test/outputs.test.ts`)
- Code: `dev/chat.mjs`, `dev/outputs.mjs`, `src/ghosts/watch.ts`, `src/ghosts/chat.ts`

### R17 Keep a backlog
A person keeps ideas and tasks for every tool on one board and starts a session on any of them.

- State: draft
- [x] A session started on an item gets its background and pictures, and the item follows it (`test/backlog.test.ts`)
- [x] A session can save items from a chat (`test/backlog.test.ts`)
- [x] A finished session leaves its item to be checked, not done (`test/backlog.test.ts`)
- Code: `dev/backlog.mjs`, `dev/board.mjs`, `mcp/backlog.mjs`, `src/ghosts/backlog.ts`

### R18 Keep a project's requirements
A person agrees to what a project must do, one requirement at a time, and can have a session build or test it.

- State: draft
- [x] Words a session rewrites or removes are shown to the person, who can put them back (`test/requirements.test.ts`)
- [x] A draft cannot be built, and one with an open question cannot be agreed (`test/requirements.test.ts`)
- [x] A requirement given to a session is sent with its words and checks (`test/requirements.test.ts`)
- Code: `dev/requirements.mjs`, `dev/req-page.mjs`, `src/ghosts/requirements.ts`
- Open: This page is not committed yet and not in the README; is it part of the project now?

### R19 Play the Hunt
A tool's ghost grows from real work in its sessions and fights monsters, on the ghosts page and under the chat.

- State: draft
- [x] A change, a passed check and a commit count, and reading does not (`test/hunt.test.ts`)
- [x] Work done before the first look does not count (`test/hunt.test.ts`)
- [x] The strip under a chat takes its room only from the chat above it (`test/extension-hunt.test.ts`)
- [x] A quest is worn down by work but finished only by the person (`test/quest.test.ts`)
- Code: `dev/hunt.mjs`, `src/ghosts/hunt/rules.ts`, `src/ghosts/hunt/view.ts`, `extension/hunt.js`
- Open: Is the Hunt something the project must do, or an extra that needs no requirement?
