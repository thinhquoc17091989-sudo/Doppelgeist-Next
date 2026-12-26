# Open the code of a part or a requirement from a link

**Goal:** let someone open the code of an architecture part or a requirement from a link in Jira,
on any machine, even when Doppelgeist has never been started there.

Many projects have code that existed before Doppelgeist mapped it: no `@doppel` markers, only the
file patterns in the code map. Both cases must work, and each result must say how sure it is.

> Do not publish the extension or bump the version without asking first.
> No push to `main`: push work to its own branch.

## Locating code

One shared module (for example `src/core/locate.ts`), used by both the export and the extension, so
both find the same lines.

```
locate(target, files, patterns) → [{ file, from, to, how, at }]
```

- `target`: `{ block }` or `{ block, req }` (a req always belongs to a block)
- `files`: the block's files as `{ path, text }`; `patterns`: the block's code map
- `at`: the text of the first line found (trimmed), so the place can be found again later by
  `findAnchor` even when lines above it move

Try in this order and stop at the first that finds something:

| # | `how` | What it uses |
|---|---|---|
| 1 | `marker` | `@doppel:begin` / `@doppel:end block=<id>` pairs (the whole range); for a req, its `@doppel:req <Rxx>` lines |
| 2 | `anchor` | a `%% at:` line the view already names for this block or step → `findAnchor` |
| 3 | `symbol` | the block's main name(s) from the model (`symbolIn` of the name and labels) → `findDefinition` (preferred = patterns) |
| 4 | `phrase` | for a req: its text → `findPhrase` in the block's files only. This is a guess, and must be labelled as one. |
| 5 | `file` | nothing better: the block's files, whole (`from: 1`) |

Never return a line outside the block's own files. Reuse `findAnchor`, `findDefinition`,
`findPhrase` and `filesOf` from `src/core/codemap.ts`; do not write new matching rules.

## Level 1: line data in the exported model

In `src/core/export-model.ts`, and `dev/export.mjs` if it writes its own `model.json`.

1. Read the files **at the approved commit** of the block's view (`git show <commit>:<path>`); use
   the working tree only when there is no commit.
2. Add optional fields to each block, next to `code` and `tests`:

   ```json
   "where":    [{ "file": "src/dock-network.js", "from": 12, "to": 145,
                  "how": "marker", "at": "export function createDockNetwork(" }],
   "reqWhere": { "R15": [{ "file": "src/dock-network.js", "from": 83, "to": 83,
                  "how": "phrase", "at": "if (dock.freeSlots === 0) {" }] }
   ```

   - A block with code but no markers still gets `where` (symbol or file).
   - A requirement with nothing better than a phrase guess gets `how: "phrase"`; if even that finds
     nothing, leave the requirement out (no fake lines).
3. Deterministic output (sorted by file, then line). Never fail the export because a lookup found
   nothing. Log unbalanced markers as warnings.
4. Tests, on a fixture repo with:
   - (a) marked code;
   - (b) legacy code with no markers, where the block name is a function;
   - (c) a requirement found only by its words;
   - (d) a block where only the file is known;
   - (e) an unbalanced marker.

## Level 2: open the code in the editor from a link

In `extension/extension.js` and `extension/package.json`.

**Link contract** (Phase Advisor builds these from `model.json`):

```
kiro://thinhlamquoc.doppel/open?repo=<https url>&commit=<sha>&block=<id>&req=<Rxx>&file=<path>&line=<n>&at=<line text, url-encoded, ≤200 chars>
vscode://thinhlamquoc.doppel/open?...same...
```

Required: `repo`, plus `block` or `file`.

1. `package.json`: add `onUri` to `activationEvents` (keep `onStartupFinished`), so a link starts the
   editor and activates Doppelgeist on its own. No Doppelgeist server or review page is needed.
2. `activate()`: `vscode.window.registerUriHandler({ handleUri })`.
3. Validate everything; the link is untrusted:
   - path `/open`;
   - `repo`: https on github.com, gitlab.com or bitbucket.org (strip a trailing `/` and `.git`);
   - `commit`: `/^[0-9a-f]{7,40}$/`;
   - `block`: Doppelgeist's id pattern;
   - `req`: `/^R\d+$/`;
   - `file`: relative, no `..`, no leading `/`, no drive letter, no `\`;
   - `line`: a positive integer;
   - `at`: at most 200 characters, used only as text to search for.

   On error: one message, then stop. Never run a command, task or terminal from a link.
4. Find the local clone:
   - a. an open workspace folder whose git remote normalises to `repo` (the built-in `vscode.git`
     API);
   - b. else a remembered clone: a `context.globalState` map `{ repoUrl: [folders] }`, updated
     whenever a workspace with `.doppel` opens; drop folders that no longer exist;
   - c. else ask:
     - **Clone &lt;repo&gt;** (the built-in `git.clone` with the URL; the user picks the folder);
     - **I have it already…** (pick a folder);
     - **Open in browser** (`github.dev/<owner>/<repo>/blob/<commit>/<file>` for GitHub, the
       normal file link otherwise).

     Remember the chosen folder.
5. If the clone is not this window's folder: store `{ request, folder, expires: now + 2 min }` in
   `globalState`, and open the folder in a new window (`vscode.openFolder`, `forceNewWindow`). On
   activation, a pending request for this workspace that has not expired is taken, deleted and
   handled.
6. Open the code, current files first:
   - If the clone has `.doppel` for this block: run `locate()` on the current files (same order as
     the export). Else: `findAnchor(at)` in `file`, then `line`.
   - Open and select the range (one line for anchor, symbol and phrase), revealed in the centre.
   - Tell the user how it was found, in plain words, in the status bar or an info message:

     | `how` | Message |
     |---|---|
     | `marker` | nothing to say |
     | `anchor` / `symbol` | "Found by name; this code has no Doppelgeist marks." |
     | `phrase` | "Best guess from the requirement's words, not marked in code." |
     | `file` | "This part's file; the exact place is not marked." |

   - If HEAD ≠ commit: "This is the code now. The architecture was approved at &lt;short sha&gt;.",
     with the buttons **Show approved version** (read-only, the git extension's
     `toGitUri(uri, commit)`) and **Compare** (`vscode.diff`).
   - If the place is gone from the current files but exists at the commit: say so, and open the
     approved version.
   - If the commit is not in the clone: offer **Fetch** once.
7. Put the handler in its own module (`extension/doppel/open-link.js`), with pure functions for
   parse and validate, normalise repo, choose clone, and the call to `locate()`. Unit-test them
   without VS Code: a valid link, a bad host, traversal, a Windows path, missing parameters, an
   unknown req, marked versus unmarked code.
8. Command **Doppelgeist: Copy link to this part** (editor context menu): builds the same link with
   `vscode.env.uriScheme`, to test the round trip by hand and to learn Kiro's real scheme name.
