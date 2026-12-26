import { createRequire } from 'node:module';
import { describe, expect, it } from 'vitest';

const { toLauncher, VERSIONED } = createRequire(import.meta.url)('../extension/setup.js');
const pkg = createRequire(import.meta.url)('../extension/package.json');

/** The extension's install folder is named after its publisher: setup has to know it, and the earlier one. */
describe('the publisher\'s name', () => {
  it.each([`${pkg.publisher.toLowerCase()}.doppel-0.3.11`, 'doppel.doppel-0.3.10'])('is known in the install folder %s', (folder) => {
    const at = `C:/Users/me/.vscode/extensions/${folder}/doppel/`;
    expect(toLauncher(`node ${at}bin/cli-hook.mjs stop`)).toBe('node .kiro/doppel/run.mjs bin/cli-hook.mjs stop');
    expect(`${at}mcp/server.mjs`.match(VERSIONED)).toEqual([at]);
  });
});
