/** The Mermaid diagrams a reply or a file holds: what kind each is, what to call it, and how to know it again. */
export type Kind = 'flow' | 'activity' | 'sequence' | 'state' | 'other';
export type Drawing = { title: string; text: string };

/** The first line that says something, past a title block and comments. */
const opening = (text: string): string => text.replace(/^\s*---[\s\S]*?\n---\s*/, '').split('\n').map((l) => l.trim()).find((l) => l && !l.startsWith('%%')) ?? '';

/** Which of Doppelgeist's layouts draws it; `other`: none, so Mermaid draws it itself. */
export function kindOf(text: string): Kind {
  const first = opening(text);
  if (/^sequenceDiagram\b/.test(first)) return 'sequence'; if (/^stateDiagram(-v2)?\b/.test(first)) return 'state'; if (!/^(flowchart|graph)\b/.test(first)) return 'other';
  return /\b\w+\{[^{}]*\}|\(\[[^\]]*\]\)/.test(text) ? 'activity' : 'flow'; // Decisions and ends: a process, not parts
}
const NAMES: Record<Kind, string> = { flow: 'Diagram', activity: 'Flow', sequence: 'Sequence', state: 'States', other: 'Diagram' };
/** Its own title, else the heading above it, else what kind it is. */
export function titleOf(text: string, heading = ''): string {
  const own = /^\s*---[\s\S]*?\btitle:\s*(.+)\n[\s\S]*?---/.exec(text)?.[1]?.trim();
  return (own || heading.replace(/[*`#]/g, '').trim() || NAMES[kindOf(text)]).slice(0, 60);
}
/** Short, and the same for the same text. */
export function keyOfDrawing(text: string): string { let h = 5381; for (const c of text.trim()) h = (h * 33 + c.charCodeAt(0)) >>> 0; return h.toString(36); }
