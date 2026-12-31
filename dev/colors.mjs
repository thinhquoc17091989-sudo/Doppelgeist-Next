/**
 * The names a project wants coloured in the chat, such as signals and variables: `.doppel/colors.json` in that project,
 * one entry per kind: "CAN signal": { "color": "#D1540B", "names": ["Exact_Name"], "match": ["Prefix_*"] }.
 */
import { readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

export const NAMES_FILE = '.doppel/colors.json';
const LARGEST = 8e6;

/** Changes when the file does; empty without one. */
export function colorsStamp(folder) { try { const s = statSync(join(folder, NAMES_FILE)); return s.isFile() ? `${s.mtimeMs}:${s.size}` : ''; } catch { return ''; } }

const words = (v, most) => (Array.isArray(v) ? v.filter((x) => typeof x === 'string' && x.length > 1 && x.length <= 200).slice(0, most) : []);
/** { kinds }, and a hint when there is a file but nothing in it can be used. */
export function colorsOf(folder) {
  let text;
  try {
    const file = join(folder, NAMES_FILE); if (statSync(file).size > LARGEST) return { kinds: [], hint: `${NAMES_FILE} is too large to read, so names are not coloured.` };
    text = readFileSync(file, 'utf8');
  } catch { return { kinds: [] }; }
  let o; try { o = JSON.parse(text.replace(/^\uFEFF/, '')); } catch { return { kinds: [], hint: `${NAMES_FILE} is not valid JSON, so names are not coloured.` }; }
  const kinds = Object.entries(o && typeof o === 'object' && !Array.isArray(o) ? o : {}).slice(0, 30).flatMap(([name, k]) => (/^#([0-9a-f]{3}){1,2}$/i.test(k?.color)
    ? [{ name: name.slice(0, 40), color: k.color, names: words(k.names, 100000), match: words(k.match, 100).filter((m) => m.split('*').length <= 5 && /[^*?]/.test(m)) }] : [])); // Stars alone would colour every word
  return kinds.length ? { kinds } : { kinds, hint: `${NAMES_FILE} has no kind with a colour, so names are not coloured.` };
}
