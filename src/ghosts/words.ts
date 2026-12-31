/** What a session said, with its simple marks shown the way they are meant: headings, lists, bold, code and tables. */
import { button, copier, el } from './common';

export type Block = { is: 'p' | 'h'; text: string } | { is: 'code'; text: string; lang?: string } | { is: 'list'; rows: { deep: number; mark: string; text: string }[] } | { is: 'table'; rows: string[][] };
const ROW = /^(\s*)([-*+]|\d{1,3}[.)])\s+(.*)$/, FENCE = /^\s*(```|~~~)/, BAR = /^\s*\|.*\|\s*$/;
export function blocks(text: string): Block[] {
  const out: Block[] = [], lines = text.replace(/\r/g, '').split('\n'); let p: string[] = [];
  const end = (): void => { if (p.length) out.push({ is: 'p', text: p.join('\n') }); p = []; };
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i]!, last = out.at(-1), head = /^#{1,6}\s+(.*)$/.exec(l), row = ROW.exec(l);
    if (FENCE.test(l)) { end(); const lang = /^\s*(?:```|~~~)\s*([A-Za-z][\w-]*)/.exec(l)?.[1]?.toLowerCase(), code: string[] = []; while (++i < lines.length && !FENCE.test(lines[i]!)) code.push(lines[i]!); out.push({ is: 'code', text: code.join('\n'), ...(lang === 'mermaid' ? { lang } : {}) }); }
    else if (head) { end(); out.push({ is: 'h', text: head[1]! }); }
    else if (row) { const one = { deep: Math.min(3, Math.floor(row[1]!.replace(/\t/g, '  ').length / 2)), mark: /\d/.test(row[2]!) ? row[2]! : '•', text: row[3]! }; if (!p.length && last?.is === 'list') last.rows.push(one); else { end(); out.push({ is: 'list', rows: [one] }); } }
    else if (BAR.test(l)) { end(); const rows: string[][] = []; for (; i < lines.length && BAR.test(lines[i]!); i++) { const c = lines[i]!.trim().slice(1, -1).split('|').map((x) => x.trim()); if (!c.every((x) => /^:?-+:?$/.test(x))) rows.push(c); } i--; out.push({ is: 'table', rows }); }
    else if (!l.trim()) end();
    else if (/^\s+\S/.test(l) && !p.length && last?.is === 'list' && lines[i - 1]?.trim()) last.rows.at(-1)!.text += ` ${l.trim()}`; // A list line that goes on
    else p.push(l);
  }
  end(); return out;
}
export type Bit = { is: 'text' | 'code' | 'b'; text: string } | { is: 'link'; text: string; to: string };
/** An address in a sentence, without the punctuation after it. A closing bracket belongs to it when it opened there. */
function trimmed(u: string): string { for (;;) { const c = u.at(-1)!; if (/[.,;:!?*_~\]}]/.test(c) || (c === ')' && u.split(')').length > u.split('(').length)) u = u.slice(0, -1); else return u; } }
export function bits(text: string): Bit[] {
  const out: Bit[] = []; let at = 0; const plain = (s: string): void => { if (s) out.push({ is: 'text', text: s }); };
  for (const m of text.matchAll(/`([^`\n]+)`|\*\*(?=\S)([\s\S]+?)\*\*|\[([^\]\n]+)\]\((?:<([^>\n]*)>|([^)\s]*))\)|(https?:\/\/[^\s<>"'`|\\]+)/gi)) { plain(text.slice(at, m.index)); if (m[6]) { const to = trimmed(m[6]); out.push({ is: 'link', text: to, to }); at = m.index + to.length; continue; } out.push(m[1] ? { is: 'code', text: m[1] } : m[2] ? { is: 'b', text: m[2] } : { is: 'link', text: m[3]!, to: m[4] ?? m[5] ?? '' }); at = m.index + m[0].length; }
  plain(text.slice(at)); return out;
}
/** What a message points to outside its code blocks, in the order it says it. */
const pointed = (text: string, take: (x: Bit) => string | undefined): string[] => blocks(text).flatMap((b) => { const of = (s: string): string[] => bits(s).flatMap((x) => (x.is === 'b' ? of(x.text) : take(x) ?? [])); return b.is === 'code' ? [] : b.is === 'list' ? b.rows.flatMap((r) => of(r.text)) : b.is === 'table' ? b.rows.flat().flatMap(of) : of(b.text); });
/** Where the links of a message go. */
export const links = (text: string): string[] => pointed(text, (x) => (x.is === 'link' ? x.to : undefined));
/** Its links, and the files it names as code: `mockups/a.html`. */
export const named = (text: string): string[] => pointed(text, (x) => (x.is === 'link' ? x.to : x.is === 'code' ? x.text : undefined));

