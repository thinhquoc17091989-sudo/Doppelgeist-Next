import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { defineConfig } from 'vite';
import { doppelDevApi } from './dev/api-plugin.mjs';
import { recordPackages } from './extension/notices.mjs';

// Tests call servers on this computer. With NODE_USE_ENV_PROXY such a call goes to the proxy, unless it is named here: Node does not know 127.0.0.*
if (process.env.VITEST) process.env.NO_PROXY = '127.0.0.1,localhost';

export default defineConfig({
  base: './',
  // doppelDevApi only adds dev-server middleware (/api/state, /api/run) for the local dev
  // console (dev/console.html) — it does nothing at build time and ships nothing to dist/.
  // recordPackages lists the npm packages that end up in the bundle, so the extension can
  // ship their notices (extension/notices.mjs). It adds one small JSON file to dist/.
  plugins: [doppelDevApi(process.cwd()), recordPackages('third-party.json')],
  // One project's architecture; the ghosts, every tool on this computer; up to three sessions live; the backlog; the requirements; the Hunt under a chat.
  build: { rollupOptions: { input: ['index.html', 'ghosts.html', 'camp.html', 'watch.html', 'backlog.html', 'requirements.html', 'architecture.html', 'hunt.html', 'stats.html'] } },
  test: {
    include: ['test/**/*.test.ts'],
    // Auto lays a diagram out up to 20 ways and measures each (1-2 s for a dense one), and
    // tests run side by side: the 5 s default failed whole-diagram tests under load only.
    testTimeout: 20_000,
    // A test that approves a design must not earn Wisdom in the person's own game.
    env: { DOPPELGEIST_HUNT: join(tmpdir(), 'doppelgeist-tests', 'hunt.json'), DOPPEL_PAGE_MARK: join(tmpdir(), 'doppelgeist-tests', 'page-open'), DOPPELGEIST_DESIGN: join(tmpdir(), 'doppelgeist-tests', 'design.json') },
  },
});
