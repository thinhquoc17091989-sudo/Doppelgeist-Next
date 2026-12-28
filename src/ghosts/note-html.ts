/**
 * The HTML of a note. It comes from your typing, from what you paste, and from a file, so it is always built again
 * from a short list of tags: no scripts, addresses, styles or handlers survive. A picture is only ever one that is
 * kept here (dev/notes.mjs): its address is built again from its name.
 */
import { bits, blocks } from './words';

const KEEP = new Set(['h3', 'p', 'br', 'b', 'i', 'u', 'ul', 'ol', 'li', 'table', 'tr', 'td', 'th', 'pre', 'code', 'div']);
const AS: Record<string, string> = { h1: 'h3', h2: 'h3', h4: 'h3', h5: 'h3', h6: 'h3', strong: 'b', em: 'i' };
/** Their text is not for reading. */
const DROP = new Set(['script', 'style', 'template', 'title', 'head', 'svg', 'math', 'iframe', 'object', 'noscript', 'textarea', 'select', 'xml']);
const TOKEN = /<!--[\s\S]*?(?:-->|$)|<![^>]*>?|<\?[^>]*>?|<\/?([a-zA-Z][^\s/>]*)((?:[^>"']|"[^"]*"|'[^']*')*)>|<|>/g;

export const PICTURES = 'api/ghosts/notes/picture/';
export const picture = (name: string, big = false): string => `<img data-p="${name}" src="${PICTURES}${name}" alt="Picture"${big ? ' class="big"' : ''}>`;

export function clean(html: string): string {
  let out = '', at = 0, skip = '';
  const open: string[] = [], text = (s: string): void => { if (!skip) out += s; };
  for (const m of html.matchAll(TOKEN)) {
    text(html.slice(at, m.index)); at = m.index + m[0].length;
    if (m[0] === '<') { text('&lt;'); continue; }
    if (m[0] === '>') { text('&gt;'); continue; }
    if (!m[1]) continue; // A comment or a declaration
    const closes = m[0][1] === '/', raw = m[1].toLowerCase(), tag = AS[raw] ?? raw;
    if (skip) { if (closes && raw === skip) skip = ''; continue; }
    if (DROP.has(raw)) { if (!closes && !m[0].endsWith('/>')) skip = raw; continue; }
    const attrs = m[2] ?? '', value = (name: string): string => { const a = new RegExp(`(?:^|\\s)${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s"'>]+))`, 'i').exec(attrs); return a?.[1] ?? a?.[2] ?? a?.[3] ?? ''; };
    if (tag === 'img') { const name = value('data-p'); if (/^[a-f0-9]{24}\.(png|jpeg|webp)$/.test(name)) out += picture(name, value('class') === 'big'); continue; }
    if (!KEEP.has(tag)) continue;
    if (tag === 'br') { if (!closes) out += '<br>'; continue; }
    if (closes) { const i = open.lastIndexOf(tag); if (i >= 0) while (open.length > i) out += `</${open.pop()}>`; continue; }
    let extra = '', after = '';
    const cols = tag === 'table' ? value('data-cols') : '';
    if (/^\d{1,4}(,\d{1,4}){0,39}$/.test(cols)) { const w = cols.split(',').map(Number); extra = ` data-cols="${cols}" style="width: ${w.reduce((a, b) => a + b, 0)}px;"`; after = `<colgroup>${w.map((n) => `<col style="width: ${n}px;">`).join('')}</colgroup>`; }
    if ((tag === 'ul' && value('class') === 'check') || (tag === 'li' && value('class') === 'done')) extra = ` class="${value('class')}"`;
    if (tag === 'td' || tag === 'th') for (const name of ['colspan', 'rowspan']) { const n = value(name); if (/^\d{1,2}$/.test(n)) extra += ` ${name}="${n}"`; }
    open.push(tag); out += `<${tag}${extra}>${after}`;
  }
  text(html.slice(at));
  while (open.length) out += `</${open.pop()}>`;
  return out;
}

export const escape = (s: string): string => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
export const EMPTY_TABLE = '<table><tr><th>Name</th><th>Value</th><th>Note</th></tr><tr><td><br></td><td><br></td><td><br></td></tr><tr><td><br></td><td><br></td><td><br></td></tr></table><p><br></p>';

const inline = (s: string): string => bits(s).map((b) => (b.is === 'b' ? `<b>${inline(b.text)}</b>` : b.is === 'code' ? `<code>${escape(b.text)}</code>` : b.is === 'link' ? escape(b.text === b.to ? b.to : `${b.text} (${b.to})`) : escape(b.text))).join('');
/** What a session said, as a note holds it. */
export function fromReply(text: string): string {
  return blocks(text).map((b) => {
    if (b.is === 'code') return `<pre>${escape(b.text)}</pre>`;
    if (b.is === 'table') return `<table>${b.rows.map((r, i) => `<tr>${r.map((c) => (i ? `<td>${inline(c)}</td>` : `<th>${inline(c)}</th>`)).join('')}</tr>`).join('')}</table>`;
    if (b.is === 'list') { const tag = /\d/.test(b.rows[0]!.mark) ? 'ol' : 'ul'; return `<${tag}>${b.rows.map((r) => `<li>${inline(r.text)}</li>`).join('')}</${tag}>`; }
    return b.is === 'h' ? `<h3>${inline(b.text)}</h3>` : `<p>${inline(b.text).replace(/\n/g, '<br>')}</p>`;
  }).join('');
}
