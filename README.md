# Doppelgeist for Kiro

**Kiro writes the code. Doppelgeist keeps the architecture true to it.**

![Doppelgeist on a ticket-holds system: the architecture and the requirements a block serves, then Compare between two versions: the report, the diagrams side by side with what changed, and the state machine and sequence each block's code is drawn as](docs/images/doppel.gif)

Doppelgeist is a Kiro extension that turns architecture into something you review, approve and keep:
a living diagram of your system that Kiro proposes, you approve block by block, and Doppelgeist keeps
in step with the code afterwards. It is for teams building with an AI agent, where code now
arrives faster than anyone can review the design behind it.

- **Review a design, not a wall of text.** Kiro's proposals appear inside the diagram they
  change: new blocks dashed, changed ones amber, removed ones faded. Approve or reject each block.
- **Know when the code drifts.** Doppelgeist fingerprints the code of every approved block. When the
  code changes without the design (a teammate, a plain Kiro session, a hotfix), Doppelgeist shows
  which blocks moved and asks Kiro to bring the diagrams up to date.
- **See what changed, and why.** Compare any two versions of the design: requirements word by
  word, which block serves each, what each diagram changed, how the version came about and who
  approved it.

Doppelgeist was built for Kiroween 2026, with Kiro. The entry as submitted stays in
[KiroweenDoppel](https://github.com/thinhquoc17091989-sudo/KiroweenDoppel). This repository,
Doppelgeist-Next, is where the work goes on: exporting the approved architecture and publishing it
to Confluence, so other tools can use it.

### Works with Phase Advisor

[Phase Advisor](https://github.com/thinhquoc17091989-sudo/PhaseAdviser) is a Forge app for Jira
and Confluence that pins lessons learnt to the parts of the architecture they are about. When a
new change request touches those parts, the lessons show up in the Jira ticket, without anyone
searching for them. Doppelgeist publishes the architecture Phase Advisor reads (see
[Publish to Confluence](#publish-to-confluence)) and keeps it in step with the code, so the parts
the lessons point to stay the parts that are in the code today.

## How Doppelgeist uses Kiro

Doppelgeist is built on Kiro's own features. Setting up a project ("Doppelgeist: Set up this project")
writes these into its `.kiro/`, and this repository's own [`.kiro/`](.kiro) is what Doppelgeist was
developed with.

| Kiro feature | What Doppelgeist does with it |
|---|---|
| **Steering** ([`.kiro/steering/architecture.md`](.kiro/steering/architecture.md)) | Teaches Kiro to propose architecture as Mermaid diagrams Doppelgeist can review: subsystems, shared blocks and who uses them, requirements per block, the code each block maps to, and how to bring a diagram up to date from the code. |
| **Hooks in the Kiro IDE** ([`.kiro/hooks/`](.kiro/hooks)) | Check that the design and the code still match before every prompt; open the review when Kiro writes a proposal; ask Kiro to propose the architecture of a spec design it just wrote; generate code and tests for an approved diagram. |
| **Hooks in the Kiro CLI** ([`.kiro/agents/doppel.json`](.kiro/agents/doppel.json)) | The same design-and-code check before every prompt, the review opened when Kiro writes a proposal, and, when Kiro's turn ends, Doppelgeist told that its request arrived and that Kiro is done. Added to any CLI agent with **Doppelgeist: Add hooks to a Kiro CLI agent…**. |
| **MCP server** ([`mcp/server.mjs`](mcp/server.mjs)) | Gives Kiro `publish_proposal` (checks a draft and hands it to the reviewer with its reason), `check_drift`, `check_diagrams` and `list_trace`. |
| **Specs** ([`.kiro/specs/`](.kiro/specs)) | A spec's design becomes a diagram to review. Doppelgeist's own review loop was planned as a Kiro spec. |
| **Custom agent** ([`.kiro/agents/doppel.json`](.kiro/agents/doppel.json)) | Kiro's default agent plus Doppelgeist: a drift report before every prompt, and the review opens when Kiro proposes. |
| **Kiro CLI** | Draw mode sketches a diagram from a brief, "Ask Kiro to update the diagram" sends the code changes, and Generate asks for code. Each request is typed into a Kiro CLI you can watch. |
| **Kiro IDE extension** | The review lives inside Kiro: open it from the command palette, jump from a diagram to the line of code, and from a file to its block. |

### And Claude Code

The same works with Claude Code, beside Kiro or instead of it. Choose it under **Set up this project**, or beside
"Goes to" on the review page. Kiro's files stay as they are.

| For Kiro | For Claude Code |
|---|---|
| Steering | A short rule in `.claude/rules/doppel.md`; the full rules in `.claude/doppel/architecture.md`, read when needed |
| Hooks | `.claude/settings.json`: the drift report before your message, the review when a proposal is written, the end of a turn |
| MCP server | The same server, in `.mcp.json` |
| Requests typed into a Kiro CLI | Each request runs as a Claude session you can follow, answer and stop in Sessions |

What only Kiro has stays with Kiro: specs, and its own agents. From a terminal: `doppel init --claude`.

## What it does

- **Proposals in place.** A change Kiro proposes is drawn inside the approved diagram it
  changes, never in a separate view. Approving writes it to `architecture/` as Mermaid, which
  GitHub and any Mermaid viewer render too.
- **Draw mode.** Draw a new diagram with Kiro sketching it from a one-line brief, or right-click
  a block to have Kiro draw inside it. A block with several modules opens into a component
  diagram; a single module gets its behaviour views instead.
- **Behaviour views.** State machines, sequences and activity flows, laid out for reading.
  Right-click a state, a step or a message to jump to its line of code, which is marked in the
  editor.
- **Code map and drift.** Every file belongs to a block. Doppelgeist notices code that changed since
  approval, new code no block covers, and new uses between blocks that no diagram draws.
- **Compare.** A timeline of the design's versions, each marked as designed first, found in the
  code, or mapped from it, with Kiro's reason and the approver. The report covers requirements
  word by word, blocks, links, and who serves what. Side by side, two versions zoom and move
  together, and changed blocks are filled amber, new ones green. Its Code tab diffs the code
  the two versions stand for (each keeps its git commit), block by block, and says where the
  design and the code moved together, where only the code moved, and where only the design did;
  each file opens its diff inline or side by side in the editor.
- **Traceability.** `trace.json` links each block to the requirements it serves, its code and
  its test, so a requirement can be followed down to a file.
- **Big systems.** Subsystems in frames, blocks everyone uses grouped as shared, fans of links
  drawn as buses, and diagrams that open into the next level down.

## Get started

Doppelgeist is made for [Kiro](https://kiro.dev); its hooks and MCP server need Node.js 22.6 or newer.
Without Kiro, see [Without Kiro](#without-kiro).

1. Download `doppel-<version>.vsix` from this repository's
   [Releases](https://github.com/thinhquoc17091989-sudo/Doppelgeist-Next/releases) (0.2.0 and later,
   with export and publish), or build it
   yourself (below), and install it in Kiro by hand, one of three ways:
   - press **Ctrl+Shift+P** (**Cmd+Shift+P** on macOS), run **Extensions: Install from VSIX…** and
     pick the file;
   - or open the Extensions view, click **⋯** at its top and choose **Install from VSIX…**;
   - or from a terminal: `kiro --install-extension doppel-<version>.vsix`.

   Then reload the window (**Ctrl+Shift+P** → **Developer: Reload Window**).

   The version submitted to Kiroween, 0.1.82, stays in the
   [Releases of KiroweenDoppel](https://github.com/thinhquoc17091989-sudo/KiroweenDoppel/releases).
2. Open your project, press **Ctrl+Shift+P** and run **Doppelgeist: Set up this project**. It writes
   the steering, hooks, MCP server and agent into `.kiro/`, merges into what is already there, and
   never overwrites steering you wrote.
3. Press **Ctrl+Shift+P** and run **Doppelgeist: Open architecture review**. With code and no
   architecture yet, ask Kiro to map it; with neither, start a diagram in Draw mode.

Every Doppelgeist command is in the command palette (**Ctrl+Shift+P**, then type `Doppelgeist`):
open the review (in Kiro or in a browser), set up a project, add hooks to a Kiro CLI agent, show
the current file in the architecture, clean the architecture to start over, and stop the review
server.

To build the extension from source:

```
npm install
npm run build && npm run build:node
node extension/build.mjs
cd extension && npx @vscode/vsce package --no-dependencies
```

Doppelgeist also runs without the IDE: `node bin/doppel.mjs --root path/to/your-project` opens the
review in a browser.

Behind a proxy, Doppelgeist talks to its review server on `127.0.0.1` directly, never through the
proxy. If a Doppelgeist command still says it cannot reach the review server, add
`localhost,127.0.0.1` to `NO_PROXY`.

### Without Kiro

Doppelgeist also runs in VS Code, Cursor or any editor built on VS Code. For a first architecture:

1. Install the extension.
2. Run **Doppelgeist: Map this project with your AI**. It writes a guide to
   `.doppel/ai/map-architecture.md` and copies a one-line prompt.
3. Paste the prompt into the AI you use (Copilot, Claude Code, Cursor or Codex; it has to be able
   to read the project's files). The AI writes `proposals.md`, and the review opens with the map.
4. Check the map and **Approve** it.

Review, approve, the "Code changed since approved" card, export and publish to Confluence work
without Kiro. These need Kiro: the drift check before every prompt, design proposals without
asking, Ghost sketches and code generation. Doppelgeist says this once, the first time it starts
outside Kiro.

## See all your AI sessions

**Doppelgeist: Open ghosts (all your AI sessions)**, or a click on the Doppelgeist name in the review, shows every folder you use Claude Code in as one ghost on a race track. A ghost stands where its running session is: reading, building or testing. It carries an orange sign when another of its sessions needs you, and stands at the finish line when nothing runs and one does. The panel on the right lists all ghosts by what runs, what needs you and what rests; click one for its sessions. **Hide this tool** there takes a tool you do not want to follow off the track; **Hidden** under all ghosts brings it back.

- **Needs you:** a session asked a question, or finished its turn. The button at the top goes through them one by one.
- **Go to this session** brings that folder's VS Code window to the front and opens the session there. You answer in Claude Code, not on this page.
- **Let it rest** stops a finished session from asking for you until it does something new.
- **Edit** changes a ghost's name or look, or hides it. This is saved in `~/.doppelgeist/ghosts.json`.

**Watch and chat.** **Watch** opens a window with three sessions side by side, from one tool or several (open more, up to twelve, and turn the page with the arrows at the sides; an orange one means a session there needs you): what runs now, the latest steps with their output, and a message box. Your ghosts are in a row at the top: click one to add or take out its sessions, or to start a new one. **Change** on a session puts another in its place.

- **A closed session, or a new one:** Doppelgeist runs Claude Code itself, in that tool's folder and on your own Claude plan. It asks you in the window before every command and every file change, whatever your own rules allow. Choose **Auto** beside the message box to let that session work on its own: Claude Code's auto mode then checks each step. **Stop** interrupts it. **Move to VS Code** hands the session over.
- **A session open in VS Code:** another program cannot send to it, so your message is copied and the session comes to the front. Paste it there and press Enter.
- A chat runs inside the VS Code window that Doppelgeist was opened from. Closing or reloading that window stops it; the history stays, and you can continue it.

**Pictures.** Paste a picture into the message box with Ctrl+V, or drop it there. A session that runs in this window gets it directly. For one that is open in VS Code it is saved in `~/.doppelgeist/pictures` for a week, and the message you paste there names the file.

**Mockups.** Pages, pictures and PDFs a session showed you or saved as a mockup are cards in its chat, under the message they belong to. Click one to look at it there, **Open in browser**, or **Write about it** to ask for a change. A page runs in a sandbox inside the window; if it needs saved data to work, open it in the browser.

There is nothing to set up. The page reads the files Claude Code already keeps in `~/.claude` (the last seven days) and never changes them; only a chat, through Claude Code itself, adds to them. Doppelgeist sends nothing off your computer; Claude Code talks to Claude as it always does. Claude Code does not document these files, so an update of it can break this page.

### The backlog

**Backlog** on the ghosts page is one board for all your tools: a row for each ghost, and the steps
Ideas, Up next, Working, Check it and Done. Drag an item to move it; drop it on Working, or press
**Start now**, and a session starts on it in that tool's folder. The item follows its session: it is
at work while the session is, and has to be checked when the session has finished. Only you say it is
done.

Most items come out of a chat. Press **Turn on** once on the board, and every session you start from
then on can save there: brainstorm as usual, then say "put these in the backlog" (or press **Save to
backlog** in the session window). Each item arrives as new with its background: why you want it, what
was decided, what was rejected, the files, and for a bug how to make it happen. A session that starts
on it weeks later gets all of that, and is told to check first that it still fits the code.

The items are yours and not the project's: they are kept on your computer, in
`~/.doppelgeist/backlog`. Turning it on adds one tool, `doppelgeist-backlog`, to your own Claude Code
settings; `claude mcp remove --scope user doppelgeist-backlog` takes it out again.

### Architecture, only where you want it

A project works without an architecture, and nobody asks you for one. To add one, press **Set up…** in
a ghost's panel, or **+ Architecture** under its name on the board. A session draws a first map from
the code, you check and approve it, and the project's own page opens from there, whichever project the
page was started from.

## Working as a team

Commit `architecture/` and `.doppel/` (the design's history, the code baselines and the
layouts): the team reviews the same design and compares against the same baseline. Each version
and each baseline is its own file, so approvals on two branches merge without conflicts.
Setup lists each person's own files (caches, the last request, Ghost sketches) in `.gitignore`.

When someone changes the code without Doppelgeist, in any tool and on any machine, Doppelgeist still
finds it after you pull, and git says who and why. The "Code changed since approved" card lists,
per block, the commits since approval that touched it (a merged pull request as one entry, and
what is not committed yet). "Ask Kiro to update the diagram" hands them to Kiro, which answers
with a line per block naming the commits. Compare keeps both, and each hash in Kiro's reason opens
its commit, so a reviewer can check the summary against its source.

## Check drift without opening the page

```
node mcp/check-drift.mjs --root path/to/your-project
```

Kiro gets the same answer from the `check_drift` MCP tool.

## Export the approved architecture for other tools

Another tool can show the same pictures the review shows, and read the design, without running
Doppelgeist. Each time you approve, the views you approved are exported to `.doppel/export/`. You
can also press **⤓ Export** in the review, for one view or all of them.

| File | What it is |
|---|---|
| `<view>.svg` | The view as the review draws it, one per diagram (`shop.svg`, `shop/checkout.svg`, …). |
| `<view>.mmd` | The view's Mermaid text. |
| `model.json` | The whole approved design: views, blocks, edges, platform, constraints. |

**The SVG.** It is self-contained: styles are written on each element, fonts are system fonts, and
there is no script, event handler, `foreignObject` or link outside the file. Every block's group
carries `data-block="<id>"`, the id used in `architecture/*.md` and `trace.json`. Every pill from
the level above carries `data-context="<id>"`, and every line `data-edge="<from>-><to>"` with its
verb as text. Lettered connectors (A … A) are named in a legend inside the picture, so it reads
without the review's side panel. Labels are plain SVG text (`data-labels="text"`), and every edge
label is shown, as **All labels** shows them. The background is light by default; choose **Dark** in
the Export dialog for the dark one. The same approved design, layout files and Doppelgeist
version give the same bytes.

**Proposals.** An export holds only what is approved. A view with open proposals is exported as
approved, without them; in the Export dialog you can choose to skip such a view instead, until its
proposals are decided.

**`model.json`** (schema: [`docs/schema/architecture-model.v1.json`](docs/schema/architecture-model.v1.json),
`"schemaVersion": 1`) has, per block: id, name, view, type (`component`, `interface`, `ui`,
`store`, `queue` or `external`), its own type words, `role` (`internal` or `external`), the view it
opens into, the platform boxes it runs on, its requirements with their text, its code and test
files, and where it is drawn in its view's SVG. Edges have their verb and how they are drawn (`line`,
`bus`, `connector` or `stub`). Platform boxes (runtimes, hosts, stores) and the platform's rules
(as constraints) are listed apart. Each view says who approved it, when, and at which commit. A
block links to code **at file level only**: which files, not which functions or lines.

### Publish to Confluence

Publishing is separate from export and optional. It sends the export to one Confluence page per
project, holding a short summary and `model.json`, and one page under it per view, with its blocks,
its edges with their verbs, its SVG and its Mermaid. Each publish is a new version of each page.
It uses the [twg CLI](https://developer.atlassian.com/cloud/twg-cli/getting-started/installation/)
and your own twg login: install twg and run `twg login` in a terminal first. Doppelgeist never
logs in for you, and never asks for, shows or stores a token or a password.

**From the review.** Press **⇪ Publish**. The first time, it opens **Publish settings**:

- **Where to publish**: paste the link of the Confluence space from the browser's address bar, or the
  link of a page in it to publish under; the line below the field shows the site, space and page it read;
- the **Jira project**, the key in your issue numbers (ECU for ECU-12): Phase Advisor finds the pages
  by it, in any space; and the page title;
- **Publish after every approval**, off by default; under **More**, the label the pages are found by.

**Check connection** makes one read of the space and says whether twg is installed, logged in to
that site, and can read the space. **Preview** lists the pages a publish would write, each new,
changed or unchanged since the last publish, and writes them to `.doppel/export/publish-preview/`
without sending anything. **Publish now** exports the approved views, then writes the pages, showing
each with its link and its new version. A view with open proposals follows the Export dialog's
choice: published as approved, or its page skipped until they are decided. The toolbar says when
the project was last published, or that it has not been since the last approval. When publishing
after an approval fails, a notice says why, with **Try again**; the approval stands.

The settings are saved to `.doppel/publish.json`, which you commit with the project. It holds no
secret, only where to publish. Each publish is recorded, per machine, in
`.doppel/publish-log.json` (ignored by git).

**From scripts and CI.** Write `.doppel/publish.json` yourself:

```json
{ "target": "confluence", "auto": false,
  "confluence": { "site": "mycompany.atlassian.net", "space": "PHASE", "parentId": "123456",
                  "title": "Phase Advisor architecture", "label": "phase-advisor-architecture",
                  "jiraProject": "PA" } }
```

and run:

```
node bin/publish.mjs --root path/to/your-project            # publish
node bin/publish.mjs --root path/to/your-project --dry-run  # write the pages to .doppel/export/publish-preview/, send nothing
```

The file is checked the same way the dialog checks it. Publish sends only to `site`; a token,
password or any other key in the file is refused. If twg is missing or not logged in, publish stops
and says so, and the export stays as it is. Until twg can attach images, the SVG is on the page as
text, for another tool to read; it does not show as a picture there.

## Developing Doppelgeist itself

```
npm install
npm test        # the tool's own tests
npm run dev     # the review page against this repository
```

The Node side (CLI, dev server, MCP server) imports a compiled copy of the core from
`dist-node/`, built by `npm run build:node`, because Node will not strip TypeScript types for
files under `node_modules`. Before submitting, see [docs/submitting.md](docs/submitting.md).

`test/fixtures/` holds the Mermaid fixtures the parser tests run against. They describe invented
systems; no real system data is used anywhere.

## Built with

Kiro (IDE, CLI, steering, hooks, MCP, specs, custom agents) · TypeScript · Node.js · Vite ·
Mermaid · ELK (elkjs) · Model Context Protocol SDK · Zod · Vitest and fast-check

## Support the work

Doppelgeist and Phase Advisor are built and maintained by one developer. If they help your team,
you can [sponsor me on GitHub](https://github.com/sponsors/thinhquoc17091989-sudo). Sponsorship
supports development. It does not buy support or guarantee features. Bug reports and ideas are
welcome as [issues](https://github.com/thinhquoc17091989-sudo/Doppelgeist-Next/issues).

## License

[MIT](LICENSE). Kiro is a product of Amazon Web Services. Atlassian, Jira and Confluence are
trademarks of Atlassian. Doppelgeist is not made, endorsed or supported by either company.
