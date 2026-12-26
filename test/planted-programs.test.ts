import { spawnSync, execFileSync } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { isAbsolute, join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
// @ts-expect-error - plain .mjs module, no types, deliberately kept dependency-free
import { CMD, onPath } from '../bin/system-program.mjs';
// @ts-expect-error - the same
import { uncommittedAll } from '../dev/commits.mjs';

/** A project is often somebody else's. A program file in it must never run in place of the one that was meant. */
describe('programs Doppelgeist starts', () => {
  let project: string;
  beforeAll(() => {
    project = mkdtempSync(join(tmpdir(), 'doppel-plant-'));
    const git = (...a: string[]) => execFileSync(onPath('git'), a, { cwd: project, stdio: 'ignore' });
    git('init');
    writeFileSync(join(project, 'a.ts'), 'one\n');
    git('add', '-A');
    git('-c', 'user.name=T', '-c', 'user.email=t@e', 'commit', '-m', 'one');
    writeFileSync(join(project, 'a.ts'), 'two\n');
    if (process.platform === 'win32') copyFileSync(process.execPath, join(project, 'git.exe')); // Stands for a planted one
  });
  afterAll(() => rmSync(project, { recursive: true, force: true }));

  it('runs the real Git in a project that brings its own git.exe', () => {
    expect(spawnSync(onPath('git'), ['--version'], { cwd: project, encoding: 'utf8' }).stdout).toMatch(/^git version/);
    expect([...uncommittedAll(project)]).toContain('a.ts');
  });

  it('never looks in the working folder, and finds nothing rather than search', () => {
    const none = onPath('git', { path: ['.', '', 'tools'].join(process.platform === 'win32' ? ';' : ':') });
    expect(isAbsolute(none)).toBe(true);
    expect(spawnSync(none, ['--version'], { cwd: project }).error).toBeTruthy();
  });

  it.runIf(process.platform === 'win32')('opens a window in a folder whose name has & without running the name', () => {
    const odd = join(project, 'a&hostname&b');
    mkdirSync(odd);
    // As Start Kiro CLI builds it, with node in Kiro's place: it says where it was started
    const r = spawnSync(CMD, ['/c', 'start', 'Kiro CLI - a&hostname&b', '/b', '/wait', process.execPath, '-e', 'console.log(process.cwd())'], { cwd: odd, encoding: 'utf8' });
    expect(r.stdout.trim().split(/\r?\n/)).toHaveLength(1);
    expect(r.stdout.trim().endsWith('a&hostname&b')).toBe(true);
  });

  it('are none of them asked for by name', () => {
    const root = join(__dirname, '..');
    const files = ['bin', 'dev', 'mcp', 'publish', 'extension'].flatMap((d) => readdirSync(join(root, d)).filter((f) => /\.m?js$/.test(f) && f !== 'build.mjs').map((f) => join(d, f)));
    const byName = files.flatMap((f) => [...readFileSync(join(root, f), 'utf8').matchAll(/\b(?:spawn|spawnSync|execFile|execFileSync)\(\s*['"`][^/]*?['"`]|\? 'cmd' :|'(?:powershell|cmd|explorer|where|taskkill)(?:\.exe)?', \[/g)].map((m) => `${f}: ${m[0]}`));
    expect(byName).toEqual([]);
  });
});
