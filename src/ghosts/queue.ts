/** Who stands where when many tools are in one place: the first ones to arrive are shown, the others wait behind one "+N". */
import type { State } from './sprite';
export const STATES: State[] = ['needs', 'test', 'build', 'read', 'rest'];
export const LIMIT: Record<State, number> = { needs: 5, read: 3, build: 3, test: 3, rest: 4 };
export type Place<T> = { show: T[]; more: T[] };
export class Queue {
  private came = new Map<string, { st: State; n: number }>();
  private n = 0;
  /** The picked tool is always shown, in the last spot when it would not fit. */
  places<T extends { key: string; state: State }>(tools: T[], picked: string): Record<State, Place<T>> {
    const all = Object.fromEntries(STATES.map((s) => [s, [] as T[]])) as Record<State, T[]>;
    for (const t of tools) { if (this.came.get(t.key)?.st !== t.state) this.came.set(t.key, { st: t.state, n: this.n++ }); all[t.state].push(t); }
    return Object.fromEntries(STATES.map((s) => {
      const l = all[s].sort((a, b) => this.came.get(a.key)!.n - this.came.get(b.key)!.n), show = l.slice(0, LIMIT[s]), more = l.slice(LIMIT[s]), i = more.findIndex((t) => t.key === picked);
      if (i >= 0) { const [t] = more.splice(i, 1), last = show.pop(); show.push(t!); if (last) more.unshift(last); }
      return [s, { show, more }];
    })) as Record<State, Place<T>>;
  }
}
