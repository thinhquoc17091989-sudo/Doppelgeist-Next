/**
 * Doppelgeist without Kiro: one command writes a guide into the project and copies a one-line
 * prompt for any AI; the AI writes proposals.md, which the review already watches.
 *
 * The guide's example is parsed with the real parser: an AI copies the example's shape, so an
 * example Doppelgeist cannot read would teach every AI to write a map nobody can review.
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
// @ts-expect-error - plain CommonJS module, loaded by the extension host, no types
import { GUIDE_REL, PROMPT, WITHOUT_KIRO, isKiro, guideText, writeGuide, hasArchitecture } from '../extension/any-ai.js';
import { parse, parseRequirementStatements } from '../src/core/mermaid.ts';

let root: string;
beforeEach(() => { root = mkdtempSync(join(tmpdir(), 'doppel-any-ai-')); });
afterEach(() => { rmSync(root, { recursive: true, force: true }); });

describe('map this project with your AI', () => {
  it('tells Kiro from other editors by its app name', () => {
    expect(isKiro('Kiro')).toBe(true);
    expect(isKiro('Kiro - Insiders')).toBe(true);
    expect(isKiro('Visual Studio Code')).toBe(false);
    expect(isKiro('Cursor')).toBe(false);
    expect(isKiro(undefined)).toBe(false);
  });

  it('writes the shipped guide into the project, and the prompt names it', () => {
    const file = writeGuide(root);
    expect(file).toBe(join(root, '.doppel', 'ai', 'map-architecture.md'));
    expect(readFileSync(file, 'utf8')).toBe(guideText());
    expect(PROMPT).toBe(`Read ${GUIDE_REL} in this project and follow it.`);
    // written again, it is the shipped version again
    writeFileSync(file, 'edited');
    writeGuide(root);
    expect(readFileSync(file, 'utf8')).toBe(guideText());
  });

  it('asks for the map in proposals.md, without touching code', () => {
    const g = guideText();
    expect(g).toMatch(/`proposals\.md` in the project root/);
    expect(g).toMatch(/do not edit any\s+code file/i);
    expect(g).toMatch(/8 or fewer is best, 10 at most/);
    expect(g).toMatch(/Never `proposals`/);
  });

  it('has an example the parser reads: blocks, kinds, status, code and requirements', () => {
    const example = /~~~markdown\n([\s\S]*?)\n~~~/.exec(guideText())?.[1] ?? '';
    expect(example).toMatch(/^# bike-share/);
    const m = parse(example);
    const byKey = Object.fromEntries(m.elements.map((e) => [e.alias, e]));
    expect(Object.keys(byKey).sort()).toEqual(['Api', 'Billing', 'Db', 'Payments', 'Reservations', 'Rider']);
    expect([byKey.Rider!.kind, byKey.Db!.kind, byKey.Payments!.kind, byKey.Api!.kind]).toEqual(['ui', 'store', 'external', 'component']);
    expect(m.elements.every((e) => e.status === 'proposed')).toBe(true);
    expect(byKey.Api!.req).toEqual(['R1', 'R2']);
    expect(byKey.Reservations!.code).toEqual(['src/reservations/', 'test/reservations/']);
    expect(byKey.Payments!.code ?? []).toEqual([]);
    expect(m.links).toHaveLength(5);
    expect(parseRequirementStatements(example).map((r) => r.id)).toEqual(['R1', 'R2']);
  });

  it('knows whether the project has a diagram yet', () => {
    expect(hasArchitecture(root)).toBe(false);
    mkdirSync(join(root, 'architecture', 'shop'), { recursive: true });
    expect(hasArchitecture(root)).toBe(false);
    writeFileSync(join(root, 'architecture', 'shop', 'orders.md'), '# shop/orders');
    expect(hasArchitecture(root)).toBe(true);
  });

  it('says once what works without Kiro and what needs it', () => {
    expect(WITHOUT_KIRO).toMatch(/review, approve, the code-changed card, export and publish work/);
    expect(WITHOUT_KIRO).toMatch(/Needs Kiro: the drift check before every prompt, design proposals without asking, Ghost sketches and code generation/);
  });

  it('is a command in the palette, registered by the extension', () => {
    const pkg = JSON.parse(readFileSync(join(__dirname, '..', 'extension', 'package.json'), 'utf8'));
    expect(pkg.contributes.commands).toContainEqual({ command: 'doppel.mapWithAnyAi', title: 'Doppelgeist: Map this project with your AI' });
    const ext = readFileSync(join(__dirname, '..', 'extension', 'extension.js'), 'utf8');
    expect(ext).toMatch(/registerCommand\('doppel\.mapWithAnyAi'/);
    // Kiro keeps its setup offer; any other editor gets the notice instead
    expect(ext).toMatch(/if \(anyAi\.isKiro\(vscode\.env\.appName\)\) \{\s*offerSetup/);
    expect(existsSync(join(__dirname, '..', 'extension', 'map-architecture.md'))).toBe(true);
  });
});