/** What a click on a path does; nothing for a path that is not something to look at. `link`: it was written as a link, not as code. */
export type Opens = (path: string, link: boolean) => (() => void) | undefined;
/** A web address opens in a window of its own. Its title is where it really goes. */
const web = (to: string, ...inner: (Node | string)[]): HTMLElement => { const a = el('a', 'web', ...inner) as HTMLAnchorElement; a.href = to; a.title = to; a.target = '_blank'; a.rel = 'noopener noreferrer'; a.dataset.k = `web ${to}`; return a; };
const WEB = /^https?:\/\/[^\s]+$/i;
/** Plain text, with its web addresses to click. */
export const linked = (text: string): (Node | string)[] => { const out: (Node | string)[] = []; let at = 0; for (const m of text.matchAll(/https?:\/\/[^\s<>"'`|\\]+/gi)) { const to = trimmed(m[0]); out.push(text.slice(at, m.index), web(to, to)); at = m.index + to.length; } out.push(text.slice(at)); return out.filter((x) => x !== ''); };
/** Links that open nothing show only their name. */
const inline = (text: string, opens: Opens): (Node | string)[] => bits(text).flatMap((b): (Node | string)[] => {
  if (b.is === 'text') return [b.text]; if (b.is === 'b') return [el('b', '', ...inline(b.text, opens))]; const to = b.is === 'link' ? b.to : b.text; if (WEB.test(to)) return [web(to, ...(b.is === 'link' ? (b.text === to ? [to] : inline(b.text.replace(/https?:\/\//gi, ''), () => undefined)) : [el('code', '', to)]))]; const go = opens(to, b.is === 'link'); if (!go) return b.is === 'link' ? inline(b.text, () => undefined) : [el('code', '', b.text)];
  const l = button(b.text.replace(/[`*]/g, ''), go, 'link'); l.dataset.k = `link ${b.text}`; return [l];
});
/** How a diagram in the text is shown, where it can be drawn; `heading`: the one above it. */
export type Draws = (text: string, heading: string) => HTMLElement;
export function words(text: string, opens: Opens = () => undefined, draws?: Draws): HTMLElement {
  let heading = '';
  return el('div', 'words', ...blocks(text).map((b) => {
    if (b.is === 'h') heading = b.text;
    if (b.is === 'code') return b.lang === 'mermaid' && draws ? draws(b.text, heading) : el('div', 'codebox', el('pre', '', b.text), copier(() => b.text, 'Copy this block')); if (b.is === 'table') return el('div', 'wide', el('table', '', ...b.rows.map((r, i) => el('tr', '', ...r.map((c) => el(i ? 'td' : 'th', '', ...inline(c, opens)))))));
    if (b.is === 'list') return el('div', 'items', ...b.rows.map((r) => { const box = /^\[([ xX])\]\s+/.exec(r.text), e = el('div', '', el('span', '', box ? (box[1] === ' ' ? '☐' : '☑') : r.mark), el('div', '', ...inline(box ? r.text.slice(box[0].length) : r.text, opens))); e.style.marginLeft = `${r.deep * 16}px`; return e; }));
    return el(b.is === 'h' ? 'h3' : 'p', '', ...inline(b.text, opens));
  }));
}
