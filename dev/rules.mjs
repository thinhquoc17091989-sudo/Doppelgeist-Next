/**
 * What you told a session can be kept as a rule of the project, in the file Claude reads at the start of every session.
 */
import { existsSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

/** A message in the person's own words: without what was pasted, on one line. Empty when it is a command or three words at most, like "yes, go on". */
export function wordsIn(text) { const t = String(text ?? '').replace(/<pasted_content\b[^>]*>[\s\S]*?<\/pasted_content\b[^>]*>/g, ' ').replace(/\s+/g, ' ').trim(); return t.startsWith('/') || t.split(' ').length <= 3 ? '' : t.length > 400 ? `${t.slice(0, 400).trimEnd()}…` : t; }

const HEAD = '## Learned while working';
export const ruleFile = (folder) => (!existsSync(join(folder, 'CLAUDE.md')) && existsSync(join(folder, '.claude', 'CLAUDE.md')) ? '.claude/CLAUDE.md' : 'CLAUDE.md');
/** Adds a rule to the project's file and leaves the rest of it as it is. Returns what stood in the way, or null. */
export function keepRule(folder, text) {
  const t = String(text ?? '').replace(/\s+/g, ' ').trim(); if (!t) return 'Write the rule first.'; if (t.length > 600) return 'Make it shorter: a rule is one or two sentences.';
  const file = join(folder, ruleFile(folder)), old = existsSync(file) ? readFileSync(file, 'utf8') : '', nl = old.includes('\r\n') ? '\r\n' : '\n', l = old ? old.split(/\r?\n/) : [], rule = `- ${t}`; if (l.includes(rule)) return null;
  let i = l.indexOf(HEAD); if (i < 0) { while (l.length && !l.at(-1).trim()) l.pop(); if (l.length) l.push(''); l.push(HEAD, '', rule, ''); }
  else { let end = l.findIndex((x, k) => k > i && /^#{1,2} /.test(x)); if (end < 0) end = l.length; while (end > i + 1 && !l[end - 1].trim()) end--; l.splice(end, 0, ...(end === i + 1 ? [''] : []), rule); if (l.at(-1) !== '') l.push(''); }
  writeFileSync(`${file}.new`, l.join(nl)); renameSync(`${file}.new`, file); return null;
}
