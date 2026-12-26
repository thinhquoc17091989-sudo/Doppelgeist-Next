/** The feed of a session with its small steps folded: what was said stays readable, however long the work took. */
import type { Output } from './made';

export type Item = { kind: 'you' | 'said' | 'step' | 'sum' | 'peer' | 'agent'; at: number; text: string; from?: string; does?: string | null; file?: string; cards?: Output[]; command?: string; output?: string; failed?: boolean; open?: boolean; waits?: boolean; pictures?: number };
export type Part = { item: Item } | { key: string; sum: string; failed: number; steps: Item[] };

const some = (n: number, one: string, many: string): string => (n ? `${n} ${n === 1 ? one : many}` : '');
/** "18 steps: read 12 files, changed 3 files, ran 2 checks". */
export function sumOf(steps: Item[]): string {
  const files = (d: string): number => new Set(steps.filter((s) => s.does === d && s.file).map((s) => s.file)).size, read = files('read'), changed = files('build'), tests = steps.filter((s) => s.does === 'test').length;
  const l = [read && `read ${some(read, 'file', 'files')}`, changed && `changed ${some(changed, 'file', 'files')}`, tests && `ran ${some(tests, 'check', 'checks')}`].filter(Boolean); return `${steps.length} steps${l.length ? `: ${l.join(', ')}` : ''}`;
}
/** Steps that follow each other become one part; a single one stays as it is. */
export function fold(feed: Item[]): Part[] {
  const out: Part[] = []; let run: Item[] = [];
  const end = (): void => { if (run.length === 1) out.push({ item: run[0]! }); else if (run.length) out.push({ key: `${run[0]!.at} ${run[0]!.text}`, sum: sumOf(run), failed: run.filter((s) => s.failed).length, steps: run }); run = []; };
  for (const x of feed) if (x.kind === 'step') { run.push(x); if (x.cards?.length) end(); } else { end(); out.push({ item: x }); } end(); return out;
}
