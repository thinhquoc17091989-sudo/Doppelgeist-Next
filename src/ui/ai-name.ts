/**
 * The AI this project's requests go to (bin/which-ai.mjs), by name. The page was written for Kiro and says so in many
 * places; for a project that uses Claude the same sentences name Claude.
 */
export type Ai = 'kiro' | 'claude';
let now: Ai = 'kiro';
export const ai = (): Ai => now;
export const setAi = (a: Ai): void => { now = a; };
export const aiName = (): string => (now === 'claude' ? 'Claude' : 'Kiro');

const named = (s: string): string => (now === 'kiro' ? s : s.replace(/\bKiro CLI\b/g, 'Claude session').replace(/\bKiro\b/g, 'Claude'));
/** A sentence with the AI's name in it. As a tag it leaves what is put into the sentence alone: a block may well be called Kiro. */
export function kt(s: string): string;
export function kt(s: TemplateStringsArray, ...v: unknown[]): string;
export function kt(s: string | TemplateStringsArray, ...v: unknown[]): string {
  return typeof s === 'string' ? named(s) : s.reduce((out, part, i) => out + (i ? String(v[i - 1]) : '') + named(part), '');
}
