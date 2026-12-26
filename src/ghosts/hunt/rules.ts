/** The rules of the Hunt, after Dungeons & Dragons: a d20 against armor class, weapon dice for damage. No drawing here. */
import type { Worn } from './art';

/** Weapon tier 0 is bare hands. What a tier adds to the roll, and the dice it does. */
export const AIM = [0, 1, 2, 3, 4, 5, 6];
export const DICE: [number, number][] = [[1, 4], [1, 6], [1, 8], [1, 12], [2, 8], [2, 10], [2, 12]];
/** What a hat or an armor tier adds to the damage. */
export const WEAR = [0, 1, 1, 2, 2, 3];
/** The level a ghost needs before it can have a tier. The first is open to a new ghost: gold alone buys it. */
export const NEED = [0, 0, 3, 6, 10, 15, 22];
export const TRAIN_MOST = 5;
/**
 * The gold a monster gives when it is beaten, and in all with what the hits on it bring. It grows slower than its health:
 * otherwise damage buys gold, gold buys damage, and after a week the shop means nothing.
 */
export const bounty = (hp: number): number => Math.round(hp ** 0.62);
export const HITS = 4, goldFor = (damage: number, hp: number): number => (HITS * bounty(hp) * damage) / hp;
export type Slot = 'w' | 'h' | 'a';
export const SLOTS: [Slot, string, string[], number[]][] = [
  ['w', 'Weapon', ['Splinterfang', 'Moonsteel Edge', 'Stackbreaker', 'Rimewhisper', 'Phoenix Brand', 'Soul Harvester'], [20, 120, 700, 6000, 60000, 600000]],
  ['h', 'Hat', ['Crimson Scout Cap', 'Ironhorn Helm', 'Starweaver Hat', 'Sovereign Crown', 'Dawnfire Halo'], [30, 180, 1100, 12000, 150000]],
  ['a', 'Armor', ["Tanner's Jerkin", 'Linkguard Mail', 'Bastion Plate', 'Wyrmscale Aegis', 'Nebula Mantle'], [40, 240, 1500, 16000, 200000]],
];
export const trainCost = (level: number): number => 100 * 3 ** level;

/**
 * What keeps the Hunt going without end: the level, which work in the sessions raises, and forging, which goes
 * as far as the level allows. Both multiply damage.
 */
export const FORGE_GAIN = 1.3, LEVEL_GAIN = 0.05;
export const forgeCost = (forge: number): number => Math.round(500 * 1.8 ** forge);
/** How far a weapon can be forged: a step for every two levels, so that work sets the pace and not the gold. */
export const forgeMost = (level: number): number => 1 + Math.floor(level / 2);
/** A ghost may forge once it owns a weapon and its level allows no better one. `owned` is its best tier. */
/** What the top tiers cost besides gold: Wisdom, which only the person's own decisions earn (dev/wisdom.mjs). By tier, 0 is nothing worn. */
export const WISE: Record<Slot, number[]> = { w: [0, 0, 0, 0, 5, 15, 40], h: [0, 0, 0, 0, 3, 8], a: [0, 0, 0, 0, 3, 8] };
/** The next weapon comes before forging, unless the level or the Wisdom for it is not there yet: nobody gets stuck. */
export const canForge = (owned: number, level: number, wisdom = Infinity): boolean => owned > 0 && (owned >= AIM.length - 1 || level < NEED[owned + 1]! || wisdom < WISE.w[owned + 1]!);
/** What level and forging multiply a ghost's damage by. The forging is in the hand: bare hands do without it. */
export const might = (level: number, gear: { w: number; f?: number }): number => (1 + LEVEL_GAIN * level) * (gear.w ? FORGE_GAIN ** (gear.f ?? 0) : 1);

/** The XP from level n to the next: the first levels come within an hour of work, and each later one takes clearly longer. */
export const needs = (level: number): number => 5 + level + Math.round(0.6 * level * level);
/** The level a total of experience makes. */
export function levelOf(total: number): { level: number; xp: number; next: number } {
  let level = 0, xp = Math.max(0, Math.floor(total));
  while (xp >= needs(level)) { xp -= needs(level); level++; }
  return { level, xp, next: needs(level) };
}

