/**
 * Publishing from the review server (.kiro/specs/architecture-export, R16, R17, D7): one publish per
 * project at a time, run as a child process (`bin/publish.mjs --progress`), because every twg call is
 * synchronous and may take minutes; in the server's own process it would freeze the review. Each
 * event the child prints is passed to the open pages as `{ type: 'publish', … }`.
 */
import { spawn } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const PUBLISH_BIN = join(dirname(dirname(fileURLToPath(import.meta.url))), 'bin', 'publish.mjs');

/** Runs bin/publish.mjs for `root` and hands on its events; resolves when it ends. */
export function childLaunch(root, { trigger, skip, onEvent }) {
  return new Promise((resolve) => {
    let child;
    let ended = false;
    const end = (e) => { if (!ended) { ended = true; onEvent(e); } resolve(); };
    try {
      child = spawn(process.execPath, [PUBLISH_BIN, '--root', root, '--progress', '--trigger', trigger, ...(skip.length ? ['--skip', skip.join(',')] : [])],
        { cwd: root, windowsHide: true, stdio: ['ignore', 'pipe', 'ignore'] });
    } catch (err) {
      end({ type: 'done', ok: false, trigger, code: 'failed', message: `Publish could not start: ${err && err.message ? err.message : err}. The export is kept.` });
      return;
    }
    let buf = '';
    child.stdout.setEncoding('utf8');
    child.stdout.on('data', (chunk) => {
      buf += chunk;
      let nl;
      while ((nl = buf.indexOf('\n')) >= 0) {
        const line = buf.slice(0, nl).trim();
        buf = buf.slice(nl + 1);
        let e;
        try { e = JSON.parse(line); } catch { continue; } // only our own JSON lines are passed on
        if (e && typeof e === 'object' && typeof e.type === 'string') { if (e.type === 'done') ended = true; onEvent(e); }
      }
    });
    child.on('error', (err) => end({ type: 'done', ok: false, trigger, code: 'failed', message: `Publish could not run: ${err.message}. The export is kept.` }));
    child.on('close', (code) => end({ type: 'done', ok: false, trigger, code: 'failed', message: `Publish stopped without saying why (exit ${code}). The export is kept.` }));
  });
}

/**
 * The project's publish jobs. `emit` sends an event to the open pages; `launch` runs one publish
 * (childLaunch, or a function in tests). `start` says `{ started: true }`, or `{ busy: true }` while one
 * is running.
 */
export function publishJobs({ emit, launch = childLaunch }) {
  let running = false;
  return {
    get running() { return running; },
    start(root, { trigger = 'manual', skip = [] } = {}) {
      if (running) return { busy: true };
      running = true;
      const onEvent = (e) => emit({ ...e, type: 'publish', event: e.type });
      Promise.resolve()
        .then(() => launch(root, { trigger, skip: skip.map(String), onEvent }))
        .catch((err) => onEvent({ type: 'done', ok: false, trigger, code: 'failed', message: `Publish failed: ${err && err.message ? err.message : err}. The export is kept.` }))
        .finally(() => { running = false; emit({ type: 'publish-status' }); });
      return { started: true };
    },
  };
}
