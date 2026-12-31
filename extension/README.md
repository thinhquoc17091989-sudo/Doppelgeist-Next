# DoppelGeist

**One window for all your projects. No more opening a VS Code window for each.**

See every AI session, answer the ones waiting for you, and keep each project’s architecture up to
date as you build.

## 💬 Sessions: manage every project from here

- Stop switching between VS Code windows. Your projects’ Claude Code sessions sit side by side, three
  to a page, up to twelve.
- See which one is working and which one is waiting for you. A session you start here names itself in
  a few words.
- Continue a closed session, or start a new one in any project, right from this window.
- **Colour your own names.** Signals, variables or any other names can have a colour for each
  kind in replies. Type `/name-colors` in a chat, say where the names are, and send: your AI writes
  `.doppel/colors.json` in that project. Commit it to share it, or delete it to turn colouring off.
- Type **@** in a chat to find a file of the project and put it in your message. **`*`** stands for
  anything, as in `@*.md`, and one row takes every file that fits.
- Tick **Start every new session in Auto** under a chat, and new ones no longer ask before each
  command and file change. It is off until you tick it.
- When a task is finished, answer **Does it work?** with one click.
- **Pin** an answer, a table or a file in a chat, and jump back to it from the 📌 list.
- On full screen, keep your notes beside the chat, with tabs for the documents and diagrams it made.

