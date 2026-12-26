/**
 * Today's Quest: one thing a person wants to finish in a tool, as a boss behind the monsters. The sessions wear it
 * down, but only the person finishes it. It leaves a charm, and a trophy that keeps its name. No drawing here.
 */
export type Quest = { name: string; size: number; hp: number; max: number; commits: number; checks: number; since: number; art: number; hue: number; item?: string; tested?: number; chest?: number };
export type Trophy = { name: string; tool: string; art: number; hue: number; at: number; days: number; commits: number; checks: number; size: number; charm: CharmKey; rank: number };

/** How big a quest is: its health, and how likely each rank of charm is, in percent. */
export const SIZES: { name: string; hp: number; odds: number[] }[] = [
  { name: 'An hour or two', hp: 30, odds: [60, 32, 8, 0] }, { name: 'About a day', hp: 80, odds: [20, 50, 25, 5] }, { name: 'Several days', hp: 200, odds: [0, 35, 45, 20] }];
export const RANKS = ['Common', 'Rare', 'Epic', 'Legendary'];
export const WEAR = { commit: 10, test: 3 }, FLOOR = 0.05, NAME_MOST = 80, TROPHIES_MOST = 150;

export type CharmKey = 'lantern' | 'quill' | 'hourglass' | 'tooth' | 'coin' | 'anvil' | 'key' | 'crystal';
/** What each charm does at each rank. `crystal` is counted by the server (dev/hunt.mjs). */
export const CHARMS: { key: CharmKey; name: string; by: number[]; text: (n: number) => string }[] = [
  { key: 'lantern', name: 'Night Shift Lantern', by: [10, 20, 35, 60], text: (n) => `+${n}% damage for five minutes when it is back at work` },
  { key: 'quill', name: 'Golden Quill', by: [20, 40, 70, 100], text: (n) => `Its Commit Strikes hit ${n}% harder` },
  { key: 'hourglass', name: 'Hourglass of Rally', by: [1, 2, 3, 5], text: (n) => `Its rallies last ${n} ${n === 1 ? 'minute' : 'minutes'} longer` },
  { key: 'tooth', name: 'Dragon Tooth', by: [15, 30, 50, 80], text: (n) => `+${n}% damage to bosses` },
  { key: 'coin', name: 'Lucky Coin', by: [10, 20, 35, 60], text: (n) => `+${n}% gold from its hits` },
  { key: 'anvil', name: 'Smith’s Anvil', by: [3, 6, 10, 15], text: (n) => `Forging its weapon costs ${n}% less` },
  { key: 'key', name: 'Skeleton Key', by: [10, 20, 30, 50], text: (n) => `${n}% of its chests hold a better charm` },
  { key: 'crystal', name: 'Clear Crystal', by: [5, 10, 15, 25], text: (n) => `+${n}% XP from its work` }];
export const charm = (key: string): (typeof CHARMS)[number] | undefined => CHARMS.find((c) => c.key === key);
/** The best rank found of each charm. A ghost carries one, and a charm is carried by one ghost. */
export type Found = Partial<Record<CharmKey, number>>;
/** What a ghost's charm adds, as its number; 0 when it carries another one or none. */
export const adds = (carried: string | undefined, found: Found | undefined, key: CharmKey): number => (carried === key && found?.[key] !== undefined ? charm(key)!.by[found[key]!] ?? 0 : 0);
export function carry(gear: Record<string, { charm?: string }>, who: string, key: CharmKey | undefined): void {
  if (key) for (const g of Object.values(gear)) if (g.charm === key) delete g.charm;
  const mine = gear[who]; if (mine) { if (key) mine.charm = key; else delete mine.charm; }
}

/** A quest always has the same boss for the same words: which of the `kinds` of monster, and how its colours turn. */
export function begin(name: string, size: number, kinds: number, now: number, item?: string): Quest {
  const words = name.replace(/\s+/g, ' ').trim().slice(0, NAME_MOST), h = [...words].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 7), hp = SIZES[size]!.hp;
  return { name: words, size, hp, max: hp, commits: 0, checks: 0, since: now, art: h % kinds, hue: [0, 60, 140, 200, 280][(h >>> 8) % 5]!, ...(item ? { item } : {}) };
}
/** Whether work seen at `n` belongs to a quest. The last commit is often seen just after the person finished it. */
export const LATE = 20_000, belongs = (q: Quest, n: number): boolean => n > q.since && (!q.chest || n < q.chest + LATE);
/** Work wears a quest down, and never finishes it. */
export function wear(q: Quest, what: 'commit' | 'test', n = 1): void { q[what === 'commit' ? 'commits' : 'checks'] += n; if (!q.chest) q.hp = Math.max(Math.min(q.hp, q.max * FLOOR), q.hp - WEAR[what] * n); }
export const weak = (q: Quest): boolean => !q.chest && q.hp <= q.max * FLOOR;

/** Opens a chest: a rank by the quest's size, then a charm that is new at that rank when there is one. */
export function open(size: number, found: Found, better: number, random: () => number = Math.random): { charm: CharmKey; rank: number; fresh: boolean } {
  let n = random() * 100, rank = 0; const odds = SIZES[size]!.odds; while (rank < 3 && (n -= odds[rank]!) >= 0) rank++;
  if (random() * 100 < better) rank = Math.min(3, rank + 1);
  const fresh = CHARMS.filter((c) => (found[c.key] ?? -1) < rank), from = fresh.length ? fresh : CHARMS;
  return { charm: from[Math.min(from.length - 1, Math.floor(random() * from.length))]!.key, rank, fresh: fresh.length > 0 };
}
const day = (t: number): number => { const d = new Date(t); return Math.round(new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime() / 864e5); };
/** On how many days it was worked on: from the first to the last, both counted. */
export const daysOf = (from: number, to: number): number => Math.max(1, day(to) - day(from) + 1);
/** How often monster `i` of a round of `kinds` was beaten, when `m` monsters were. */
export const beaten = (i: number, m: number, kinds: number): number => (m > i ? Math.floor((m - i - 1) / kinds) + 1 : 0);