// Name, armor class, and its picture: those of foes.ts, foes-more.ts and foes-new.ts in a row. Quests and trophies keep the number of the picture, so it never changes
const LADDER: [string, number, number][] = [
  ['Dust Slime', 8, 0], ['Gloom Bat', 8, 1], ['Sporecap', 9, 2], ['Bone Rattler', 10, 3], ['Moss Golem', 10, 4], ['Cinder Drake', 11, 5],
  ['Crystal Crab', 11, 6], ['Dusk Eye', 12, 7], ['Thorn Snapper', 12, 8], ['Grave Warden', 13, 9], ['Rune Totem', 13, 10], ['Frost Wyrm', 14, 11],
  ['Void Jelly', 14, 12], ['Night Stalker', 15, 13], ['Coin Mimic', 15, 18], ['Plague Crown', 15, 14], ['Storm Harpy', 15, 19], ['Deep Kraken', 16, 20],
  ['Ashen Lich', 16, 15], ['Iron Scarab', 16, 21], ['Dune Stinger', 16, 22], ['Magma Toad', 16, 23], ['Obsidian Titan', 16, 16], ['Gear Colossus', 17, 24],
  ['Moon Moth', 17, 25], ['Weeping Banshee', 17, 26], ['Elder Treant', 17, 27], ['Glitch Sprite', 17, 28], ['Storm Cyclops', 17, 29], ['Eclipse Dragon', 17, 17],
];
export const MONSTERS = LADDER.length;
/** How far the colours turn each time the monsters come again, so that a second Dust Slime is another one. */
const HUE = 75;
export const STEEP = 18;
export type Foe = { name: string; art: number; ac: number; hue: number; boss: boolean; hp: number };
/** No monster is harder to hit than this, so the die always matters. */
export const AC_MOST = 18;
/**
 * Monster m, counted from 0. After the last they come again, harder. Every sixth is a boss. Health climbs
 * steeply up to the third boss and gently after it, so that forging and levels can keep up for good.
 */
export function foeAt(m: number): Foe {
  const [name, ac, art] = LADDER[m % LADDER.length]!, round = Math.floor(m / LADDER.length), boss = m % 6 === 5;
  const steep = Math.min(m, STEEP), hp = Math.round(60 * 1.42 ** steep * 1.07 ** (m - steep) * (boss ? 1.8 : 1));
  return { name: name + (round ? ` +${round}` : ''), art, hue: (round * HUE) % 360, boss, ac: Math.min(AC_MOST, ac + 2 * round), hp };
}

/** What feats change about an attack: the bonus to the roll, which rolls are critical and how hard, a second try on a low roll, extra d6. */
export type Mods = { aim?: number; critFrom?: number; critTimes?: number; lucky?: boolean; extra?: number };
/** The lucky roll again when the die shows this or less. */
export const LUCKY_UPTO = 2;
/** A 1 always misses, a 20 always hits; otherwise the die plus the weapon must reach the armor class. */
export const lands = (roll: number, weapon: number, ac: number, aim = 0): boolean => roll === 20 || (roll > 1 && roll + AIM[weapon]! + aim >= ac);
export const chance = (weapon: number, ac: number, aim = 0): number => Math.max(1, Math.min(19, 21 - (ac - AIM[weapon]! - aim))) / 20;

/** How a ghost is: a session works, or one asks you something; its result waits to be looked at; it rests at the camp fire; or it went home. */
export type Mood = 'works' | 'waits' | 'done' | 'camps' | 'sleeps';
export const AT_FIRE = 3;
/** So long after its last work a ghost stays, in milliseconds. */
export const STAYS = 8 * 3_600_000;
/** `waiting` counts the questions, `result` says that something it made was not looked at yet. */
export type Shift = { key: string; working: number; waiting: number; open: number; last: number; result?: boolean };
/**
 * Who is awake. Who finished stays for eight hours: with its result, or at the fire once that was checked. The ones
 * that were active last keep them company, up to three, also while others fight; those with an open session come first.
 */
export function moodsOf(l: Shift[], now = Date.now()): Map<string, Mood> {
  const out = new Map(l.map((t): [string, Mood] => [t.key, t.working ? 'works' : t.waiting ? 'waits' : now - t.last > STAYS ? 'sleeps' : t.result ? 'done' : 'camps'])), is = (m: Mood): Shift[] => l.filter((t) => out.get(t.key) === m);
  for (const t of is('sleeps').sort((a, b) => Number(b.open > 0) - Number(a.open > 0) || b.last - a.last).slice(0, Math.max(0, AT_FIRE - is('done').length - is('camps').length))) out.set(t.key, 'camps');
  return out;
}
/**
 * How hard a ghost hits. One working session is full strength and each further one adds a quarter, to one and a
 * half. Without work there is no fight: who waits for you, camps or sleeps neither hits nor is hit.
 */
export const strength = (mood: Mood, working = 1): number => (mood === 'works' ? Math.min(1.5, 0.75 + 0.25 * working) : 0);
/** Back at work after it waited or rested, a ghost is fresh for this long. The Night Watch feat makes that count. */
export const FRESH = 5 * 60_000, WATCH_GAIN = 1.25;