![Sessions of three different projects side by side, each with its own message box](https://raw.githubusercontent.com/thinhquoc17091989-sudo/Doppelgeist-Next/v0.3.15/docs/images/marketplace/sessions.jpg)

Sessions you start here run inside the one VS Code window DoppelGeist was opened from, so keep it
open. For a session already open in another VS Code window, you choose: close it there and send from
here, or copy your message and paste it there.

## 🔥 Camp: let your projects talk to each other

Pick the ghost that starts, the ones it should ask, and your question. It asks them, reads their
answers and tells you what it proposes. You watch them round the camp fire and read along beside it.

- **Your chats stay as they are.** Each ghost speaks from a copy of its latest chat.
- **You stay in charge.** They ask you before they change a file or run a command, and you can stop
  a talk or add something to it at any time.
- **Only those you pick.** What one project answers is shown to the one that leads the talk. Every
  ghost in a talk uses your Claude usage limit.

## ⚔️ Game mode: your real work fights the monsters

- Every project is a ghost. It gains experience only from real work: changed files, passed checks and
  commits.
- A commit lands a **Commit Strike**. Reading gives nothing.
- Earn gold, buy gear and collect trophies. Keep it in a panel under your chat, or close it.

![Three ghosts fighting a golem, with a list of running sessions](https://raw.githubusercontent.com/thinhquoc17091989-sudo/Doppelgeist-Next/v0.3.15/docs/images/marketplace/game.jpg)

![A Commit Strike hitting a monster](https://raw.githubusercontent.com/thinhquoc17091989-sudo/Doppelgeist-Next/v0.3.15/docs/images/marketplace/commit-strike.jpg)

## 📐 Architect mode: see your project’s architecture, and keep it right

- **Scan your project.** Your AI reads the code and draws its architecture for you to check and
  approve.
- **Maintain it as you develop.** When the code moves on, DoppelGeist marks the blocks that changed
  and helps bring the diagram up to date.
- **Review what comes next.** A proposed change appears inside the approved diagram, dashed, to approve
  or reject block by block.
- **Keep working while it draws.** Open Sessions, Backlog or another map while inner diagrams and
  behaviour views are generated: the drawing goes on, and Architecture is as you left it. With Claude
  the drawing session is added to Sessions, and the same one is used the next time.
- **Talk the diagram over.** With Claude, the chat button at the top right of the canvas opens the
  session that drew this map, beside the diagram. Ask about it or ask for a change: what it proposes
  appears in the diagram for you to approve.
- Works with Kiro and Claude Code. GitHub Copilot can be set up too, to read the architecture and
  propose changes; chat and approvals for it are not there yet.
- With another AI, use **DoppelGeist: Map this project with your AI**.

![An approved architecture with the Orders block marked as changed since approval](https://raw.githubusercontent.com/thinhquoc17091989-sudo/Doppelgeist-Next/v0.3.15/docs/images/marketplace/code-changed.jpg)

![A shop diagram with two proposed blocks, Loyalty points and Email receipts](https://raw.githubusercontent.com/thinhquoc17091989-sudo/Doppelgeist-Next/v0.3.15/docs/images/marketplace/proposal.jpg)

## Also included

| | |
| --- | --- |
| **Backlog** | One board for ideas and bugs across all your projects. Start a session on an item with one press, or right-click it to send it to a session you already have. |
| **Requirements** | What each project must do, with its checks, for you to agree to. |
| **Publish** | Send the approved architecture to Confluence. |

## Get started

1. Install DoppelGeist.
2. Click **DoppelGeist** in the status bar. In a project without architecture it opens your ghosts and
   sessions; in one with architecture it opens the review.
3. To add an architecture to a project, run **DoppelGeist: Set up this project**.

## Good to know

- **Your data stays with you.** DoppelGeist reads the session files Claude Code keeps on your computer.
  It does not send them anywhere. Your AI still talks to its own service as usual, and publishing to
  Confluence happens only if you set it up.
- Sessions and Game mode follow **Claude Code** sessions.
- Built and tested on **Windows**.
- Kiro’s hooks need Node.js 22.6 or newer.

## Commands

- **DoppelGeist: Open architecture review** — the review, in a window of its own
- **DoppelGeist: Set up this project for DoppelGeist** — writes the Kiro steering, hooks and MCP
  registration this needs. It never overwrites anything you already have.
- **DoppelGeist: Clean the architecture (start over)…** — removes the design DoppelGeist keeps for this
  project (diagrams and views in `architecture/`, drafts, what `proposals.md` proposes, saved
  arrangements, versions, approval baselines) after a confirmation that lists it. Your code, the
  setup in `.kiro` and the review's look are kept.
- **DoppelGeist: Map this project with your AI** — without Kiro: a guide and a one-line prompt
  for the AI you use, which writes a first architecture for you to review and approve
- **DoppelGeist: Open architecture review in browser**
- **DoppelGeist: Stop the review server**

There is also a **DoppelGeist** item in the status bar. In a project with architecture it opens the
review; in any other it opens your ghosts, the page with all your AI sessions.

## Where it opens

By default, a window of its own: Edge or Chrome in app mode, so there are no tabs, no
address bar, and no risk of the review becoming the fourteenth tab of a browser already
full of other work. `doppel.openIn` can put it in an editor tab or an ordinary browser tab
instead.

`doppel.windowMode` sets how that window opens (Windows): `window` (the default: the place and
size you last left it at, maximized or not, kept within that screen; 1920 × 1080 and centred the
first time) or `fullscreen` (nothing else showing; F11 leaves it).

It opens in your own Edge profile on purpose. A separate profile would be cleaner, but Edge
signs every new profile in to your Windows work account by itself and answers with a "we are
now syncing your browsing data" dialog, and no flag turns that off.

## Setting a project up

Architecture is a choice for each project. Installing the extension does not touch any project, and
opening one without architecture asks nothing. When you want it, run **DoppelGeist: Set up this
project**: it writes Kiro's steering, hooks and MCP server into the project, and never overwrites a
file that already exists.

Once it is set up Kiro proposes an architecture before it writes code, a proposal opens the
review by itself, and a drift check runs before each prompt. If you upgrade the extension, the
paths in an existing setup are repointed at the new version automatically.

## Without Kiro

DoppelGeist also runs in VS Code, Cursor or any editor built on VS Code. For a first architecture:

1. Install the extension.
2. Run **DoppelGeist: Map this project with your AI**. It writes a guide to
   `.doppel/ai/map-architecture.md` and copies a one-line prompt.
3. Paste the prompt into the AI you use (Copilot, Claude Code, Cursor or Codex; it has to be able
   to read the project's files). The AI writes `proposals.md`, and the review opens with the map.
4. Check the map and **Approve** it.

Review, approve, the "Code changed since approved" card, export and publish to Confluence work
without Kiro. These need Kiro: the drift check before every prompt, design proposals without
asking, Ghost sketches and code generation.

## What it needs

The review itself needs nothing: the server runs inside the IDE's own Node runtime. Kiro's hooks
and the drift MCP server are started by Kiro as `node`, so **Node 22.6 or newer has to be on
your PATH** for those.
