import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pageOfMode, waiting } from '../src/ghosts/rail';
import type { Tool } from '../src/ghosts/common';

const tool = (o: Partial<Tool>, check = 0): Tool => ({ key: 'k', name: 'Bike Share', folder: '', look: '', state: 'rest', needs: 0, hidden: false, here: false, sessions: [], project: { arch: 'no', drawing: false, next: 0, ideas: 0, check }, ...o });
const read = (f: string): string => readFileSync(join(__dirname, '..', f), 'utf8');

describe('the bar that every mode has', () => {
  it('leads to each mode, and the backlog keeps to the tool in view', () => {
    expect((['ghosts', 'talk', 'board', 'reqs', 'arch', 'stats'] as const).map((m) => pageOfMode(m))).toEqual(['ghosts.html', 'watch.html', 'backlog.html', 'requirements.html', 'architecture.html', 'stats.html']);
    expect((['ghosts', 'talk', 'board', 'reqs', 'arch'] as const).map((m) => pageOfMode(m, 'c:/a b&c'))).toEqual(['ghosts.html', 'watch.html', 'backlog.html?tool=c%3A%2Fa%20b%26c', 'requirements.html?tool=c%3A%2Fa%20b%26c', 'architecture.html']);
  });
  it('counts what waits for you, without the hidden tools', () => {
    const l = [tool({ needs: 2 }, 1), tool({ needs: 1 }, 3), tool({ needs: 5, hidden: true }, 5)];
    expect([waiting('board', l), waiting('talk', l), waiting('ghosts', l), waiting('arch', l)]).toEqual([4, 3, 0, 0]);
  });
  it('is on every page that is built and packed', () => {
    for (const f of ['ghosts', 'backlog', 'watch', 'requirements', 'architecture', 'stats']) { expect(read(`${f}.html`)).toContain('/src/ghosts/rail.css'); expect(read('vite.config.ts')).toContain(`'${f}.html'`); expect(read('package.json')).toContain(`"${f}.html"`); }
  });
});
