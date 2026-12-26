# DoppelGeist

Review the architecture Kiro proposes, approve it, and keep the code in sync with it.

Kiro proposes a design before writing any code. DoppelGeist draws that proposal over the approved
architecture it changes, so you can see what is new, what moved, and what it is for — and
nothing is generated until you approve it.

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

`doppel.windowMode` sets how that window opens (Windows): `window` (the default: exactly 1920 ×
1080, the size a screen recording wants, centred the first time and then wherever you last left
it, kept within that screen) or `fullscreen` (nothing else showing; F11 leaves it).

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