export const flat = (gear: Worn, train: number): number => AIM[gear.w]! + WEAR[gear.h]! + WEAR[gear.a]! + train;
export const dice = ([n, die]: [number, number], plus: number): string => `${n}d${die}${plus ? `+${plus}` : ''}`;
const average = ([n, die]: [number, number]): number => (n * (die + 1)) / 2;
/** Average damage of one attack, with the second set of dice a critical brings. */
export function perAttack(gear: Worn, train: number, ac: number, effort: number, mods: Mods = {}): number {
  const { aim = 0, critFrom = 20, critTimes = 1, lucky = false } = mods, mean = average(DICE[gear.w]!), plus = flat(gear, train);
  let sum = 0;
  for (let roll = 1; roll <= 20; roll++) {
    const odds = !lucky ? 1 / 20 : (roll <= LUCKY_UPTO ? 0 : 1 / 20) + LUCKY_UPTO / 400;
    if (lands(roll, gear.w, ac, aim)) sum += odds * (roll >= critFrom ? (mean * 2 + plus) * critTimes : mean + plus);
  }
  return effort * sum;
}

export type Hit = { roll: number; aim: number; ok: boolean; crit: boolean; again: boolean; dice: string; damage: number };
/** One attack. A critical rolls the damage dice twice. */
export function attack(gear: Worn, train: number, ac: number, effort: number, random: () => number = Math.random, mods: Mods = {}): Hit {
  const { aim = 0, critFrom = 20, critTimes = 1, lucky = false, extra = 0 } = mods, d20 = (): number => 1 + Math.floor(random() * 20);
  let roll = d20(); const again = lucky && roll <= LUCKY_UPTO; if (again) roll = d20();
  const ok = lands(roll, gear.w, ac, aim), crit = ok && roll >= critFrom, [n, die] = DICE[gear.w]!, count = crit ? n * 2 : n, plus = flat(gear, train);
  let sum = plus; if (ok) { for (let k = 0; k < count; k++) sum += 1 + Math.floor(random() * die); for (let k = 0; k < extra; k++) sum += 1 + Math.floor(random() * 6); }
  return { roll, aim: AIM[gear.w]! + aim, ok, crit, again, dice: dice([count, die], plus) + (extra ? ` +${extra}d6 sneak` : ''), damage: ok ? Math.max(1, Math.round(effort * sum * (crit ? critTimes : 1))) : 0 };
}
/**
 * A commit is a strike of its own: it never misses, and does as much as ten full turns or a good part of the
 * monster's health, whichever is more, so that it is felt at any level.
 */
export const STRIKE_TURNS = 10, STRIKE_PART = 0.08;
export const strikeDamage = (gear: Worn, train: number, power: number, health: number): number => Math.round(Math.max(STRIKE_TURNS * power * (average(DICE[gear.w]!) + flat(gear, train)), STRIKE_PART * health));

/** A session that waited and was answered within this time rallies its ghost, for that long, to hit that much harder. */
export const QUICK = 5 * 60_000, RALLY = 5 * 60_000, RALLY_GAIN = 2;
type Asking = { state: string; question: object | null; since: number; last?: number; asked: string };
const running = (state: string): boolean => state !== 'needs' && state !== 'rest';
/** When a waiting session began to wait. */
export const waitsSince = (s: Asking): number => (s.question && s.last ? Math.max(s.since, s.last) : s.since);
/** Whether the person answered a session quickly. One that woke by itself, with no question open and nothing new asked, was not answered. */
export const quick = (was: Asking, is: Asking, now: number): boolean => was.state === 'needs' && running(is.state) && (!!was.question || is.asked !== was.asked) && now - waitsSince(was) < QUICK;

/** A round is six seconds, longer when so many fight that a turn would be too short to read. */
export const ROUND = 6, roundLength = (fighters: number): number => Math.max(ROUND, 2.5 * fighters);
/** How much harder each attack is in a longer round, so that one more ghost never slows the fight. */
export const longer = (fighters: number): number => roundLength(fighters) / ROUND;

/**
 * The gear from the file put into the objects the page has already. The buttons of an open panel hold on to those: with
 * new ones, what is bought there would go to a ghost that no longer counts, while its gold is gone.
 */
export function into<G extends Worn & { own: Worn }>(held: Record<string, G>, saved: Record<string, G>): Record<string, G> {
  const all = { ...saved };
  for (const [key, g] of Object.entries(held)) { for (const k of Object.keys(g)) delete (g as Record<string, unknown>)[k]; all[key] = Object.assign(g, saved[key] ?? { w: 0, h: 0, a: 0, own: { w: 0, h: 0, a: 0 } }); }
  return all;
}
