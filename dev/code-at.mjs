/**
 * The project's code as it was at a commit (docs/open-code-from-link.md, level 1): which files there
 * were, and their text, for model.json's line data to describe the code a view was approved with.
 * `read` takes every file the caller will need at a commit in one call (one `git cat-file --batch`),
 * and what a commit holds is kept: a commit never changes, so a server keeps one source per project
 * and the next export reads only files it has not read yet. A git process per block made an export of
 * Doppelgeist's own design take four seconds. With no commit, no git, or a commit git does not have,
 * it is the working tree, read afresh after each `fresh()`.
 */
import { onPath } from '../bin/system-program.mjs';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { listFiles } from '../mcp/codemap.mjs';

const SHA = /^[0-9a-f]{7,40}$/i;

export function codeSource(root) {
  const git = (args, input) => spawnSync(onPath('git'), args, { cwd: root, input, encoding: input === undefined ? 'utf8' : 'buffer', windowsHide: true, maxBuffer: 256 * 1024 * 1024 });
  const known = new Map();
  /** Whether git has `commit` here; asked once per commit. */
  const has = (commit) => {
    if (!commit || !SHA.test(commit)) return false;
    if (!known.has(commit)) {
      const r = git(['cat-file', '-e', `${commit}^{commit}`]);
      known.set(commit, !r.error && r.status === 0);
    }
    return known.get(commit);
  };
  const trees = new Map();
  /** commit → path → text (null: not at that commit). */
  const texts = new Map();
  let working = null;
  const workingFiles = () => (working ??= listFiles(root).map((f) => f.path));
  const fromDisk = (paths) => paths.flatMap((p) => { try { return [{ path: p, text: readFileSync(join(root, ...p.split('/')), 'utf8') }]; } catch { return []; } });

  /** The text of each of `paths` at `commit`; null for one the commit does not have. */
  function batch(commit, paths) {
    const got = new Map(paths.map((p) => [p, null]));
    if (!paths.length) return got;
    const r = git(['cat-file', '--batch'], Buffer.from(`${paths.map((p) => `${commit}:${p}`).join('\n')}\n`, 'utf8'));
    if (r.error || r.status !== 0) {
      for (const { path, text } of fromDisk(paths)) got.set(path, text);
      return got;
    }
    // Each answer: "<sha> blob <size>\n<bytes>\n", or "<name> missing\n".
    const buf = r.stdout;
    let at = 0;
    for (const p of paths) {
      const nl = buf.indexOf(10, at);
      if (nl < 0) break;
      const head = buf.subarray(at, nl).toString('utf8');
      at = nl + 1;
      const m = /^[0-9a-f]+ (\w+) (\d+)$/.exec(head);
      if (!m) continue; // missing at that commit
      const size = Number(m[2]);
      if (m[1] === 'blob') got.set(p, buf.subarray(at, at + size).toString('utf8'));
      at += size + 1;
    }
    return got;
  }

  const source = {
    /** Forgets the working tree, which may have changed since: what commits hold is kept. */
    fresh() { working = null; return source; },
    filesAt(commit) {
      if (!has(commit)) return workingFiles();
      if (!trees.has(commit)) {
        const r = git(['ls-tree', '-r', '--name-only', '-z', commit]);
        trees.set(commit, r.status === 0 ? String(r.stdout).split('\0').filter(Boolean) : workingFiles());
      }
      return trees.get(commit);
    },
    read(commit, paths) {
      if (!paths.length) return [];
      if (!has(commit)) return fromDisk(paths);
      if (!texts.has(commit)) texts.set(commit, new Map());
      const got = texts.get(commit);
      const rest = [...new Set(paths)].filter((p) => !got.has(p));
      if (rest.length) for (const [p, t] of batch(commit, rest)) got.set(p, t);
      return paths.filter((p) => typeof got.get(p) === 'string').map((p) => ({ path: p, text: got.get(p) }));
    },
  };
  return source;
}
