/**
 * The Hunt on the ghosts page: each tool with an open session has a ghost that fights, one turn at a time.
 * Sessions make it grow (dev/hunt.mjs counts the work); gold buys what it wears. The die can be left out, and
 * the combat log shows its last two lines until it is opened. The strip under a chat in VS Code is the same game, drawn smaller.
 *
 * Several pages may show the Hunt at once. One of them leads (dev/hunt.mjs says which): only its game is kept, and the
 * others follow it.
 */
import { isDay, themeButton } from '../theme';
import { BEAT, beat } from '../beat';
import { button, el, runs, type Tool } from '../common';
import { colourOf } from '../sprite';
import { ARM } from './arms';
import { tint } from './stuff';
import { CRIT, CRITS, dusk, heroOf, painOf, type Hero } from './crit';
import { hero, type Face, type Worn } from './art';
import { ell, INKLINE } from './brush';
import { BARE, monster, turned } from './foes';
import { BLOWS, infront, KINDS, lasts, tailless, type Scene, type Way } from './blows';
import { drawEnd, FALLEN, GOINGS } from './ends';
import type { Actor } from './theatre';
import { BLOCK, BLOWS_HEARD, createSound, DANGERS_HEARD, DOWN as DOWN_HEARD, FIST, goesHeard, HURT, MISS, POWERS_HEARD, shifted, STRIKE, tiered, WEAPONS, type Note } from './sound';
import { canTake, CLEAVE_GAIN, COLUMNS, EPIC_GAIN, epicSlots, epicTimes, epicToPick, feat, FEAT_LEVELS, FEATS, featSlots, forget, fighting as attacking, has, holds, nextEpicLevel, nextFeatLevel, RIPOSTE_ODDS, SNEAK_DICE, stanceOf, swapCost, toPick, TOUGH_GAIN, TREASURE_GAIN, type FeatKey } from './feats';
import { forgetLook, GROUPS, LAST_LOOK, learn, lookOf, LOOKS, ORIGINAL, looksToPick, lookSlots, nextLookLevel, shows, type Group, type LookFeat, type Shown } from './looks';
import { CRITS_LAST, drawAura, drawCommit, drawCrit, drawEnter, drawFeat, drawSparks, drawWeapon, drawWin, entering, ENTERS, FEAT_LASTS, striking, trail, tremble, weaponOn, winning, WON, type Moved, type Stage } from './looks-art';
import { card, face, fillHall, type Retired } from './hall';
import { charmSign, chest } from './charms';
import { AGAIN, AGAIN_ODDS, aims, ARMS, armOf, CHEER, CLASSES, classOf, HEAL, namesOf, SMITE, SMITES, type ArmKey, type Class, type ClassKey, type Power } from './classes';
import { drawPower, POWER_LASTS } from './powers';
import { classHero, classPiece, FEET, MID } from './outfits';
import { duelPlaces, FAR, hunters, placed, questLeads } from './duel';
import { adds, begin, belongs, carry, charm, CHARMS, daysOf, NAME_MOST, open as openChest, RANKS, SIZES, TROPHIES_MOST, weak, wear, WEAR as WORN_BY, type CharmKey, type Found, type Quest, type Trophy } from './quest';
import { sign, wiseSign } from './icons';
import { AIM, attack, canForge, chance, DICE, dice, FORGE_GAIN, foeAt, FRESH, forgeCost, forgeMost, bounty, goldFor, HITS, into, LEVEL_GAIN, might, levelOf, MONSTERS, NEED, perAttack, longer, ROUND, moodsOf, QUICK, quick, RALLY, RALLY_GAIN, roundLength, SLOTS, strength, strikeDamage, TRAIN_MOST, trainCost, waitsSince, WATCH_GAIN, WEAR, WISE, type Foe, type Hit, type Mood, type Slot } from './rules';
import { join, more, nextUp, type Batch } from './queue';
import { DARK, dim, dimmed, drawStrike, GONE, jump, LAND, OVER, squash, type Look } from './strike';
import { board, campfire, campOf, hop, placesFor, roast, tend, walk, type Part } from './finished';
import { HOMES, rebuilt, village } from './village';
import { drawWave, light, SLAM, stone, thrown } from './slam';
import { DANGERS, drawDanger, gloom, rear, SPENT, WIND, type Danger } from './danger';
import { onward, rebalanced, settle, type Pace } from './fit';
import { armorClass, blow, blowOf, BLOW_EVERY, comesBack, dangerOdds, DOWN, healthAt, mend, REST, wound, type Blow, type Life } from './wounds';

type Gear = Worn & { own: Worn; f?: number; feats?: string[]; stance?: string; epic?: number; /** The feats that are only seen. */ looks?: Shown['looks']; shows?: Shown['shows']; charm?: string; /** Its class, and the weapon of that class it chose. */ cls?: string; arm?: string };
/** `rally` says until when a ghost hits harder; `struck` is the last commit that was dealt with, and `hits` the last of each project since projects strike by themselves. */
type Game = { /** How many quests were started from the backlog. */ ordered?: number; hits?: Record<string, number>; money: number; /** The monster in front, and its health. */ m: number; hp: number; /** The farthest one, while it waits for stronger ghosts, and since when the one in front is too hard. */ far?: { m: number; hp: number }; hard?: number; train: number; dice: boolean; gear: Record<string, Gear>; rally?: Record<string, number>; /** Until when a ghost is fresh, back at work after a rest. */ fresh?: Record<string, number>; struck?: number; quests?: Record<string, Quest>; charms?: Found; trophies?: Trophy[]; /** Ghosts that were retired, and how often gear was sold for that: the server counts it, to know a page that has not read it yet. */ retired?: Record<string, Retired>; sales?: number; life?: Record<string, Life>; /** When this was kept, for the time no page was open. */ at?: number; /** Wisdom that was paid. What was earned is the server's to count. */ spent?: number; /** The village that burned before the first session: how many results had worked by then. */ village?: { from: number }; /** The pictures of the monsters whose special attack was seen. */ seen?: number[]; missed?: Missed; /** How loud the fight is, up to 1, and whether it is heard at all. */ sound?: { on: boolean; v: number } };
/** What was beaten while nobody could see it: since when, how many, the gold of it, and the last of them. */
type Missed = { since: number; n: number; gold: number; last: { m: number; key: string; how: string }[] };
type Event = { n: number; tool: string; title: string; text?: string; what: 'edit' | 'test' | 'talk' | 'commit' | 'works' | 'wise'; xp: number; /** Its XP waits for a result, or it let as much count that had waited. */ waits?: boolean; freed?: number; way?: string; wise?: number };
/** What the XP of the week came from. */
type Week = { works: number; commit: number; proven: number; talk: number };
type Wise = { all: number; today: number; most: number; last: { at: number; tool: string; way: string; text: string; wise: number }[] };
type Answer = { ok: boolean; lead?: boolean; led?: boolean; xp?: Record<string, number>; held?: Record<string, number>; week?: Record<string, Week>; worked?: number; game?: Partial<Game>; events?: Event[]; wise?: Wise };
/** `small` is the strip in VS Code: the field alone, as wide and high as its place. */
type Options = { /** With a session, that one is shown. */ pick: (key: string, id?: string) => void; dress: (key: string) => void; say: (text: string) => void; changed: () => void; /** Shows a tool's quest. */ quest: (key: string) => void; small?: boolean };
type Planned = { id: string; key: string; title: string; kind: string; lane: string; arch: boolean };

/** The size of the field and where things stand on it: the ground's edge, and the monster's feet. */
/** On the ghosts page the picture fills the whole window (WIDE × DEEP), and the fight stands in it at OX, OY. */
let OX = 0, OY = 0, WIDE = 640, DEEP = 360;
let W = 640, H = 360, FLOOR = 232, FX = 490, FY = 298;
const ROLLING = 1.2;
/** Up to this many commits strike one by one when the page comes back; older ones strike together. */
/** Shorter than this, in milliseconds, is not away. */
const AWAY = 60_000;
const REPLAY = 3, SHOWN = 'doppelgeist.hunt.shown', STAND = 'doppelgeist.hunt.houses';
/** So many ghosts fit on the field. In the strip they stand from left to right like this. */
const ROOM = 5, ORDER: Part[] = ['rests', 'done', 'fights'];
const ZONES: [string, string, string, string][] = [['#1f2b4a', '#2f5a52', '#3f7a52', '#6a4f38'], ['#1b1730', '#33285a', '#46367a', '#3a3350'], ['#2a2140', '#4a3f66', '#55606a', '#4a4438'], ['#3a1a28', '#7a2f2f', '#a8503a', '#3f2a2a']];
/** The same places by day: clear morning, bright crystals, pale mist, and a warm evening on the fire hills. */
const DAYS: typeof ZONES = [['#cbe6ea', '#b7d3ae', '#7fb07a', '#dcc89d'], ['#d3e4ea', '#dcc6c4', '#8cc3c6', '#dfcfb6'], ['#dbe3dc', '#c6cbb9', '#98a48e', '#d6cab0'], ['#fbd9b0', '#ecbd96', '#cf9068', '#dfb98f']];
/** By day everything pales towards the colour of the page around it: the sky at the horizon, the far hills, the name plates. */
const HAZE = '#fbf3e2', EDGE = '#cbb994', DAY_CLODS = ['#b8a070', '#b9a588', '#b0a283', '#bb8c5f'];
/** Light letters made dark enough to read on that. */
const inks = new Map<string, string>();
function inked(c: string): string {
  const had = inks.get(c); if (had) return had;
  const hex = c.length === 4 ? c.replace(/[^#]/g, '$&$&') : c, n = c.startsWith('#') ? [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) : (c.match(/[\d.]+/g) ?? []).slice(0, 3).map((v) => Number(v) / 255), hi = Math.max(...n), lo = Math.min(...n), l = (hi + lo) / 2, d = hi - lo;
  const dark = d < 0.02 || l > 0.9 ? INKLINE : `rgb(${n.map((v) => Math.round(255 * (0.29 + ((v - l) / (d / 2)) * 0.29 * Math.min(1, d / (1 - Math.abs(2 * l - 1)))))).join()})`;
  inks.set(c, dark); return dark;
}
/** What flies up from the ground of each place when the monster lands. */
const CLODS = ['#a9825c', '#8f86c4', '#a39a86', '#c07a5a'];
const UNITS = ['', 'K', 'M', 'B', 'T', 'Qa', 'Qi', 'Sx', 'Sp', 'Oc', 'No', 'Dc'];
const fmt = (n: number): string => { if (n < 1000) return String(Math.floor(n)); const e = Math.floor(Math.log10(n) / 3), v = n / 1000 ** e; return e < UNITS.length ? (v < 100 ? Math.floor(v * 10) / 10 : Math.floor(v)) + UNITS[e]! : n.toExponential(1); };
/** XP as it flies up: a message gives half a one, which must not show as none. */
const part = (n: number): string => (n < 1000 ? String(Math.floor(n * 10) / 10) : fmt(n));
const times = (n: number): string => `×${n < 10 ? Math.round(n * 100) / 100 : fmt(n)}`;
const wait = (s: number): string => (s < 90 ? `${Math.ceil(s)}s` : s < 5400 ? `${Math.round(s / 60)} min` : s < 172800 ? `${Math.round(s / 360) / 10} h` : 'days');
const signed = (n: number): string => (n < 0 ? `− ${-n}` : `+ ${n}`);
/** What gives Wisdom, as the person reads it (dev/wisdom.mjs gives it). */
const WAYS: [string, string, number][] = [['proven', 'A requirement you agreed to passes all its checks', 2], ['approve', 'Approve a changed design, once a week in a project', 2], ['confirm', 'Look at a design again: still right, once a week', 1], ['fixed', 'What you said was wrong works now, or a failing test passes after your message, once a day in a project', 2], ['works', 'Try a result and say that it works, once a day in a project', 1], ['rule', 'Keep a rule, or commit a change to CLAUDE.md or a steering file, once a day in a project', 1], ['kept', 'Commit your work, once a day in a project', 1], ['agree', 'Decide about requirements, once a day in a project', 1]];
const DID: Record<string, string> = { agree: 'you agreed to', decide: 'you decided about', confirm: 'still right:', proven: 'now proven:', approve: 'you approved', review: 'you reviewed', fixed: 'works now, thanks to you:', works: 'you tried', rule: 'a rule from', kept: 'you kept' };
const WORK = { edit: 'changed files', test: 'passed a check', talk: 'answered you', commit: 'made a commit', works: 'works, you tried it' };

/** Monsters that float, by picture. */
const FLOATS = new Set([1, 7, 12, 25, 26, 28]);

export function createHunt(stage: HTMLElement, o: Options) {
  const canvas = el('canvas') as HTMLCanvasElement, g = canvas.getContext('2d')!; canvas.width = W; canvas.height = H; canvas.setAttribute('role', 'img');
  const gold = el('b', 'gold'), purse = button('', () => undefined, 'wise'), shared = el('div', 'back shared'), info = el('span', 'info'), show = el('input') as HTMLInputElement, sound = el('input') as HTMLInputElement, loud = el('input') as HTMLInputElement; show.type = sound.type = 'checkbox'; loud.type = 'range'; loud.min = '5'; loud.max = '100'; loud.ariaLabel = 'How loud'; loud.className = 'loud'; loud.hidden = true;
  const demo = el('input') as HTMLInputElement, demoLabel = el('label', '', demo, 'Preview special attacks'); demo.type = 'checkbox'; demoLabel.title = 'Every attack is a critical, and each monster in turn shows its special attack. Nothing counts meanwhile.';
  /** The last two lines of the fight, in a corner of the sky. A click shows the ones before them, and the rolls. */
  const list = el('ol'), latest = button('', () => { list.hidden = !list.hidden; log.classList.toggle('open', !list.hidden); drawLog(); placeLog(); list.scrollTop = list.scrollHeight; }, 'latest'), log = el('div', 'log', list, latest); list.hidden = true; list.tabIndex = 0; shared.hidden = true; shared.role = 'region'; shared.ariaLabel = 'All ghosts together'; purse.title = 'Wisdom and party training, shared by all ghosts'; purse.setAttribute('aria-expanded', 'false');
  log.onkeydown = (e) => { if (e.key === 'Escape' && !list.hidden) { latest.click(); latest.focus(); } };
  const open = button('Gear', () => { const key = tools.some((t) => t.key === selected) ? selected : party()[0]?.key; if (key) { o.dress(key); turnTo('gear'); } else o.say('There is no ghost to dress yet.'); }), hall = button('Trophies', () => showHall()), bar = el('div', 'bar', gold, purse, info, demoLabel, el('label', '', show, 'Show dice'), el('label', '', sound, 'Sound'), loud, themeButton(), hall, open);
  const small = !!o.small, calm = matchMedia('(prefers-reduced-motion: reduce)').matches; const field = el('div', 'field', canvas, ...(small ? [] : [log, shared])); stage.append(field, ...(small ? [] : [bar]));

  const fresh = (): Game => ({ money: 0, m: 0, hp: foeAt(0).hp, train: 0, dice: true, gear: {} });
  let game = fresh(), xp: Record<string, number> = {}, later: Record<string, number> = {}, week: Record<string, Week> = {}, tools: Tool[] = [], selected = '', loaded = false, dirty = false, clock = 0, order = 0;
  /** The attack in the air. A stance with several strikes makes one of these for each, `k` of `of`. */
  let turn: (Hit & { key: string; t: number; done: boolean; ac: number; effort: number; power: number; rolling: number; k: number; of: number; stance: string; cleaving: boolean; /** The monster a critical fell on, and whether that was the end of it. */ foe?: Foe; at?: number; beaten?: boolean; /** It comes from behind. */ sneaks: boolean; /** How much harder it hits because the round is longer. */ long: number; /** Its health before that. */ had?: number; /** Its swing was heard. */ heard?: boolean }) | null = null;
  // ---- what is heard: only on the page that leads, or two windows would sound at once. The strip is silent ----
  /** False while a page that was slowed catches up: all of it would sound together. */
  let prompt = true;
  const ears = createSound(() => (game.sound?.on && !small ? game.sound.v ** 1.6 : 0));
  const hear = (l: Note[], late = 0, much = 1): void => { if (leads && prompt && !small) ears.play(l, late, much); };
  /** What a ghost's weapon sounds like, as good as it is. */
  const weaponHeard = (key: string, what: 'swing' | 'hit' | 'crit'): Note[] => { const w = worn(key).w; return !w || !cls(key) ? FIST[what] : tiered(WEAPONS[armIn(key)][what], w, what === 'crit'); };
  const showSound = (): void => { sound.checked = !!game.sound?.on; loud.hidden = !game.sound?.on; if (document.activeElement !== loud) loud.value = String(Math.round((game.sound?.v ?? 0.5) * 100)); };
  /** Who was hit by the monster and will smite it, and whom a bard cheered on. */
  const stung = new Set<string>(); let cheered = '';
  /** What a class just did besides hitting, as it is shown: from whom, to whom, and since when; below zero it waits for the hit. */
  let deed: { what: Power; from: string; to: string; text: string; t: number; heard?: boolean } | null = null;
  /** Whose attack hit last, for a sneak attack to follow. */
  let struck = '';
  let floats: { text: string; x: number; y: number; c: string; t: number ; s?: number }[] = [];
  let lines: { who: string; sum: string; result: string; tone: string; /** The same in a few words, for the shut log. */ brief: [string, string] }[] = [];
  /** This page, whether it leads, and the last thing that happened which it has shown. */
  const me = Math.random().toString(36).slice(2, 12); let leads = false, shown = Number(localStorage.getItem(SHOWN)) || 0, touched = 0;
  /** What the person did here and is not in the file yet: until it is, no saved game takes the place of this one. */
  let asks = 0, unsaved = false;
  /** Commits on their way to the monster, the first one in the air. `ns` are their numbers in the log. */
  type Strike = { key: string; text: string; ns: number[]; t: number; done: boolean; damage: number; foe: ReturnType<typeof foeAt>; /** Which monster that is. */ at: number; beaten: boolean; /** It goes for the tool's quest, and the monster in front is only hit along with it. */ boss: boolean };
  let strikes: Strike[] = [];
  /** Commits that wait for the next strike of their project, and when each project struck last. */
  const waiting: Batch[] = [], lastly = new Map<string, number>();
  const dealt = (key: string, n: number): boolean => n <= Math.max(game.struck ?? 0, game.hits?.[key] ?? 0);
  /** The days with a commit and the results that worked so far, how far each house of the village stands, and how many the person has seen stand. */
  let worked = 0, homes: number[] = HOMES.map((_, i) => Number(i < (Number(localStorage.getItem(STAND)) || 0)));
  /** A first ghost and what it was given, until the saved game is here to take it. */
  let gift: { key: string; cls?: ClassKey } | null = null;
  function give(): void {
    if (!gift || !loaded) return; const { key, cls: k } = gift, c = classOf(k), w = worn(key); gift = null; if (!game.village) { game.village = { from: worked }; homes = HOMES.map(() => 0); localStorage.removeItem(STAND); }
    if (c && !cls(key)) { w.cls = c.key; w.arm = c.arms[0]; if (!w.own.w) w.w = w.own.w = 1; } dirty = true; void persist(true);
  }
  /** The houses, on their way up. One that was built while nobody looked goes up when the page is seen again. */
  function build(dt: number): void {
    if (!game.village || small || document.hidden) return; const n = rebuilt(worked, game.village.from), i = homes.findIndex((h, k) => k < n && h < 1); if (i < 0) return; const was = homes[i]!; homes[i] = Math.min(1, was + dt / 2);
    if (homes[i] === 1) { localStorage.setItem(STAND, String(i + 1)); o.say(i + 1 < HOMES.length ? `Your work holds, so a house stands again: ${i + 1} of ${HOMES.length}` : 'Your work holds, and the whole village stands again'); }
  }

  let wise: Wise = { all: 0, today: 0, most: 10, last: [] };
  /** The Wisdom that is left to pay with. */
  const wisdom = (): number => Math.max(0, wise.all - (game.spent ?? 0));
  const worn = (key: string): Gear => (game.gear[key] ??= { w: 0, h: 0, a: 0, own: { w: 0, h: 0, a: 0 } });
  const life = (key: string): Life => ((game.life ??= {})[key] ??= { h: 1 });
  const down = (key: string): boolean => !!game.life?.[key]?.down;
  /** Seconds until a ghost that is down comes back, as its sessions are now. */
  const until = (key: string): number => { const t = tools.find((x) => x.key === key); return (game.life?.[key]?.down ?? 0) / comesBack(mood(key), t ? working(t) : 0); };
  const cls = (key: string): Class | undefined => classOf(game.gear[key]?.cls);
  /** The health of a ghost and its armor class, with what its class adds. */
  const most = (key: string): number => Math.round(healthAt(level(key)) * (cls(key)?.health ?? 1) * (has(worn(key), 'tough') ? 1 + TOUGH_GAIN : 1)), guard = (key: string, armor = worn(key).a): number => armorClass(armor) + (cls(key)?.ac ?? 0);
  const level = (key: string): number => levelOf(xp[key] ?? 0).level;
  /** Feats a ghost may pick: of strength, and those that are only seen. */
  const picks = (key: string, n = level(key)): number => { const w = game.gear[key] ?? {}; return toPick(w, n) + epicToPick(w, n) + looksToPick(w, n); };
  /** Kept until the sessions are read again: it is asked for many times a frame. */
  let moods: Map<string, Mood> | null = null;
  const working = (t: Tool): number => t.sessions.filter((s) => s.live && runs(s.state)).length;
  const mood = (key: string): Mood => (moods ??= moodsOf(tools.filter((t) => !t.hidden).map((t) => ({ key: t.key, working: working(t), waiting: t.sessions.filter((s) => s.live && s.state === 'needs' && (s.asks ?? !!s.question)).length, result: t.needs > 0 || (later[t.key] ?? 0) > 0, open: t.sessions.filter((s) => s.live).length, last: Math.max(0, ...t.sessions.map((s) => s.last || s.since)) })))).get(key) ?? 'sleeps';
  /** In the preview everybody fights. */
  const effort = (t: Tool): number => Math.max(trial === null ? 0 : 1, strength(mood(t.key), working(t))) * (rallied(t.key) ? RALLY_GAIN : 1) * ((game.fresh?.[t.key] ?? 0) > Date.now() ? (has(worn(t.key), 'watch') ? WATCH_GAIN : 1) * (1 + helps(t.key, 'lantern') / 100) : 1);
  /** What the charm a ghost carries adds. */
  const helps = (key: string, what: CharmKey): number => adds(game.gear[key]?.charm, game.charms, what);
  const rallied = (key: string): boolean => (game.rally?.[key] ?? 0) > Date.now();
  const power = (key: string, m = game.m, build: Gear = worn(key)): number => might(level(key), build) * (cls(key)?.damage ?? 1) * epicTimes(build) * (foeAt(m).boss ? 1 + helps(key, 'tooth') / 100 : 1);
  const inspired = (key: string): boolean => fighters().some((t) => t.key !== key && has(worn(t.key), 'inspire'));
  /** How a ghost attacks: its stance and feats, and the sure hand of its class. */
  const style = (key: string, build: Gear = worn(key)): ReturnType<typeof attacking> => { const f = attacking(build, inspired(key)); return { ...f, mods: aims(cls(key), f.mods) }; };
  /** Average damage of one turn against the monster now, for a ghost with what it has learned or would learn. */
  const perTurn = (key: string, hard: number, build: Gear = worn(key), m = game.m): number => { const f = style(key, build), does = cls(key)?.power; if (does === 'cheer') f.mods.aim = (f.mods.aim ?? 0) + CHEER; /* It makes the next one better, which is worth as much */ return (does === 'again' ? 1 + AGAIN_ODDS * AGAIN : does === 'smite' ? 1 + SMITES * SMITE : 1) * f.strikes * perAttack(build, game.train, foeAt(m).ac, hard * power(key, m, build) * f.part, f.mods) * (has(build, 'cleave') ? 1 + CLEAVE_GAIN / 2 : 1); };
  /** The same without stances and feats: those ask who is on the field. */
  const bare = (t: Tool): number => perAttack(worn(t.key), game.train, foeAt(game.m).ac, (effort(t) || 0.01) * power(t.key)); // Who works comes first
  /** Who gets a place first: work, a question, a result to look at, rest. */
  const first = (key: string): number => ['works', 'waits', 'done', 'camps', 'sleeps'].indexOf(mood(key));
  /** The tools that are off on their quest, in a fight of their own. The strip keeps them in the one fight. */
  const hunting = (): string[] => (small ? [] : hunters(tools.filter((t) => !t.hidden).map((t) => t.key), game.quests));
  /** How far the quest fight is from the main scene: 0 is in front, 1 in the far corner. */
  let aside = 1, settled = false;
  const cornered = (): boolean => aside >= 1;
  const questMiddle = (n: number): number => (n > 1 ? 320 : 364);
  /** Where the ghost or the boss of a hunting tool is drawn now; null for a tool that is not hunting. */
  const duelOf = (key: string): { ghost: [number, number]; boss: [number, number]; tall: number; size: number } | null => { const l = hunting(), i = l.indexOf(key); if (i < 0) return null; const d = duelPlaces(l.length)[i]!, on = placed(aside, questMiddle(l.length)); return { ghost: on.at(d.ghost), boss: on.at(d.boss), tall: 43 * d.size * on.s, size: d.size }; };
  /** Who is on the field: up to five ghosts that did not go home, the strongest first. */
  function party(): Tool[] {
    const away = hunting(); return tools.filter((t) => !t.hidden && mood(t.key) !== 'sleeps' && !away.includes(t.key)).sort((a, b) => first(a.key) - first(b.key) || bare(b) - bare(a) || a.name.localeCompare(b.name)).slice(0, ROOM).sort((a, b) => a.name.localeCompare(b.name));
  }
  /** Who takes turns: those with a session at work that are not down. */
  const fighters = (): Tool[] => party().filter((t) => (trial !== null || mood(t.key) === 'works') && !down(t.key));
  /** What the field does without work: it holds while a session waits for the person, shows the results that wait for a look, and camps when nobody is awake. */
  const quiet = (): 'holds' | 'done' | 'camps' | null => { if (trial !== null || !loaded) return null; const l = party().map((t) => mood(t.key)); return l.includes('works') ? null : l.includes('waits') ? 'holds' : l.includes('done') ? 'done' : l.includes('camps') ? 'camps' : null; };
  /** Who is drawn: all of them, or in the strip as many as fit, this window's own first. */
  const onField = (): Tool[] => { if (!loaded) return []; /* Who rests and who shows a result is known with the game */ const p = party(); if (!small) return p; const n = Math.max(1, Math.floor((FX - 80) / 92)); return p.length <= n ? p : [...p].sort((a, b) => Number(b.here) - Number(a.here)).slice(0, n); };
  /** What a ghost on the field does there. In the preview all fight. */
  const roleOf = (key: string): Part => { const m = mood(key); return trial !== null || m === 'works' || m === 'waits' ? 'fights' : m === 'done' ? 'done' : 'rests'; };
  /** Where each stands now, on its way to its place, and since when one is glad. */
  /** How large each is drawn: smaller in the far camp. */
  const sizes = new Map<string, number>(), stands = new Map<string, [number, number]>(), glad = new Map<string, number>();
  const spot = (key: string): [number, number] => duelOf(key)?.ghost ?? stands.get(key) ?? placeOf(key);
  function stroll(dt: number): void {
    const l = onField(), camp = campOf(l.map((t) => roleOf(t.key))); for (const k of [...stands.keys()]) if (!l.some((t) => t.key === k)) { stands.delete(k); sizes.delete(k); }
    for (const t of l) { const to = placeOf(t.key), at = stands.get(t.key); stands.set(t.key, !at || calm || small ? to : walk(at, to, dt)); const is = sizes.get(t.key), be = !small && roleOf(t.key) === 'rests' ? camp.size : 1; sizes.set(t.key, is === undefined || calm || Math.abs(be - is) <= dt * 0.4 ? be : is + Math.sign(be - is) * dt * 0.4); }
  }
  /** The place of a ghost. One that is not on the field comes in from the side, for its strike. */
  const placeOf = (key: string): [number, number] => { const p = small ? [...onField()].sort((a, b) => ORDER.indexOf(roleOf(a.key)) - ORDER.indexOf(roleOf(b.key))) : onField(), i = p.findIndex((t) => t.key === key); if (small) return i < 0 ? [FX - 150, FY] : [FX - 150 - (p.length - 1 - i) * Math.min(120, (FX - 200) / Math.max(1, p.length - 1)), FY - 2 - (i % 2) * 4]; return i < 0 ? [350, 334] : placesFor(p.map((t) => roleOf(t.key)))[i]!; };
  const name = (key: string): string => tools.find((t) => t.key === key)?.name ?? '';
  const float = (text: string, x: number, y: number, c = '#ffd36b', late = 0, s = 11): void => { if (floats.length < 30) floats.push({ text, x, y, c, t: 1.4 + late, s }); };
  /** Average damage a second against the monster now. */
  const rate = (): number => { const p = fighters(); return !p.length ? 0 : p.reduce((n, t) => n + perTurn(t.key, effort(t)), 0) / ROUND; };
  // ---- which monster ----
  /** The farthest monster they came to. */
  const far = (): number => game.far?.m ?? game.m;
  /** Seconds these ghosts need for a monster with a session at work each. */
  const pace = (keys: string[], build = worn): Pace => (m) => foeAt(m).hp / (keys.map((k) => perTurn(k, 1, build(k), m)).sort((a, b) => b - a).slice(0, ROOM).reduce((n, d) => n + d, 0) / ROUND);
  /** The ghosts that are awake: one that needs you counts in full, or the monster would change with every question. */
  const awake = (): Pace | null => { const off = hunting(), l = tools.filter((t) => !t.hidden && !off.includes(t.key) && (mood(t.key) === 'works' || (t.needs > 0 && mood(t.key) !== 'sleeps'))).map((t) => t.key); return l.length ? pace(l) : null; };
  /** The strongest ghost there ever was, wherever it is now, by itself. A retired one counts with the gear it had. */
  const strongest: Pace = (m) => Math.min(...[...new Set([...Object.keys(game.gear), ...Object.keys(xp)])].map((k) => pace([k])(m)), ...Object.entries(game.retired ?? {}).map(([k, r]) => pace([k], () => ({ ...worn(k), ...r.gear }))(m)));
  /** The monster goes with the ghosts that are awake. With nobody awake it stays. */
  function match(): void {
    const group = leads && loaded && trial === null ? awake() : null; if (!group) return; const was = foeAt(game.m).name, since = game.hard, went = settle(game, Date.now(), group, strongest); if (went || since !== game.hard) dirty = true; if (!went) return;
    const is = foeAt(game.m).name, why = went === 'far' ? 'strong enough again' : `${was} is too strong for who is awake`; note('Party', why, `now ${is}`, 'xp', [went === 'far' ? 'Strong enough again' : 'A monster that fits', is]);
    if (!small) o.say(went === 'far' ? `Strong enough again: back to ${is}` : `${was} waits for stronger ghosts. Now: ${is}`); void persist();
  }

  function note(who: string, sum: string, result: string, tone: string, brief: [string, string] = [who, result]): void { lines.unshift({ who, sum, result, tone, brief }); lines.length = Math.min(lines.length, 60); if (!small) drawLog(); }
  /** The newest line is the lowest, as in a chat. */
  function drawLog(): void {
    const open = !list.hidden, low = list.scrollHeight - list.scrollTop - list.clientHeight < 30, at = list.scrollTop;
    const said = (tag: 'li' | 'span', l: (typeof lines)[number]): HTMLElement => el(tag, 'said-in', el('b', '', open ? l.who : l.brief[0]), el('span', '', open ? l.sum : ''), el('em', l.tone, open ? l.result : l.brief[1]));
    latest.replaceChildren(...(lines.length ? lines.slice(0, 2).reverse().map((l) => said('span', l)) : [el('span', 'said-in', 'No attack yet.')])); latest.setAttribute('aria-expanded', String(open)); latest.title = open ? 'Show only the last two lines' : 'Show the whole combat log';
    if (open) { list.replaceChildren(...(lines.length > 2 ? lines.slice(2).reverse().map((l) => said('li', l)) : [el('li', '', 'Nothing before this.')])); list.scrollTop = low ? list.scrollHeight : at; }
  }
  /** Below the quest's bar, where the two would meet. */
  function placeLog(): void {
    log.style.top = '14px';
  }
  if (!small) drawLog();

  // ---- the preview: criticals and special attacks one after the other, and nothing counts ----
  /** The monster that shows its attack, while the preview is on. */
  let trial: number | null = null, paused = 0;
  const front = (): Foe => foeAt(trial ?? game.m);
  demo.onchange = () => {
    turn = slammed = null; floats = []; if (demo.checked) { paused = since; since = 0; trial = game.m % MONSTERS; } else { since = paused; trial = null; }
    note('Preview', demo.checked ? 'criticals and special attacks, one after the other' : 'over', demo.checked ? 'nothing counts' : 'the fight goes on', 'xp', demo.checked ? ['Preview: all attacks', 'nothing counts'] : ['Preview over', 'the fight goes on']);
  };

  // ---- how a class attacks ----
  const armIn = (key: string): ArmKey => armOf(cls(key) ?? CLASSES[0]!, game.gear[key]?.arm);
  /** The attack of a ghost with a class. Bare hands go like a sword. */
  const swing = (key: string): (typeof ARM)[ArmKey] => ARM[worn(key).w ? armIn(key) : 'sword'];
  /** How much faster than drawn an attack goes, to strike when the die rests and be over with the turn. */
  const speed = (t: { key: string; rolling: number; of: number }): number => { const a = swing(t.key), n = Math.max(1, fighters().length); return Math.max(1, a.hits[0]! / t.rolling, (a.time - a.hits[0]!) / Math.max(0.1, roundLength(n) / n / t.of - t.rolling)); };
  /** Where in its attack the ghost whose turn it is stands, in seconds of the drawing; -1 before and after. */
  const swinging = (): number => { if (!turn) return -1; const a = swing(turn.key), at = (turn.t - turn.rolling) * speed(turn) + a.hits[0]!; return at < 0 || at > a.time ? -1 : at; };
  /** Draws a ghost with its feet at y: one with a class in its own gear and pose. */
  const figure = (t: Tool, look: Face, swung: boolean, x: number, y: number, at = -1): void => { const c = cls(t.key); if (!c) put(hero(t.look, worn(t.key), look, swung), x + 9, y, 1); else g.drawImage(classHero(t.look, c.key, armIn(t.key), worn(t.key), look, at, clock), Math.round(x - MID), Math.round(y - 18 - FEET)); };
  /** The same, moved by a look: larger with a golden edge, or turned round. */
  const grown = (t: Tool, look: Face, x: number, y: number, at: number, m: Moved): void => { g.save(); g.translate(Math.round(x), Math.round(y - 18)); g.scale(m.flip ? -m.grow : m.grow, m.grow); if (m.grow > 1.05) { g.shadowColor = '#ffd36b'; g.shadowBlur = 14; } figure(t, look, false, 0, 18, at); g.restore(); };
  /** During a Commit Strike the weapon is held high, then down. */
  const held = (key: string, t: number): number => { const h = swing(key).hits[0]!; return t < LAND ? (t < 0.7 ? h * 0.6 : -1) : t < LAND + 0.5 ? h + 0.04 : -1; };

  /** The finishing move of a turn that rolled a critical, when a weapon and a class are there to make it. */
  const moveOf = (t: NonNullable<typeof turn>): (typeof CRITS)[ArmKey] | null => (t.crit && worn(t.key).w && cls(t.key) ? CRITS[armIn(t.key)] : null);
  /** Where the ghost is during a move in which it takes part. Before that it stands and waits for the die. */
  const stars = (key: string): Hero | null => { const t = turn; if (!t || t.key !== key || strikes[0] || slammed) return null; const move = moveOf(t); if (!move?.hero) return null; const k = t.t - t.rolling; return !t.done || k < 0 ? heroOf({ ...move, hero: () => ({}) }, 0) : k < CRIT ? heroOf(move, k) : null; };
  /** The move that is on now, and how far. */
  const finishing = (): { t: NonNullable<typeof turn>; move: (typeof CRITS)[ArmKey]; k: number } | null => { const t = turn, move = t?.done && !strikes[0] && !slammed ? moveOf(t) : null, k = t ? t.t - t.rolling : 0; return t && move && k < CRIT ? { t, move, k } : null; };
  /** What the class of the ghost whose attack just landed does besides, and the damage that adds. It is seen `late` seconds from now. */
  function besides(t: NonNullable<typeof turn>, late: number): number {
    const what = cls(t.key)?.power, real = trial === null, show = (to: string, text: string, after = late): void => { deed = { what: what!, from: t.key, to, text, t: -after }; }, up = fighters(); if (!what) return 0;
    if (what === 'luck') { if (t.crit && t.roll < 20) show(t.key, `${t.roll} is lucky!`, 0); return 0; }
    if (what === 'cheer') { if (t.k + 1 < t.of) return 0; const next = up[order % Math.max(1, up.length)] ?? up[0]; if (next) { if (real) cheered = next.key; show(next.key, `+${CHEER} to hit`); } return 0; }
    if (!t.ok) return 0;
    if (what === 'heal') { const hurt = party().filter((x) => !down(x.key)).sort((a, b) => life(a.key).h - life(b.key).h)[0]; if (!hurt || (real && life(hurt.key).h >= 1)) return 0; const l = life(hurt.key), was = l.h; if (real) l.h = Math.min(1, l.h + HEAL / t.of); show(hurt.key, `+${Math.max(1, Math.round((real ? l.h - was : HEAL) * most(hurt.key)))} health`); return 0; }
    if (what === 'again' ? real && Math.random() >= AGAIN_ODDS : real && !stung.delete(t.key)) return 0;
    const more = Math.max(1, Math.round(t.damage * (what === 'again' ? AGAIN : SMITE * t.of))); show(t.key, `${what === 'again' ? 'free punch' : 'smite'} -${fmt(more)}`, what === 'again' ? late + 0.05 : Math.max(0, late - 0.1)); return more;
  }
  // ---- what the feats look like ----
  /** Looks that are being shown: a critical, a victory or a commit, since when, and when it lands. A person may ask to see one. */
  let played: { look: LookFeat; who: string; at: number; hit: number; tried?: boolean }[] = [];
  /** Feats of strength that just did something. */
  let moments: { what: FeatKey; key: string; at: number; to?: string }[] = [];
  /** Who comes in with an entrance, and since when. */
  const entered = new Map<string, { look: LookFeat; at: number }>();
  /** A weapon or an aura the person tries on. */
  let tried: { who: string; look: LookFeat; until: number } | null = null;
  /** The monster whose first hit a ghost has parried. */
  const parried = new Map<string, number>();
  const lookAt = (who: string, group: Group): LookFeat | undefined => (tried?.who === who && tried.look.group === group && clock < tried.until ? tried.look : shows(worn(who), group));
  const watched = (): boolean => prompt && !document.hidden;
  const moment = (what: FeatKey, key: string, late = 0, to?: string): void => { if (watched() && moments.length < 12) moments.push({ what, key, at: clock + late, to }); };
  /** Shows a look on the field, whatever goes on there. */
  function demoOf(who: string, look: LookFeat): void {
    played = played.filter((x) => !x.tried); entered.delete(who); tried = null; if (look.group === 'enter') entered.set(who, { look, at: clock }); else if (look.group === 'weapon' || look.group === 'aura') tried = { who, look, until: clock + 6 }; else played.push({ look, who, at: clock, hit: look.group === 'crit' ? 0.7 : look.group === 'commit' ? 1.1 : 0, tried: true });
  }
  /** Ends what a look was showing of itself. */
  function undemo(who: string): void { played = played.filter((x) => !(x.tried && x.who === who)); entered.delete(who); if (tried?.who === who) tried = null; }
  /** Where a look takes a ghost right now. */
  function movedBy(key: string, x: number, y: number, u: number): Moved | null {
    const e = entered.get(key); if (e && clock - e.at < ENTERS) return entering(e.look.key, clock - e.at); const p = played.find((v) => v.who === key && v.tried), s = strikes[0];
    if (s?.key === key) { const l = lookAt(key, 'commit'); const m = l ? striking(l.key, s.t - LAND, (s.boss ? bossSpot(s.key).x : FX) - x, (s.boss ? bossSpot(s.key).y : FY) - y, small) : null; return m && m.grow > 1.05 ? { ...m, grow: m.grow * (1 + 0.06 * more(s.ns.length)) } : m; }
    if (falls && !falls.again && falls.by === key && falls.t > 0 && falls.t < WON) { const l = lookAt(key, 'kill'); return l ? winning(l.key, falls.t, FX - x, u) : null; }
    return p?.look.group === 'kill' ? winning(p.look.key, clock - p.at, FX - x, u) : p?.look.group === 'commit' ? striking(p.look.key, clock - p.at - p.hit, FX - x, FY - y, small) : null;
  }
  function land(): void {
    const t = turn!, w = worn(t.key); t.done = true; dirty = true; struck = t.ok ? t.key : ''; if (cheered === t.key && t.k + 1 >= t.of) cheered = '';
    // A weapon that strikes several times shows a part of the damage for each; it is one roll all the same
    const a = swing(t.key), move = moveOf(t), hits = t.ok && w.w && cls(t.key) && !move ? a.hits : [0], part = (i: number): number => Math.round((t.damage * i) / hits.length);
    hits.forEach((h, i) => { const d = part(i + 1) - part(i); if (!t.ok || d) float(t.ok ? `-${fmt(d)}` : 'MISS', move && !small ? FX + (front().boss ? 116 : 96) : FX + t.k * 26 + i * 16, move && !small ? 226 : (small ? FY - 48 : 196) - t.k * 12 - i * 6, t.crit ? '#ffd36b' : t.ok ? '#fff' : '#b7b0d0', move ? move.hit : (h - hits[0]!) / speed(t), t.crit && !small ? 24 : t.crit ? 15 : 11); });
    if (!t.ok) hear(MISS, 0, 0.6); else if (move) hear(weaponHeard(t.key, 'crit'), 0, 0.9); else hits.forEach((h) => hear(weaponHeard(t.key, 'hit'), (h - hits[0]!) / speed(t), t.crit ? 0.95 : 0.65)); if (t.ok && t.crit && !move) hear(FIST.crit, 0, 0.8);
    const late = move?.hit ?? 0, star = t.crit && move ? lookAt(t.key, 'crit') : undefined; if (star && watched()) played.push({ look: star, who: t.key, at: clock, hit: late });
    if (t.again) moment('lucky', t.key); if (t.crit && t.roll === 19 && has(w, 'crit')) moment('crit', t.key);
    if (t.ok) { if (stanceOf(w)?.key === 'power') moment('power', t.key, late); if (t.cleaving) moment('cleave', t.key, late); if (t.sneaks) moment('sneak', t.key, late); if (has(w, 'treasure')) moment('treasure', t.key, late); }
    if (has(w, 'inspire') && !t.k) { const l = fighters(), other = l[order % Math.max(1, l.length)]; if (other && other.key !== t.key) moment('inspire', t.key, 0, other.key); }
    const more = besides(t, move ? move.hit + 0.15 : (hits.at(-1)! - hits[0]!) / speed(t) + 0.1); if (trial !== null) { t.foe = front(); t.had = t.foe.hp; t.beaten = false; return; }
    note(`${name(t.key)} → ${foeAt(game.m).name}`, `${t.stance ? `${t.stance}${t.of > 1 ? ` ${t.k + 1}/${t.of}` : ''}: ` : ''}${t.again ? 'low roll, rolled again: ' : ''}d20 ${t.roll} ${signed(t.aim)} = ${t.roll + t.aim} vs AC ${t.ac}`, !t.ok ? (t.roll === 1 ? 'natural 1, miss' : 'miss') : `${t.crit ? `NATURAL ${t.roll}` : 'hit'}: ${t.dice}${t.power === 1 ? '' : ` ${times(t.power)}`}${t.long === 1 ? '' : ` ${times(t.long)} long round`}${t.cleaving ? ` ${times(1 + CLEAVE_GAIN)} cleave` : ''}${t.effort === 1 ? '' : ` at ${Math.round(t.effort * 100)}%`} = ${fmt(t.damage)} damage${more ? ` + ${fmt(more)} ${cls(t.key)?.power === 'smite' ? 'smite' : 'free punch'}` : ''}`, !t.ok ? 'miss' : t.crit ? 'crit' : 'hit', [`${name(t.key)} ${t.crit ? 'hits critically' : t.ok ? 'hits' : 'attacks'}`, t.ok ? `${fmt(t.damage + more)} damage` : 'miss']);
    const won = wins; t.at = game.m; t.foe = foeAt(game.m); t.had = game.hp; hurt(t.key, t.damage + more, has(w, 'cleave'), { late: move?.hit, after: move ? CRIT : 0.15 }); t.beaten = wins > won;
  }
  /** Monsters beaten since the page opened: the next one can be an easier one. */
  let wins = 0;
  /** Damage past the last of a monster's health earns nothing and is lost, unless it goes on to the next. */
  function hurt(key: string, damage: number, on: boolean, { late = 0, after = 0.35, how = weaponOf(key) } = {}): void {
    const w = worn(key), unseen = document.hidden && trial === null, had = game.money; dirty = true;
    for (let left = damage, n = 0; left > 0 && n < 50; n++) {
      const m = game.m, foe = foeAt(m), dealt = Math.min(left, game.hp);
      game.money += goldFor(dealt, foe.hp) * (has(w, 'treasure') ? 1 + TREASURE_GAIN : 1) * (1 + helps(key, 'coin') / 100); game.hp -= dealt; left -= dealt;
      if (game.hp <= 0) {
        game.money += bounty(foe.hp); wins++; if (unseen) { const l = (game.missed ??= { since: hid, n: 0, gold: 0, last: [] }); l.n++; l.last = [...l.last, { m, key, how }].slice(-REPLAY); } else if (!falls) { falls = { foe, at: m, t: -after, by: key }; hear(goesHeard(GOINGS[foe.art]!.how, foe.art, foe.boss), after); } onward(game, awake(), strongest); for (const l of Object.values(game.life ?? {})) if (!l.down) l.h = Math.min(1, l.h + REST); float(`+${fmt(bounty(foe.hp))} gold`, FX - 20, small ? FY - 80 : 140, '#ffd36b', late);
        note('Party', `${foe.name} is beaten`, `bounty ${fmt(bounty(foe.hp))} gold`, 'crit', [`${foe.name} is beaten`, `+${fmt(bounty(foe.hp))} gold`]); o.say(`${foe.name} is beaten! Next: ${foeAt(game.m).name}`);
      }
      if (!on) break;
    }
    if (unseen && game.missed) game.missed.gold += game.money - had;
  }
  /** What a ghost fights with, in a word. */
  const weaponOf = (key: string): string => (!worn(key).w ? 'bare hands' : cls(key) ? ARMS[armIn(key)].kind : 'its weapon');

  // ---- how a monster goes, and what was missed ----
  /** The monster that goes right now: everybody waits until it is gone. `t` starts below zero, while the last blow is still seen. */
  let falls: { foe: Foe; at: number; t: number; /** Who beat it. */ by?: string; /** It is only shown again. */ again?: boolean } | null = null;
  /** The ones to show again, and since when nobody sees this page. */
  let replays: number[] = [], hid = Date.now();
  /** True while the fight waits for it. */
  function fallStep(dt: number): boolean {
    if (!falls) { if (!replays.length || slammed || strikes[0]?.t) return false; const m = replays.shift()!; const foe = foeAt(m); falls = { foe, at: m, t: -0.6, again: true }; hear(goesHeard(GOINGS[foe.art]!.how, foe.art, foe.boss), 0.6); }
    falls.t += dt; if (falls.t < FALLEN + 0.3) return falls.t >= 0 || !!falls.again;
    falls = null; if (turn?.done) turn = null; if (!replays.length) skip.hidden = true; return false;
  }
  const skip = button('Skip', () => { replays = []; if (falls?.again) { falls = null; ears.stop(); } skip.hidden = true; }, 'skip'), recap = el('div', 'back'); skip.hidden = recap.hidden = true; if (!small) field.append(skip, recap);
  const shut = (): void => { recap.hidden = true; recap.replaceChildren(); };
  recap.setAttribute('role', 'region'); recap.ariaLabel = 'While you were away'; recap.onclick = (e) => e.stopPropagation(); skip.addEventListener('click', (e) => e.stopPropagation()); recap.onkeydown = (e) => { if (e.key === 'Escape') shut(); };
  /** Tells who was beaten while nobody looked, once the page is seen again. */
  function welcome(): void {
    const x = game.missed; if (!x || small || document.hidden || !leads || !loaded) return; delete game.missed; dirty = true; const away = Date.now() - x.since; if (!x.n || away < AWAY) return;
    const more = x.n - x.last.length, rows = x.last.map(({ m, key, how }) => { const f = foeAt(m), i = new Image(); i.src = face(f.art, f.hue); i.alt = ''; return el('li', '', i, el('div', '', el('b', '', f.name), el('small', '', `${GOINGS[f.art]!.say}. Last hit: ${name(key) ? `${name(key)}, ` : ''}${how}`))); });
    const see = button('Watch the endings', () => { replays = x.last.map((l) => l.m); shut(); skip.hidden = false; }, 'main'), close = button('Close', shut);
    recap.replaceChildren(el('h2', '', 'While you were away'), el('p', '', `${wait(away / 1000)}: your ghosts beat ${x.n} ${x.n === 1 ? 'monster' : 'monsters'} and earned ${fmt(x.gold)} gold.`), el('ul', '', ...rows), ...(more ? [el('small', '', `And ${more} more before ${x.last.length === 1 ? 'it' : 'them'}.`)] : []), el('div', 'does', see, close)); recap.hidden = false;
  }

  /** What a commit does to the monster now. Several at once do that much more, and what is left goes to the next. */
  function strikeNow(key: string, n: number): number { return strikeDamage(worn(key), game.train, power(key) * (rallied(key) ? RALLY_GAIN : 1), foeAt(game.m).hp) * n * (1 + helps(key, 'quill') / 100); }
  /** Deals the strikes among `ns` that no page has dealt yet. Only the page that leads does. */
  function deal(key: string, ns: number[], keep = true): number { const open = ns.filter((n) => !dealt(key, n)); if (!leads || !open.length) return 0; const d = strikeNow(key, open.length), q = quest(key), ours = q ? open.filter((n) => belongs(q, n)).length : 0; if (q && ours) wear(q, 'commit', ours); hurt(key, d, open.length > 1, { how: 'Commit Strike' }); (game.hits ??= {})[key] = Math.max(...open); dirty = true; if (keep) void persist(); return d; }
  let landed: { n: number; tool: string }[] = [];
  function strikeStep(dt: number): boolean {
    if (!strikes.length) { const b = nextUp(waiting, lastly, clock); if (b) { lastly.set(b.key, clock); strikes.push({ ...b, t: 0, done: false, damage: 0, foe: foeAt(game.m), at: game.m, beaten: false, boss: false }); } }
    const s = strikes[0]; if (!s) return false; if (!s.t) { hear(STRIKE); back(s.key, 'its commit brought it back'); s.foe = foeAt(game.m); s.at = game.m; const q = quest(s.key); s.boss = !!q && !q.chest && s.ns.at(-1)! > q.since && (small || hunting().includes(s.key)); } s.t += dt;
    if (!s.done && s.t >= LAND) { s.done = true; const won = wins, would = strikeNow(s.key, s.ns.length); s.damage = deal(s.key, s.ns); if (!s.damage) { s.damage = would; landed.push(...s.ns.map((n) => ({ n, tool: s.key }))); } s.beaten = wins > won; if (s.boss) { const [mx, my] = small || cornered() ? [FX, small ? FY - 48 : 196] : placed(1, 300).at([FX, 170]); float(`-${fmt(s.damage)}`, mx, my, '#d5fff6'); o.changed(); } note(`${name(s.key)} → ${s.foe.name}`, s.ns.length > 1 ? `Commit Strike of ${s.ns.length} commits` : `Commit Strike${s.text ? `: “${s.text}”` : ''}`, `${fmt(s.damage)} damage`, 'crit', [`${name(s.key)}: Commit Strike${s.ns.length > 1 ? ` ×${s.ns.length}` : ''}`, `${fmt(s.damage)} damage`]); }
    if (s.t >= OVER) strikes.shift(); return true;
  }
  // ---- the monster strikes back ----
  /** The blow in the air: one roll for each ghost, dealt when the wave reaches it. */
  let slammed: { t: number; foe: string; /** Its dangerous attack, when it is that. */ danger?: Danger; way: Way; hits: (Blow & { key: string; at: number; done: boolean })[] } | null = null, since = 0;
  /** When a ghost was thrown, went down or came back, on this page's clock. */
  const threw = new Map<string, number>(), fell = new Map<string, number>(), rose = new Map<string, number>();
  function back(key: string, why: string): void { if (!down(key)) return; game.life![key] = { h: 1 }; rose.set(key, clock); fell.delete(key); dirty = true; note(name(key), why, 'back in the fight', 'xp'); }
  /** Special attacks that wait until somebody looks, by picture. */
  const owed = new Set<number>();
  /** The field as an attack sees it. The attacks are drawn for the big one: `u` is how much smaller the strip shows them. */
  function stageOf(foe: Foe, to: [number, number][]): { u: number; o: Scene } {
    const big = foe.boss ? 4 : 3, u = small ? sizeOf(foe.boss) / big : 1; return { u, o: { x: FX / u, y: FY / u, tall: 43 * big, to: to.map(([x, y]) => [x / u, y / u]), left: -OX / u, w: (WIDE - OX) / u } };
  }
  function startSlam(): void {
    since = 0; turn = null; const foe = front(), known = trial !== null || !!game.seen?.includes(foe.art), way = BLOWS[foe.art]!; let bad = trial !== null || Math.random() < dangerOdds(game.m, foe.boss) || owed.has(foe.art);
    if (bad && !known) { if (document.hidden) { owed.add(foe.art); bad = false; } else { owed.delete(foe.art); game.seen = [...(game.seen ?? []), foe.art]; dirty = true; } } // The first one waits to be seen
    const danger = bad ? DANGERS[foe.art] : undefined, there = fighters(), { u, o: field } = stageOf(foe, there.map((t) => spot(t.key))), when = (x: number): number => (danger ? danger.at(Math.max(0, Math.min(1, (FX - x) / FX))) : KINDS[way.kind]!.at(x / u, field));
    hear((danger ? DANGERS_HEARD : BLOWS_HEARD)[foe.art]!, 0, danger ? 1 : 0.8);
    slammed = { t: 0, foe: foe.name, way, ...(danger ? { danger } : {}), hits: there.map((t) => ({ ...blow(trial ?? game.m, foe.boss, guard(t.key), most(t.key), Math.random, !!danger), key: t.key, at: when(spot(t.key)[0]), done: false })) };
  }
  function slamStep(dt: number): boolean {
    const s = slammed; if (!s) return false; s.t += dt;
    for (const h of s.hits) if (!h.done && s.t >= h.at) {
      h.done = true; const [x, y] = spot(h.key), seen = onField().some((t) => t.key === h.key); if (down(h.key) || (trial === null && mood(h.key) !== 'works')) continue; dirty = true; // One whose work just ended is out of it
      const learned = worn(h.key), parry = trial === null && h.ok && has(learned, 'parry') && parried.get(h.key) !== game.m; if (parry) { parried.set(h.key, game.m); h.ok = false; moment('parry', h.key); }
      const dead = trial === null && h.ok && wound(life(h.key), h.damage / most(h.key)); hear(h.ok ? HURT : BLOCK, 0, 0.7); if (dead) hear(DOWN_HEARD, 0.15); if (h.ok) { threw.set(h.key, clock); if (trial === null && !dead) stung.add(h.key); } if (dead) { fell.set(h.key, clock); rose.delete(h.key); }
      if (h.ok && has(learned, 'tough')) moment('tough', h.key); if (seen) float(h.ok ? `-${h.damage}` : parry ? 'PARRIED' : 'BLOCKED', x, y - (small ? 60 : 102), h.ok ? '#ff8a7a' : '#d5dcff');
      if (trial === null) note(`${s.foe}${s.danger ? `, ${s.danger.name}` : ''} → ${name(h.key)}`, `d20 ${h.roll} ${signed(h.aim)} = ${h.roll + h.aim} vs AC ${h.ac}`, h.ok ? `${h.crit ? 'NATURAL 20' : 'hit'}: ${h.damage} damage${dead ? ', and it is down' : ''}` : parry ? 'parried, the first hit of this monster' : 'blocked', h.ok ? 'hurt' : 'miss', [`${s.danger?.name ?? s.foe} ${dead ? 'beats' : h.ok ? 'hits' : 'misses'} ${name(h.key)}`, h.ok ? `−${h.damage}` : parry ? 'parried' : 'blocked']);
      if (trial === null && h.ok && !dead && has(learned, 'riposte') && Math.random() < RIPOSTE_ODDS) riposte(h.key);
      if (dead && !small) o.say(`${name(h.key)} is down. ${mood(h.key) === 'works' ? 'Its working session brings it back soon' : 'A working session brings it back faster'}`);
    }
    if (s.t >= (s.danger ? SPENT : lasts(s.way))) { slammed = null; if (trial !== null) trial = (trial + 1) % MONSTERS; } return true;
  }
  /** A free attack right after it was hit: as much as one of its turns brings on average. */
  function riposte(key: string): void {
    const t = tools.find((v) => v.key === key); if (!t) return; const damage = Math.max(1, Math.round(perTurn(key, effort(t)))), was = foeAt(game.m).name; moment('riposte', key); hear(weaponHeard(key, 'hit'), 0.55, 0.65); float(`-${fmt(damage)}`, FX, small ? FY - 48 : 196, '#ffd36b', 0.55);
    note(`${name(key)} → ${was}`, 'Riposte, a free attack', `${fmt(damage)} damage`, 'hit', [`${name(key)} ripostes`, `${fmt(damage)} damage`]); hurt(key, damage, has(worn(key), 'cleave'), { late: 0.55, after: 0.9, how: 'a riposte' });
  }
  /** Everybody heals, and those who are down come nearer to being back. */
  function rest(dt: number): void { for (const [key, l] of Object.entries(game.life ?? {})) { const t = tools.find((x) => x.key === key); if (!t) continue; const was = !!l.down; mend(l, dt, mood(key), working(t)); if (was && !l.down) { rose.set(key, clock); fell.delete(key); note(t.name, 'resurrected', 'back in the fight', 'xp'); } } }
  // ---- quests ----
  const quest = (key: string): Quest | undefined => game.quests?.[key];
  /** A boss that was just finished sinks for a moment, before its chest is there. */
  let sinking: { key: string; t: number } | null = null;
  /** Whose quest is on the field: the one a commit goes for, the chosen ghost's, or each in turn. */
  function questShown(): string {
    const s = strikes[0]; if (s?.boss) return s.key; if (sinking) return sinking.key; const l = tools.filter((t) => !t.hidden && quest(t.key)).map((t) => t.key);
    const here = small ? tools.find((t) => t.here)?.key ?? '' : selected; return l.includes(here) ? here : l.length ? l[Math.floor(clock / 12) % l.length]! : '';
  }
  /** What the person did about a quest is kept at once. */
  const keepQuest = (): void => { dirty = true; void persist(true); o.changed(); };
  function next(late: number): void {
    const p = fighters(); if (!p.length) { turn = null; return; } if (!turn || turn.k + 1 >= turn.of) match();
    const again = turn && turn.k + 1 < turn.of ? p.find((x) => x.key === turn!.key) : undefined, k = again ? turn!.k + 1 : 0;
    const t = again ?? p[order++ % p.length]!, foe = front(), first = trial === null ? Math.random : ((n) => () => (n++ ? Math.random() : 0.999))(0), w = worn(t.key), f = style(t.key);
    const sneaks = !k && has(w, 'sneak') && !!struck && struck !== t.key, slot = roundLength(p.length) / p.length / f.strikes;
    const cleaving = has(w, 'cleave') && game.hp < foe.hp / 2, long = longer(p.length);
    turn = { ...attack(w, game.train, foe.ac, effort(t) * long * power(t.key) * f.part * (cleaving ? 1 + CLEAVE_GAIN : 1), first, { ...f.mods, aim: (f.mods.aim ?? 0) + (cheered === t.key ? CHEER : 0), extra: sneaks ? SNEAK_DICE : 0 }), key: t.key, t: late, done: false, ac: foe.ac, effort: effort(t), power: power(t.key), rolling: Math.min(ROLLING, slot * 0.6), k, of: f.strikes, stance: stanceOf(w)?.name ?? '', cleaving, long, sneaks }; if (!k && has(w, 'focus')) moment('focus', t.key);
  }
  /** The usual fight comes first: the quest has the front only while nothing happens there. */
  function turns(dt: number): void {
    if (small) return; const s = strikes[0], front = questLeads(hunting().length, { working: party().some((t) => mood(t.key) === 'works'), falling: !!falls, struck: !!s && !s.boss, blown: !!slammed, preview: trial !== null }), to = front ? 0 : 1;
    // A blow of the usual fight does not wait for the two to trade places
    aside = !settled || calm || (!!s && !s.boss) || !hunting().length ? to : to > aside ? Math.min(to, aside + dt / 0.9) : Math.max(to, aside - dt / 0.9); settled = true;
  }
  function step(dt: number): void {
    turns(dt); clock += dt; if (deed) { deed.t += dt; if (deed.t >= 0 && !deed.heard) { deed.heard = true; hear(POWERS_HEARD[deed.what], 0, 0.7); } if (deed.t > POWER_LASTS) deed = null; } if (sinking && (sinking.t += dt) > 1.4) sinking = null; for (const f of floats) f.t -= dt; floats = floats.filter((f) => f.t > 0); played = played.filter((x) => clock - x.at < CRITS_LAST + 0.6); moments = moments.filter((m) => clock - m.at < FEAT_LASTS[m.what]!); if (tried && clock > tried.until) tried = null; for (const [k, e] of entered) if (clock - e.at > ENTERS) entered.delete(k);
    rest(dt); const gone = fallStep(dt); if (falls && strikes[0] && !strikes[0].t) { if (turn) turn.t += dt; return; } if (strikeStep(dt) || slamStep(dt)) return; // Everybody stops to look
    if (gone) { if (turn) turn.t += dt; return; }
    if (fighters().length || trial !== null) since += dt; if (trial !== null && !fighters().length && since > 1) { startSlam(); return; }
    if (turn && !fighters().some((t) => t.key === turn!.key)) turn = null;
    if (!turn) next(0); if (!turn) return;
    turn.t += dt;
    if (!turn.heard) { const k = speed(turn), lead = swing(turn.key).hits[0]! / k; if (turn.t >= turn.rolling - lead) { turn.heard = true; if (!moveOf(turn)?.hero) hear(shifted(weaponHeard(turn.key, 'swing'), Math.max(0, turn.rolling - lead - turn.t), k), 0, 0.55); } }
    for (let n = 0; n < 20 && turn; n++) {
      if (!turn.done && turn.t >= turn.rolling) land();
      const slot = roundLength(fighters().length) / fighters().length / turn.of, length = turn.done && moveOf(turn) ? Math.max(slot, turn.rolling + CRIT) : slot; if (turn.t < length) break;
      if ((trial !== null || since >= BLOW_EVERY) && turn.k + 1 >= turn.of) { startSlam(); return; }
      next(turn.t - length);
    }
  }

  // ---- drawing ----
  const rect = (x: number, y: number, w: number, h: number, c: string): void => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
  const put = (img: HTMLCanvasElement, x: number, y: number, s: number): void => { g.drawImage(img, Math.round(x - (img.width * s) / 2), y - img.height * s, img.width * s, img.height * s); };
  const write = (text: string, x: number, y: number, c: string, size = 11): void => {
    const sun = byDay() && size < 16; g.font = `bold ${size}px Consolas, monospace`; g.textAlign = 'center'; g.fillStyle = sun ? HAZE : INKLINE; // The big shouts stay bright, by day too
    if (byDay() && c !== INKLINE) for (const [a, b] of [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [1, -1], [-1, 1]] as const) g.fillText(text, x + a, y + b);
    if (c !== INKLINE || !sun) g.fillText(text, x + 1, y + 1); g.fillStyle = sun ? inked(c) : c; g.fillText(text, x, y);
  };
  /** What a name stands on: dark by night, a small card by day. */
  const plate = (x: number, y: number, w: number, h: number): void => { if (!byDay()) return rect(x, y, w, h, INKLINE); rect(x, y, w, h, EDGE); rect(x + 1, y + 1, Math.round(w) - 2, h - 2, HAZE); };
  /** All of the picture, a little more for when it shakes. */
  const whole = (c: string): void => rect(-OX - 20, -OY - 20, WIDE + 40, DEEP + 40, c);
  /** The place they fight at. `behind` draws what stands between the hills and the trees. */
  const byDay = isDay, places = (): typeof ZONES => (byDay() ? DAYS : ZONES);
  function scene(zone: number, behind: () => void): void {
    const sun = byDay(), F = FLOOR, L = -OX, top = -OY, span = WIDE, [back, hills, front] = still(zone, sun), lay = (c: HTMLCanvasElement): void => g.drawImage(c, L, top);
    lay(back);
    if (sun) for (let i = 0; i < span / 150; i++) { const x = L + ((i * 190 + clock * 2.5) % (span + 120)) - 60, y = 26 + ((i * 47) % 78) - ((i * 37) % 100) * 0.007 * OY; for (const [a, b, w] of [[0, 0, 34], [-14, 4, 22], [16, 5, 24], [4, -7, 18]] as const) ell(g, x + a, y + b, w, 8, 'rgba(255,255,255,.75)'); }
    else for (let i = 0; i < span / 10.7; i++) rect(L + ((i * i * 41 + i * 97) % span), top + ((i * 53) % Math.round(F * 0.65 - top)), 1, 1, i % 9 === Math.floor(clock * 3) % 9 ? '#fff' : '#8a84b8');
    const mx = small ? W * 0.66 : W - 80, moon = small ? 13 : 22; if (sun) ell(g, mx, small ? 24 : 50, moon * 1.45, moon * 1.45, 'rgba(255,244,214,.6)'); ell(g, mx, small ? 24 : 50, moon, moon, sun ? (zone === 3 ? '#f9ad72' : '#ffdc8c') : zone === 3 ? '#ff9a5a' : '#f6ecc4'); ell(g, mx - (small ? 4 : 8), small ? 20 : 44, moon / 4.4, moon / 5.5, 'rgba(0,0,0,.08)');
    lay(hills); behind(); lay(front);
  }
  /** What never moves, drawn once for a place, a time of day and a size: the sky, the hills, and the trees with the ground. */
  let kept = '', sheets: [HTMLCanvasElement, HTMLCanvasElement, HTMLCanvasElement] | undefined;
  function still(zone: number, sun: boolean): [HTMLCanvasElement, HTMLCanvasElement, HTMLCanvasElement] {
    const key = [zone, sun, WIDE, DEEP, OX, OY, FLOOR].join(); if (sheets && key === kept) return sheets;
    const [sky, far, near, ground] = places()[zone]!, low = small ? 0.55 : 1, F = FLOOR, L = -OX, R = WIDE - OX, top = -OY, end = DEEP - OY, span = R - L; // The strip has little sky, so its hills are lower
    const sheet = (draw: (c: CanvasRenderingContext2D, rect: (x: number, y: number, w: number, h: number, c: string) => void) => void): HTMLCanvasElement => { const s = el('canvas') as HTMLCanvasElement; s.width = WIDE; s.height = DEEP; const c = s.getContext('2d')!; c.translate(OX, OY); draw(c, (x, y, w, h, q) => { c.fillStyle = q; c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); }); return s; };
    const each = (gap: number, wide: number, f: (i: number, x: number) => void): void => { for (let i = Math.floor((L - wide) / gap); i * gap < R + wide; i++) f(Math.abs(i), i * gap); };
    const back = sheet((_, rect) => { rect(L, top, span, end - top, sky); if (sun) for (let i = 1; i < 12; i++) rect(L, top + ((F - top) * i) / 12, span, (F - top) / 12 + 1, `color-mix(in srgb, ${HAZE} ${Math.round((100 * i) / 11)}%, ${sky})`); });
    const hills = sheet((c) => { if (sun) each(150, 160, (i, x) => ell(c, x + 40, F, 120, (92 + ((i * 53) % 34)) * low, `color-mix(in srgb, ${HAZE} 62%, ${far})`)); each(100, 80, (i, x) => ell(c, x, F, 80, (60 + ((i * 37) % 40)) * low, far)); });
    const front = sheet((c, rect) => {
      each(86, 110, (i, at) => {
        const x = at + 20, h = (60 + ((i * 29) % 50)) * (small ? 0.75 : 1);
        if (zone === 0) { for (let j = 0; j < 4; j++) for (let k = 0; k < 14; k++) rect(x - k * (1 + j * 0.4), F - h + j * 16 + k, k * (2 + j * 0.8) + 2, 1, near); rect(x - 2, F - 18, 6, 24, '#4a382c'); }
        else if (zone === 1) { for (let k = 0; k < h * 0.6; k++) rect(x - k / 6, F - h * 0.6 + k, k / 3 + 2, 1, i % 2 ? (sun ? near : '#6fd8e8') : sun ? '#c4a6cd' : '#b98bff'); }
        else if (zone === 2) { ell(c, x, F - 10, 11, 12, near); rect(x - 11, F - 10, 23, 16, near); rect(x - 2, F - 16, 4, 14, far); rect(x - 6, F - 12, 12, 3, far); }
        else { for (let k = 0; k < h; k++) rect(x - k * 0.7, F - h + k, k * 1.4 + 4, 1, near); rect(x - 2, F - h - 2, 8, 6, '#ffb02e'); }
      });
      rect(L, F, span, end - F, ground); rect(L, F, span, 5, zone === 0 ? (sun ? '#9cc48b' : '#6cc256') : far); for (let i = 0; i < span / 4; i++) rect(L + ((i * i * 31 + i * 83) % span), F + 8 + ((i * 47) % (end - F - 8)), 3, 2, sun ? 'rgba(110,80,40,.16)' : 'rgba(0,0,0,.18)');
    });
    kept = key; return (sheets = [back, hills, front]);
  }
  /** Where the quest's boss stands: far behind the monster, with its feet below the ridge. */
  const BX = (): number => (small ? FX - 96 : 345), bossSize = (): number => (small ? (H < 190 ? 2 : 3) : 4), SINK = 24, CHEST = (): number => (small ? FX - 96 : 602);
  function boss(key: string, s: Strike | undefined): void {
    const q = quest(key); if (!q || (q.chest && sinking?.key !== key)) return;
    const size = bossSize(), x = BX(), img = monster(q.art, Math.floor(clock * 1.6) % 2, size), low = sinking?.key === key ? sinking.t / 1.4 : 0, [wide, tall] = s?.done ? squash(s.t, false) : [1, 1], y = FLOOR + SINK * (small ? 0.5 : 1) + low * img.height;
    g.save(); g.beginPath(); g.rect(-OX, -OY, WIDE, FLOOR + OY); g.clip();
    for (let k = 0; k < 16; k++) { const a = (k * Math.PI) / 8 + clock * 0.5; rect(x + Math.cos(a) * 25 * size, y - 22 * size + Math.sin(a) * 22 * size, size > 3 ? 4 : 2, size > 3 ? 4 : 2, k % 2 ? '#ffd36b' : '#fff3c4'); }
    if (q.hue) g.filter = `hue-rotate(${q.hue}deg)`; g.drawImage(img, Math.round(x - (img.width * wide) / 2), Math.round(y - img.height * tall), Math.round(img.width * wide), Math.round(img.height * tall)); g.restore();
  }
  /** Where a commit and the looks find the boss. */
  const bossSpot = (key: string): { x: number; y: number; tall: number; size: number } => { const d = small ? null : duelOf(key); return d ? { x: d.boss[0], y: d.boss[1], tall: d.tall, size: d.size } : { x: BX(), y: FLOOR, tall: 43 * bossSize() - SINK * (small ? 0.5 : 1), size: bossSize() }; };
  /** What a passed check just did to a quest: when it was seen. */
  const checked = new Map<string, number>();
  /** What can be clicked in the two fights, as drawn last. */
  let spots: { x0: number; y0: number; x1: number; y1: number; run: () => void }[] = [];
  const spotOn = (on: ReturnType<typeof placed>, x: number, top: number, wide: number, bottom: number, run: () => void): void => { const [x0, y0] = on.at([x - wide / 2, top]), [x1, y1] = on.at([x + wide / 2, bottom]); spots.push({ x0, y0, x1, y1, run }); };
  /** The ground a fight stands on in the far corner. */
  const island = (wide: number): void => { ell(g, FAR.x, FAR.y + 3, wide / 2, 9, byDay() ? 'rgba(110,80,40,.22)' : '#453a73'); };
  /** Each hunting ghost against its boss, `k` of the way to the far corner. */
  function duels(k: number): void {
    const keys = hunting(); if (!keys.length) return; const at = duelPlaces(keys.length), on = placed(k, questMiddle(keys.length)), mini = k > 0.5;
    g.save(); if (mini) island(keys.length > 1 ? 200 : 160); g.translate(on.dx, on.dy); g.scale(on.s, on.s);
    keys.forEach((key, i) => {
      const t = tools.find((v) => v.key === key)!, q = quest(key)!, d = at[i]!, s = strikes[0]?.key === key ? strikes[0] : undefined, [bx, by] = d.boss, spent = weak(q), sunk = sinking?.key === key ? sinking.t / 1.4 : 0;
      // It swings while nothing else goes on. Without work its blows are blocked
      const idle = !spent && !q.chest && !s && !calm, beat = ((clock + i * 0.7) % 1.5) / 1.5, lunge = idle ? Math.sin(Math.min(1, beat / 0.7) * Math.PI) : 0, reach = Math.max(0, bx - d.ghost[0] - d.size * 16 - 56);
      const x = d.ghost[0] + lunge * reach, y = d.ghost[1] - Math.sin(lunge * Math.PI) * 14 - (s ? jump(s.t) : 0) + (calm ? 0 : Math.sin(clock * 3 + i) * 2);
      ell(g, x, d.ghost[1], 22, 5, 'rgba(0,0,0,.3)'); figure(t, 'plain', idle && beat > 0.25 && beat < 0.6, x, y - 2, s ? held(key, s.t) : idle && beat < 0.7 ? (beat / 0.7) * swing(key).time : -1);
      if (!mini) { g.font = 'bold 10px Consolas, monospace'; const label = t.name.slice(0, 14), wide = g.measureText(label).width + 8; plate(d.ghost[0] - wide / 2, d.ghost[1] + 4, wide, 14); write(label, d.ghost[0], d.ghost[1] + 15, '#fff', 10); }
      spotOn(on, d.ghost[0], d.ghost[1] - 80, 70, d.ghost[1] + 20, () => o.pick(key));
      if (q.chest && !sunk) { chest(g, bx, by, clock); if (!mini) write('Open it!', bx, by - 50, '#ffe9b8'); spotOn(on, bx, by - 70, 90, by + 10, () => o.quest(key)); return; }
      const img = monster(q.art, calm ? 0 : Math.floor(clock * 1.8) % 2, d.size), checkedAgo = clock - (checked.get(key) ?? -9), struckNow = (!!s && s.done && s.t < LAND + 0.25) || (checkedAgo > 0.7 && checkedAgo < 0.9), [wide, tall] = s?.done ? squash(s.t, false) : [1, spent ? 0.82 : 1];
      if (!sunk) ell(g, bx, by, 24 * d.size, 4 * d.size, 'rgba(0,0,0,.3)');
      g.save(); g.beginPath(); g.rect(bx - img.width, by - img.height * 2, img.width * 2, img.height * 2 + 2); g.clip(); g.filter = `hue-rotate(${q.hue}deg)${struckNow ? ' brightness(2.2)' : spent ? ' saturate(.55)' : ''}`;
      g.drawImage(img, Math.round(bx - (img.width * wide) / 2), Math.round(by - img.height * tall + 4 + sunk * img.height), Math.round(img.width * wide), Math.round(img.height * tall)); g.restore();
      spotOn(on, bx, by - img.height, img.width, by + 10, () => o.quest(key));
      if (q.chest) return;
      const top = by - img.height - 18, long = d.size > 2 ? 200 : 140, thick = mini ? 20 : 10;
      rect(bx - long / 2, top + 5, long, thick, INKLINE); rect(bx - long / 2 + 2, top + 7, (long - 4) * (q.hp / q.max), thick - 4, spent ? '#ffb02e' : '#e0563f');
      if (!mini) { const most = d.size > 2 ? 34 : 24, text = `QUEST · ${q.name}`; write(spent ? 'YOURS TO FINISH' : text.length > most ? `${text.slice(0, most - 1).trimEnd()}…` : text, bx, top, spent ? '#ffd36b' : '#ffe9b8', d.size > 2 ? 12 : 10); }
      if (idle && !mini && beat > 0.33 && beat < 0.65) { const hx = bx - d.size * 22, hy = by - 44; for (let j = 0; j < 8; j++) rect(hx + Math.cos((j * Math.PI) / 4) * (beat - 0.3) * 70, hy + Math.sin((j * Math.PI) / 4) * (beat - 0.3) * 70, 3, 3, '#cfd6ff'); write('blocked', hx, hy - 22, '#cfd6ff', 10); }
      if (checkedAgo < 2) { // A passed check gets through
        for (let j = 0; j < 9; j++) { const v = checkedAgo / 0.7 - j * 0.035; if (v > 0 && v < 1) rect(d.ghost[0] + (bx - d.ghost[0]) * v, by - 60 - Math.sin(v * Math.PI) * 60, 9 - j * 0.8, 9 - j * 0.8, '#7ef0b4'); }
        if (checkedAgo > 0.7) write(`-${WORN_BY.test}`, bx + d.size * 26, by - 70 - (checkedAgo - 0.7) * 24, '#7ef0b4', mini ? 46 : 22);
      }
      if (spent) { const w = mini ? 230 : 124, h = mini ? 58 : 28, mid = bx, up = top - h - (mini ? 4 : 16); rect(mid - w / 2, up, w, h, INKLINE); rect(mid - w / 2 + 3, up + 3, w - 6, h - 6, !calm && Math.floor(clock * 2) % 2 ? '#ff9a3c' : '#ffb95e'); g.font = `bold ${mini ? 32 : 14}px Consolas, monospace`; g.textAlign = 'center'; g.fillStyle = INKLINE; g.fillText('It is done!', mid, up + h * 0.68); spotOn(on, mid, up, w, up + h, () => void finish(t)); }
    });
    g.restore();
    if (k >= 1) write(keys.some((key) => weak(quest(key)!) && !quest(key)!.chest) ? 'quest: yours to finish' : 'your quest', FAR.x, 26, '#ffe9b8', 10);
  }
  /** The usual fight while the quest has the front: nobody works in it, so it only stands there. */
  function usualFar(k: number, foe: Foe): void {
    const on = placed(k, 300), img = turned(monster(foe.art, calm ? 0 : Math.floor(clock * 2) % 2, sizeOf(foe.boss)), foe.hue);
    g.save(); if (k > 0.5) island(190); g.translate(on.dx, on.dy); g.scale(on.s, on.s);
    ell(g, FX, FY - 6, 60, 11, 'rgba(0,0,0,.3)'); g.drawImage(img, Math.round(FX - img.width / 2), FY - img.height);
    rect(FX - 80, FY - img.height - 22, 160, 16, INKLINE); rect(FX - 78, FY - img.height - 20, 156 * Math.max(0, Math.min(1, game.hp / foe.hp)), 12, '#4fd79a');
    for (const t of [...onField()].sort((a, b) => spot(a.key)[1] - spot(b.key)[1])) {
      const [x, y] = spot(t.key), role = roleOf(t.key), needs = t.needs > 0 && role !== 'done';
      ell(g, x, y, 22, 5, 'rgba(0,0,0,.3)'); if (role === 'done') board(g, x, y, '', false, calm ? 0 : clock); figure(t, role === 'rests' ? 'rest' : needs ? 'needs' : 'plain', false, x, y - 2);
      if (needs) { rect(x + 16, y - 96, 26, 34, '#ff9a4a'); write('!', x + 29, y - 70, '#fff', 26); }
      spotOn(on, x, y - (role === 'done' ? 150 : 74), 92, y + 16, () => o.pick(t.key, role === 'done' ? resultOf(t) : undefined));
    }
    g.restore(); if (k >= 1) write('the usual fight', FAR.x, 26, '#d5dcff', 10);
  }
  /** The page while the quest is in front, or on its way there or back. */
  function paintQuest(zone: number, foe: Foe): void {
    const s = strikes[0], at = s && spot(s.key), here = s?.boss ? bossSpot(s.key) : null;
    const look: Look | null = s && at && here ? { plain: !!lookAt(s.key, 'commit'), t: s.t, from: [at[0], at[1] - 62], w: W, h: H, small, calm, text: s.text, n: s.ns.length, to: [here.x, here.y], tall: here.tall, damage: `-${WORN_BY.commit * s.ns.length}`, mark: [here.x - 110, here.y - 150] } : null;
    scene(zone, () => undefined); if (game.village && (zone === 0 || homes.some((h) => h < 1))) village(g, FLOOR, homes, clock); if (look) dim(g, look);
    g.save(); if (s && s.t > LAND && s.t < LAND + 0.4 && !calm) g.translate(Math.round(Math.sin(clock * 95) * 8), Math.round(Math.cos(clock * 80) * 5));
    usualFar(1 - aside, foe); duels(aside);
    if (s?.boss) { const l = lookAt(s.key, 'commit'); if (l) drawCommit(stageFor(s.key, here!.size, [here!.x, here!.y]), l.key, l.style, s.t - LAND, false, s.ns.length), drawCommit(stageFor(s.key, here!.size, [here!.x, here!.y]), l.key, l.style, s.t - LAND, true, s.ns.length); }
    drawSparks(g, Math.min(0.1, Math.max(0, clock - painted))); painted = clock; g.globalAlpha = 1;
    for (const f of floats) if (f.t <= 1.4) write(f.text, f.x, f.y - (1.4 - f.t) * 16, f.c, f.s);
    if (look) drawStrike(g, look); g.restore();
  }
  /** The quest's name and health along the top. The strip leaves the name out while a commit is written there. */
  function questBar(key: string, quiet: boolean): void {
    const q = quest(key); if (!q || q.chest) return; const wide = Math.min(small ? W - 190 : 380, W - 40), x = small ? W / 2 - 14 : W / 2, y = small ? 4 : 24, done = weak(q), end = done && !small ? ' · yours to finish' : '', most = Math.floor(wide / (small ? 6 : 7.4)) - end.length, text = `QUEST · ${q.name}`;
    rect(x - wide / 2, y, wide, small ? 6 : 12, INKLINE); rect(x - wide / 2 + 2, y + 2, (wide - 4) * (q.hp / q.max), small ? 2 : 8, done ? '#ffb02e' : '#e0563f');
    if (!quiet) { write((text.length > most ? `${text.slice(0, most - 1).trimEnd()}…` : text) + end, x, small ? 20 : 18, done ? '#ffd36b' : '#ffe9b8', small ? 10 : 13); }
  }
  /** Pixels to a dot of a monster. */
  const sizeOf = (boss: boolean): number => (boss ? 4 : 3) - (small ? (H < 200 && boss ? 2 : 1) : 0);
  let painted = 0;
  const stageFor = (key: string, size: number, to: [number, number] = [FX, FY]): Stage => { const [x, y] = spot(key), k = cls(key)?.key; return { g, x, y, fx: to[0], fy: to[1], u: size / 3, left: -OX, right: WIDE - OX, top: -OY, bottom: DEEP - OY, calm, clock, arm: armIn(key), tier: Math.max(0, worn(key).w - 1), ...(k ? { cls: k } : {}) }; };
  /** The looks that play on the field: criticals, victories and commits, behind everybody and then over them. */
  function drawLooks(size: number, front: boolean): void {
    const s = strikes[0], here = (k: string): boolean => onField().some((t) => t.key === k);
    for (const [k, e] of entered) if (here(k)) drawEnter(stageFor(k, size), e.look.key, clock - e.at, front);
    for (const x of played) { const k = clock - x.at - x.hit, on = stageFor(x.who, size); if (!x.tried && (s || slammed?.danger)) continue; if (x.look.group === 'crit') drawCrit(on, x.look.key, x.look.style, k, front); else if (x.look.group === 'commit') drawCommit(on, x.look.key, x.look.style, k, front); else if (k < WON) drawWin(on, x.look.key, k, front); g.globalAlpha = 1; }
    if (falls && !falls.again && falls.by && falls.t > 0 && falls.t < WON && !s) { const l = lookAt(falls.by, 'kill'); if (l && here(falls.by)) drawWin(stageFor(falls.by, size), l.key, falls.t, front); }
    if (s) { const l = lookAt(s.key, 'commit'); if (l) drawCommit(s.boss ? stageFor(s.key, bossSpot(s.key).size, [bossSpot(s.key).x, bossSpot(s.key).y]) : stageFor(s.key, sizeOf(s.foe.boss)), l.key, l.style, s.t - LAND, front, s.ns.length); }
    if (!s) for (const m of moments) if (here(m.key) && (!m.to || here(m.to))) drawFeat(stageFor(m.key, size), m.what, clock - m.at, front, m.to ? spot(m.to) : undefined); g.globalAlpha = 1;
  }
  function paint(): void {
    g.setTransform(1, 0, 0, 1, OX, OY);
    const s = strikes[0], quested = questShown(), flat = s && !s.boss ? s : undefined, fin = finishing(), ends = fin?.t.beaten ? fin.t.foe : undefined, foe = falls ? falls.foe : flat && flat.t < GONE ? flat.foe : ends ?? front(), size = sizeOf(foe.boss), frame = Math.floor(clock * 2.5) % 2, fighting = onField(), tent = campOf(fighting.map((t) => roleOf(t.key))), camper = fighting.filter((t) => roleOf(t.key) === 'rests' && !down(t.key)), hearth: [number, number] = small ? [Math.min(FX, ...camper.map((t) => spot(t.key)[0])) - 64, FY + 4] : tent.fire, rests = s ? null : quiet(), zone = Math.floor((falls ? falls.at : flat && flat.t < GONE ? flat.at : ends ? fin!.t.at! : s ? game.m : trial ?? game.m) / 6) % ZONES.length;
    spots = []; if (!small && hunting().length && !cornered()) { paintQuest(zone, foe); g.restore(); return; }
    const striker = s && tools.find((t) => t.key === s.key), at = s ? spot(s.key) : null;
    const look: Look | null = s && at ? { plain: !!lookAt(s.key, 'commit'), t: s.t, from: [at[0], at[1] - 62], w: W, h: H, small, calm, text: s.text, n: s.ns.length, ...(s.boss ? { to: [bossSpot(s.key).x, bossSpot(s.key).y] as [number, number], tall: bossSpot(s.key).tall, damage: `-${WORN_BY.commit * s.ns.length}`, mark: (small ? [BX(), 58] : [bossSpot(s.key).x - 70, bossSpot(s.key).y - 6]) as [number, number] } : { to: [FX, FY - 6] as [number, number], tall: 43 * sizeOf(s.foe.boss), damage: `-${fmt(s.damage)}` }) } : null;
    scene(zone, () => { if (small && quested && !s?.boss) boss(quested, undefined); }); if (game.village && !small && (zone === 0 || homes.some((h) => h < 1))) village(g, FLOOR, homes, clock); if (look) dim(g, look); if (slammed?.danger && !s) { g.globalAlpha = gloom(slammed.t); whole(DARK); g.globalAlpha = 1; } const veil = !s && slammed?.danger?.veil?.(slammed.t); if (fin) { g.globalAlpha = dusk(fin.k); whole(DARK); g.globalAlpha = 1; } const dark = look ? dimmed(look.t) : fin ? dusk(fin.k) : slammed?.danger && !s ? gloom(slammed.t) : 0; const shaded = (c: string): string => { const d = dark ? `color-mix(in srgb, ${DARK} ${Math.round(100 * dark)}%, ${c})` : c; return veil ? `color-mix(in srgb, ${veil[0]} ${(100 * veil[1]).toFixed(1)}%, ${d})` : d; }, flash = fin ? (fin.k > fin.move.hit && fin.k < fin.move.hit + 0.09 && !calm ? 'rgb(255,244,210) 18%' : '') : !s && !slammed && turn?.done && turn.crit && turn.t < turn.rolling + 0.15 ? 'rgb(255,230,140) 35%' : '', above = shaded(places()[zone]![0]); if (!small) document.body.classList.toggle('dusk', byDay() && dark > 0.25); stage.style.background = flash ? `color-mix(in srgb, ${flash}, ${above})` : above;
    g.save(); if (s && s.t > LAND && s.t < LAND + 0.4 && !calm) g.translate(Math.round(Math.sin(clock * 95) * 14 * (1 + 0.12 * more(s.ns.length)) * (LAND + 0.4 - s.t)), Math.round(Math.cos(clock * 80) * 10 * (LAND + 0.4 - s.t)));
    if (slammed?.danger && !s && slammed.t > WIND && slammed.t < WIND + 0.9 && !calm) g.translate(Math.round(Math.sin(clock * 95) * 6 * (WIND + 0.9 - slammed.t)), Math.round(Math.cos(clock * 80) * 7 * (WIND + 0.9 - slammed.t)));
    if (slammed && !slammed.danger && slammed.way.kind === 'slam' && !s && slammed.t > SLAM && slammed.t < SLAM + 0.3 && !calm) g.translate(0, Math.round(Math.sin(clock * 90) * 12 * (SLAM + 0.3 - slammed.t)));
    if (fin && fin.k > fin.move.hit && fin.k < fin.move.hit + 0.3 && !calm) { const much = fin.move.shake * (small ? 0.5 : 1) * (1 - (fin.k - fin.move.hit) / 0.3); g.translate(Math.round(Math.sin(clock * 95) * much), Math.round(Math.cos(clock * 80) * much * 0.7)); }
    if (!calm) { const much = Math.max(0, ...[...entered.values()].map((e) => tremble(e.look.key, clock - e.at)), ...played.map((x) => tremble(x.look.key, clock - x.at - x.hit))) * (small ? 0.4 : 1); if (much) g.translate(Math.round(Math.sin(clock * 95) * much), Math.round(Math.cos(clock * 80) * much * 0.7)); }
    if (small && s?.boss) boss(quested, s); // In front of the trees for once
    if (!small) duels(1); // Behind the fight, in the far corner
    // Some monsters float
    const pain = fin ? painOf(armIn(fin.t.key), fin.k, calm) : null, part = size / 3, hits = s || falls ? null : slammed, swift = hits && !hits.danger ? hits : null, blown = swift && stageOf(foe, swift.hits.map((h) => spot(h.key))), going = falls && falls.t >= 0 ? falls : null, img = turned(monster(swift && tailless(foe.art, swift.way) ? BARE : foe.art, going ? 0 : frame, size), foe.hue);
    const pose = blown ? KINDS[swift!.way.kind]!.pose(swift!.t, blown.o) : null, [wide, tall, leap] = flat?.done && flat.t < GONE ? [...squash(flat.t, flat.beaten && !falls), 0] : pose ? [pose.w, pose.h, pose.y * blown!.u] : hits ? rear(hits.t, img.height) : pain ? [pain.wide, pain.tall, Math.round(pain.dy * part)] : [1, 1, 0], push = pose ? pose.x * blown!.u : pain ? Math.round(pain.dx * part) : 0, lift = FLOATS.has(foe.art) && (tall === 1 || hits || pain) ? Math.round((small ? -12 : -26) + (going ? 0 : Math.sin(clock * 3) * (small ? 4 : 8))) : 0;
    const beast = (): void => {
      if (going) { const u = small ? size / (foe.boss ? 4 : 3) : 1; if (going.t < FALLEN) { g.save(); g.scale(u, u); drawEnd(g, foe.art, turned(monster(foe.art, 0, foe.boss ? 4 : 3), foe.hue), FX / u, (FY + lift) / u - 4, going.t); g.restore(); } return; }
      if (rests === 'camps') g.globalAlpha = 0.45; if (flat?.beaten && !falls && flat.t < GONE) g.globalAlpha = Math.min(1, (GONE - flat.t) * 4); if (ends && !falls) g.globalAlpha = Math.min(1, Math.max(0, (CRIT - 0.1 - fin!.k) * 4)); if (pain?.lit) g.filter = 'brightness(2.6) saturate(.4)';
      if (pain?.split) for (const side of [0, 1]) { const half = img.width / 2, gap = Math.round((side ? 1 : -1) * pain.split * part); g.drawImage(img, half * side, 0, half, img.height, Math.round(FX - half + half * side + gap), FY + lift - img.height, half, img.height); }
      else if (pain && (pain.cut > 0.5 || pain.lean)) {
        const mid = FY - img.height * 0.48, far = img.width, gap = Math.round(pain.cut * part), piece = (dx: number, dy: number, edge?: number): void => { // Cut aslant, the upper piece slides off the lower one
          g.save(); if (edge !== undefined) { g.beginPath(); g.moveTo(FX - far + dx, mid + 28 * part + dy); g.lineTo(FX + far + dx, mid - 36 * part + dy); g.lineTo(FX + far + dx, edge); g.lineTo(FX - far + dx, edge); g.closePath(); g.clip(); }
          g.translate(Math.round(FX + push + dx), Math.round(FY + lift + leap + dy)); g.rotate(pain.lean); g.drawImage(img, Math.round((-img.width * wide) / 2), Math.round(-img.height * tall), Math.round(img.width * wide), Math.round(img.height * tall)); g.restore();
        }; if (gap) { piece(-Math.round(gap * 0.3), 0, FY + 200); piece(gap, -Math.round(gap * 0.5), FY - img.height * 2); } else piece(0, 0);
      }
      else g.drawImage(img, Math.round(FX + push - (img.width * wide) / 2), Math.round(FY + lift + leap - img.height * tall), Math.round(img.width * wide), Math.round(img.height * tall)); g.filter = 'none'; g.globalAlpha = 1;
    }, passes = !!swift && infront(swift.way);
    if (!going) ell(g, FX + push, FY - 6, 20 * size, 4 * size, 'rgba(0,0,0,.3)'); drawLooks(size, false); if (!passes) beast();
    const top = small ? Math.max(18, FY - 43 * size - 12) : foe.boss ? 102 : 108, long = small ? 116 : 200, waits = fin && fin.k < fin.move.hit, hp = waits ? fin.t.had! : falls?.again && falls.t < 0 ? foe.hp : ends || falls ? 0 : trial !== null && !s ? foe.hp : Math.max(0, game.hp), health = falls ? hp / foe.hp : flat?.beaten && flat.t < GONE ? 0 : Math.min(1, hp / foe.hp); // It falls when the blow lands
    if (small && quest(quested)?.chest && !sinking) { chest(g, CHEST(), small ? FY + 2 : 348, clock); if (!small) write('Open it!', CHEST(), 298, '#ffe9b8'); }
    if (!flat || flat.t > OVER - 0.1) { rect(FX - long / 2, top, long, small ? 7 : 10, INKLINE); rect(FX - long / 2 + 2, top + 2, (long - 4) * Math.max(0, health), small ? 3 : 6, foe.boss ? '#ff5a4a' : '#4fd79a'); const said = small ? `${foe.name} ${Math.ceil(health * 100)}%` : `${foe.name}  ${fmt(hp)} HP · AC ${foe.ac}`; if (byDay()) { g.font = 'bold 11px Consolas, monospace'; const wide = g.measureText(said).width + 10; plate(FX - wide / 2, top - 16, wide, 15); } write(said, FX, top - 5, '#fff'); }
    else if (flat.done) { rect(FX - long / 2, FY + 6, long, 7, INKLINE); rect(FX - long / 2 + 2, FY + 8, (long - 4) * Math.max(0, health), 3, foe.boss ? '#ff5a4a' : '#4fd79a'); }
    if (s && at && striker && !fighting.includes(striker) && !hunting().includes(s.key)) { ell(g, at[0], at[1], 20, 5, 'rgba(0,0,0,.3)'); g.globalAlpha = Math.min(1, s.t * 4, (OVER - s.t) * 3); const m = movedBy(s.key, at[0], at[1], size / 3); if (m) grown(striker, 'plain', at[0] + m.dx, at[1] - 2 + m.dy, -1, m); else figure(striker, 'plain', s.t < 0.7, at[0], Math.round(at[1] - 2 - jump(s.t)), held(s.key, s.t)); write(striker.name.slice(0, 14), at[0], at[1] + 15, '#fff', 10); g.globalAlpha = 1; }
    if (swift?.way.kind === 'slam') drawWave(g, swift.t, FX, FY, small ? FY - 14 : 262, small ? FY : 334, (byDay() ? DAY_CLODS : CLODS)[zone]!, small);
    const tags: (() => void)[] = []; // Names stand over everybody, and over the fire
    for (const t of [...fighting].sort((a, b) => spot(a.key)[1] - spot(b.key)[1])) {
      const [x, y] = spot(t.key), m = movedBy(t.key, x, y, size / 3), its = s?.key === t.key ? s : undefined, mine = !s && turn?.key === t.key, swung = its ? its.t < 0.7 || (its.t > LAND && its.t < LAND + 0.5) : !!mine && turn!.done && turn!.t < turn!.rolling + 0.45, weapon = worn(t.key).w, kind = cls(t.key), star = kind && !its && mine ? stars(t.key) : null, ta = kind ? (m ? -1 : its ? held(t.key, its.t) : star ? star.t || -1 : mine ? swinging() : -1) : -1, behind = !!kind && mine && turn!.sneaks && !star && !m && ta >= 0 && swing(t.key).pose(swing(t.key).hits[0]!).far > 0.4 ? Math.min(1, ta * 6, Math.max(0, (swing(t.key).time - ta) * 5)) : 0, near = star ? Math.min(1, star.x) : 0, pose = star ? { far: near, up: (star.up * 43 * size) / 129 } : kind && !its && ta >= 0 ? swing(t.key).pose(ta) : null, lunge = m ? m.dx : behind ? FX + 30 * size - x : star && star.x > 1 ? FX - 20 * size - 32 - x + (star.x - 1) * (40 * size + 34) : pose ? pose.far * Math.max(0, FX - 20 * size - 32 - x) : !kind && swung && !its && weapon !== 4 && weapon !== 6 ? 34 : 0, is = mood(t.key), does = roleOf(t.key), done = does === 'done' && !its, asleep = does === 'rests', joy = done || asleep ? Math.max(hop(clock - (glad.get(t.key) ?? -9)), falls && !falls.again ? hop(falls.t - 0.2) : 0) : 0, there = small || Math.hypot(...(([a, b]) => [a - x, b - y] as const)(placeOf(t.key))) < 2, can = asleep && there && !joy && !small ? tools.indexOf(t) % 3 : 0, fun = can === 1 && !(kind && weapon) ? 0 : can, turnedTo = asleep && there && x > hearth[0], gone = down(t.key) && !its, dying = gone ? Math.min(1, (clock - (fell.get(t.key) ?? -9)) / 0.8) : 0, up = clock - (rose.get(t.key) ?? -9);
      const part = its ? 1 : sizes.get(t.key) ?? 1, tiny = part < 0.9; g.save(); if (part !== 1) { g.translate(x, y); g.scale(part, part); g.translate(-x, -y); } // Around its feet
      ell(g, star ? x + lunge : x, star ? y + near * (FY + 2 - y) : y, 20, 5, `rgba(0,0,0,${0.3 * (m ? m.see : behind || (star?.see ?? 1))})`); if (t.key === selected) ell(g, x, y + 1, 26, 7, 'rgba(255,211,107,.55)');
      const hot = rallied(t.key); if (hot) for (let k = 0; k < 14; k++) { const h = (clock * 60 + k * 17) % 58; rect(x - 28 + k * 4.2, y - h, 4, 6, h < 22 ? '#ffd36b' : h < 42 ? '#ff9a3c' : '#e0563f'); }
      const works = is === 'works' || trial !== null, aura = !gone && (works || tried?.who === t.key) && (m?.see ?? 1) > 0.5 ? lookAt(t.key, 'aura') : undefined, here = stageFor(t.key, size); if (aura) drawAura(here, aura.key, x + lunge, y + (m?.dy ?? 0), false);
      if (has(worn(t.key), 'watch') && (game.fresh?.[t.key] ?? 0) > Date.now() && works && !gone) { g.globalAlpha = 0.5; ell(g, x, y - 52, 50, 50, '#f6ecc4'); ell(g, x + 18, y - 64, 43, 43, byDay() ? HAZE : '#3a3a72'); g.globalAlpha = 1; }
      if (gone) { stone(g, x, y, colourOf(t.look).a, clock, 1 - (life(t.key).down ?? 0) / DOWN); write(`back in ${wait(until(t.key))}`, x, y - (small ? 61 : 74), '#d5dcff', small ? 9 : 11); }
      if (done) board(g, x, y, (later[t.key] ?? 0) > 0 ? fmt(later[t.key]!) : '', small, calm ? 0 : clock);
      if (up < 1) light(g, x, y, up); g.globalAlpha = gone ? 1 - dying : up < 0.5 ? up * 2 : m ? m.see : behind ? behind : star ? Math.min(1, star.see) : 1; if (star?.back || behind || turnedTo) { g.save(); g.translate(2 * Math.round(x + lunge), 0); g.scale(-1, 1); }
      const mien: Face = its || done || joy || fun ? 'plain' : t.needs ? 'needs' : is === 'works' ? 'plain' : asleep ? 'rest' : 'tired', px = m ? x + m.dx : x + lunge - (swift && swift.way.kind !== 'slam' ? Math.round(thrown(clock - (threw.get(t.key) ?? -9)) * 0.4) : 0), py = m ? y - 2 + m.dy + Math.sin(clock * 3 + x) * 3 : Math.round((pose ? pose.far * (FY + 2 - y) - pose.up : 0) + (asleep ? y + 2 - joy + Math.sin(clock + x) : y - 2 + Math.sin(clock * 3 + x) * 3 - (its ? jump(its.t) : joy)) - Math.round(thrown(clock - (threw.get(t.key) ?? -9)) + dying * 40));
      if (!gone || dying < 1) { if (m) grown(t, mien, px, py, -1, m); else { if (mine && turn!.of > 1 && ta > 0.05 && kind && !star) { const seen = g.globalAlpha; for (const [back, a] of [[0.12, 0.32], [0.24, 0.16]] as const) if (ta > back) { g.globalAlpha = seen * a; figure(t, mien, false, px - ((pose?.far ?? 0) - swing(t.key).pose(ta - back).far) * Math.max(0, FX - 20 * size - 32 - x), py, ta - back); } g.globalAlpha = seen; } figure(t, mien, swung, px, py, ta); } }
      const glows = !gone && kind && weapon && !asleep && (m?.see ?? 1) > 0.5 && !(star?.back || behind) ? lookAt(t.key, 'weapon') : undefined;
      if (glows) { const img = classHero(t.look, kind!.key, armIn(t.key), worn(t.key), mien, ta, clock), none = classHero(t.look, kind!.key, armIn(t.key), { ...worn(t.key), w: 0 }, mien, -1, 0), big = m?.grow ?? 1, cell = ([a, b]: [number, number]): [number, number] => [px + (a - MID) * big * (m?.flip ? -1 : 1), py - 18 + (b - FEET) * big]; if (img.height === none.height || swing(t.key).wide) drawWeapon(here, glows.key, weaponOn(img, none), cell, ta >= 0, !works && tried?.who !== t.key); }
      if (star?.back || behind || turnedTo) g.restore(); if (aura) drawAura(here, aura.key, x + lunge, y + (m?.dy ?? 0), true); g.globalAlpha = 1;
      if (hot) write('RALLY ×2', x, y - (small ? 78 : 98), '#ffb04a', small ? 11 : 13);
      if (fun === 2 && !gone) roast(g, x, y, [x + (hearth[0] - x) / part, y + (hearth[1] - y) / part]);
      if (fun === 1 && !gone) { const img = classHero(t.look, kind!.key, armIn(t.key), worn(t.key), mien, ta, clock), none = classHero(t.look, kind!.key, armIn(t.key), { ...worn(t.key), w: 0 }, mien, -1, 0), way = turnedTo ? -1 : 1; if (img.height === none.height || swing(t.key).wide) tend(g, armIn(t.key), weaponOn(img, none).map(([a, b]) => [px + (a - MID) * way, py - 18 + b - FEET]), x, way, colourOf(t.look).t, calm ? 0.4 : clock); }
      if (asleep && !gone && !joy && !fun) for (let k = 0; k < 3; k++) { const a = (clock * 0.4 + k / 3 + x / 50) % 1; g.globalAlpha = 1 - a; write('z', x + 20 + a * 14 + Math.sin(a * 9) * 2, y - 62 - a * 30, '#d5dcff', 9 + Math.round(a * 5)); g.globalAlpha = 1; }
      if (mine && !small && !gone) { const yy = y - 92 + Math.sin(clock * 6) * 3; for (let j = 0; j < 8; j++) rect(x - 8 + j, yy + j, 17 - j * 2, 1, '#ffd36b'); }
      if (!kind && !gone) { rect(x - 38, y - (small ? 80 : 102), 14, 18, '#8ab4ff'); write('?', x - 31, y - (small ? 66 : 88), INKLINE, 14); }
      if (t.needs && !gone && !done) { rect(x + 22, y - 82, 14, 18, '#ff9a4a'); write('!', x + 29, y - 68, '#fff', 14); }
      // its open sessions: green works, amber waits for you, grey rests
      if (!small) t.sessions.filter((s) => s.live).slice(0, 3).forEach((s, k) => {
        const c = runs(s.state) ? ['rgba(79,215,154,.35)', '#d5ffe9'] : s.state === 'needs' ? ['rgba(255,176,46,.35)', '#ffe0a8'] : ['rgba(160,168,200,.25)', '#9aa2c0'], wx = x - 34 + k * 34 * (k === 2 ? 0 : 2), wy = y - (k === 2 ? 92 : 66) + Math.sin(clock * 2 + k * 2 + x) * 4;
        ell(g, wx, wy, 7, 7, c[0]!); ell(g, wx, wy, 4, 4, c[1]!); rect(wx - 2, wy - 1, 1, 2, INKLINE); rect(wx + 1, wy - 1, 1, 2, INKLINE);
      });
      tags.push(() => {
      if (tiny) { const over = y < tent.fire[1] - 20; g.font = 'bold 9px Consolas, monospace'; const named = t.name.slice(0, 12), wide = g.measureText(named).width + 6, top = over ? y - 76 : y + 3; plate(x - wide / 2, top, wide, 12); write(named, x, top + 9, '#fff', 9); return; } // Only a name in the far camp: over the one behind the fire
      const { level: n, xp: have, next: need } = levelOf(xp[t.key] ?? 0), label = `${t.name.slice(0, 14)} Lv${n}${picks(t.key, n) ? ' ★' : ''}`;
      g.font = 'bold 10px Consolas, monospace'; const wide = g.measureText(label).width + 8; plate(x - wide / 2, y + 4, wide, 14); write(label, x, y + 15, '#fff', 10);
      const h = life(t.key).h; rect(x - 25, y + 18, 50, 6, INKLINE); if (h > 0) rect(x - 24, y + 19, Math.max(1, 48 * h), 4, h > 0.5 ? '#4fd79a' : h > 0.25 ? '#ffb02e' : '#ff5a4a');
      if (!small) { rect(x - 25, y + 24, 50, 3, INKLINE); rect(x - 24, y + 24, (48 * have) / need, 2, '#8ab4ff'); }
      });
      // how long a rally lasts, or how long an answer still counts as a quick one
      const left = hot ? (game.rally![t.key]! - Date.now()) / RALLY : Math.max(0, ...t.sessions.filter((v) => v.live && v.state === 'needs').map((v) => 1 - (Date.now() - waitsSince(v)) / QUICK));
      if (left > 0 && !done) { rect(x - 25, y - (small ? 74 : 94), 50, 5, INKLINE); rect(x - 24, y - (small ? 73 : 93), 48 * Math.min(1, left), 3, hot ? '#ffb04a' : '#ff9a4a'); }
      g.restore();
    }
    if (camper.length) { const k = small ? 1 : tent.burns; g.save(); g.translate(hearth[0], hearth[1]); g.scale(k, k); campfire(g, 0, 0, small ? 0.6 : 1, calm ? 0 : clock); g.restore(); } for (const f of tags) f();
    if (passes) beast(); if (swift && blown && swift.way.kind !== 'slam') { g.save(); g.scale(blown.u, blown.u); KINDS[swift.way.kind]!.draw(g, swift.t, blown.o, swift.way.c); g.restore(); g.globalAlpha = 1; }
    if (hits?.danger) {
      const k = hits.t, d = hits.danger; if (veil) { g.globalAlpha = veil[1]; whole(veil[0]); g.globalAlpha = 1; } drawDanger(g, d, { k, x: FX, y: FY + lift, s: size, to: hits.hits.map((h) => spot(h.key)), w: W, h: H, small }); g.globalAlpha = Math.min(1, k * 5, Math.max(0, (SPENT - k) * 3)); write(d.name, FX, small ? Math.max(16, top - 18) : 78, '#ff8a4a', small ? 15 : 26); g.globalAlpha = 1;
    }
    // What flies from a weapon, over everybody
    const by = !s && !slammed && turn && worn(turn.key).w && cls(turn.key) ? turn : null, ta = by ? swinging() : -1;
    if (by && ta >= 0 && !(by.sneaks && swing(by.key).pose(swing(by.key).hits[0]!).far > 0.4) && !entered.has(by.key) && !fin && !stars(by.key) && fighting.some((t) => t.key === by.key)) {
      const arm = armIn(by.key), near = swing(by.key).pose(swing(by.key).hits[0]!).far > 0.4, wide = !by.ok && !near, [x, y] = spot(by.key); // A shot that misses goes past
      swing(by.key).fx(g, ta, [x + 38, y - 22], [FX - 4 + (wide ? (arm === 'staff' ? 74 : 30) : 0), FY - (small ? 20 * size : 62) - (wide && arm !== 'staff' ? 76 : 0)], worn(by.key).w - 1, !by.ok, clock); g.globalAlpha = 1;
      const how = lookAt(by.key, 'weapon'), aim: [number, number] = [FX - 4, FY - (small ? 20 * size : 62)]; if (how) trail(stageFor(by.key, size), how.key, (c) => swing(by.key).fx(c, ta, [x + 38, y - 22], aim, worn(by.key).w - 1, false, clock));
    }
    if (rests && !small && !falls) write(rests === 'camps' ? 'Resting' : 'Holding the line', rests === 'camps' ? 200 : FX, rests === 'camps' ? 150 : 150, '#fff', 15);
    if (loaded && !fighting.length && !s && small) write('No session is open', (FX - 60) / 2, FY - 30, '#fff', 11);
    if (fin) {
      const { k, move, t } = fin, [x, y] = spot(t.key), colours = tint(worn(t.key).w - 1); move.draw(g, { k, x: FX, y: FY - 6, tall: 43 * size, from: [x + 38, y - 22], w: W, h: H, tint: colours, small, calm, tier: worn(t.key).w - 1, left: -OX, right: WIDE - OX, top: -OY }); g.globalAlpha = 1;
      if (k > move.hit && k < move.hit + 0.09 && !calm) whole('rgba(255,244,210,.18)');
      if (k > move.hit) { const pop = Math.max(0, 0.12 - (k - move.hit)) * 5; g.globalAlpha = Math.min(1, (CRIT - k) * 5); write('CRITICAL!', FX, small ? Math.max(16, top - 18) : 156, '#ffd36b', Math.round((small ? 17 : 30) * (1 + pop))); if (!small) write(move.name, FX, 176, colours[0], 16); g.globalAlpha = 1; }
    } else if (!s && turn?.done && turn.crit && !moveOf(turn) && turn.t < turn.rolling + 0.9) {
      if (turn.t < turn.rolling + 0.15) whole('rgba(255,230,140,.35)');
      for (let k = 0; k < 12; k++) { const a = (k * Math.PI) / 6 + clock * 2; for (let r = small ? 26 : 46; r < (small ? 62 : 100); r += 7) rect(FX + Math.cos(a) * r - 2, (small ? FY - 40 : 240) + Math.sin(a) * r * 0.7 - 2, r < 80 ? 5 : 3, r < 80 ? 5 : 3, k % 2 ? '#ffd36b' : '#fff3c4'); }
      write('CRITICAL!', FX, small ? FY - 62 : 168, '#ffd36b', small ? 17 : 30);
    }
    drawLooks(size, true); drawSparks(g, Math.min(0.1, Math.max(0, clock - painted))); painted = clock; g.globalAlpha = 1;
    if (deed && deed.t >= 0 && !s && !slammed && [deed.from, deed.to].every((k) => fighting.some((t) => t.key === k))) { drawPower(g, deed.what, deed.t, spot(deed.from), spot(deed.to), [FX, FY - (small ? 20 * size : 62)], size); const [x, y] = deed.what === 'again' || deed.what === 'smite' ? [FX - (small ? 40 : 96), FY - (small ? 34 * size : 150)] : spot(deed.to), late = deed.t - (deed.what === 'heal' || deed.what === 'cheer' ? 0.3 : 0); if (late > 0) { g.globalAlpha = Math.min(1, (POWER_LASTS - deed.t) * 3); write(deed.text, x, y - (deed.what === 'again' || deed.what === 'smite' ? 0 : small ? 74 : 108) - late * 18, deed.what === 'heal' ? '#8ff0a8' : '#ffd36b', small ? 11 : 14); g.globalAlpha = 1; } }
    if (falls && falls.t > 0.8 && !small && !s) { g.globalAlpha = Math.min(1, (falls.t - 0.8) * 5); write(`${foe.name} is beaten`, 250, 118, '#ffe08a', 20); write(GOINGS[foe.art]!.say, 250, 138, '#fff', 13); g.globalAlpha = 1; }
    if (game.dice && !small && !s && !slammed && !falls?.again) drawDie();
    for (const f of floats) if (f.t <= 1.4) write(f.text, f.x, f.y - (1.4 - f.t) * 16, f.c, f.s);
    if (look) drawStrike(g, look);
    if (small && quested) questBar(quested, !!s && small);
    if (small && !s) { g.font = 'bold 11px Consolas, monospace'; const text = `${fmt(game.money)} gold`, long = g.measureText(text).width; write(text, 8 + long / 2, 15, '#ffd36b'); if (wise.all) { const more = `${wisdom()} Wisdom`; write(more, 20 + long + g.measureText(more).width / 2, 15, '#cfcaff'); } }
    g.restore();
  }
  // ---- the die: a real twenty-sided solid, thrown from the attacker, bouncing to rest ----
  type V = [number, number, number];
  const unit = (v: V): V => { const l = Math.hypot(...v) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
  const P = (1 + Math.sqrt(5)) / 2;
  const CORNERS = ([[-1, P, 0], [1, P, 0], [-1, -P, 0], [1, -P, 0], [0, -1, P], [0, 1, P], [0, -1, -P], [0, 1, -P], [P, 0, -1], [P, 0, 1], [-P, 0, -1], [-P, 0, 1]] as V[]).map(unit);
  const FACES: V[] = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]];
  const sum = (a: V, b: V, c: V): V => unit([a[0] + b[0] + c[0], a[1] + b[1] + c[1], a[2] + b[2] + c[2]]);
  /** Turns v round a unit axis by an angle. */
  const spin = (v: V, k: V, a: number): V => { const c = Math.cos(a), n = Math.sin(a), d = (k[0] * v[0] + k[1] * v[1] + k[2] * v[2]) * (1 - c); return [v[0] * c + (k[1] * v[2] - k[2] * v[1]) * n + k[0] * d, v[1] * c + (k[2] * v[0] - k[0] * v[2]) * n + k[1] * d, v[2] * c + (k[0] * v[1] - k[1] * v[0]) * n + k[2] * d]; };
  function drawDie(): void {
    const t = turn; if (!t) return;
    const q = Math.min(1, t.t / t.rolling), left = (1 - q) ** 2, chosen = t.roll - 1, n = sum(...(FACES[chosen]!.map((i) => CORNERS[i]!) as [V, V, V]));
    // At rest the rolled face looks at us; before that the die is still turning away from it
    const axis: V = Math.hypot(n[0], n[1]) > 0.01 ? unit([n[1], -n[0], 0]) : [1, 0, 0], front = Math.acos(Math.max(-1, Math.min(1, n[2]))), tumble = unit([0.7, 0.3 + (t.roll % 3) * 0.2, 0.6]);
    const turned = CORNERS.map((v) => spin(spin(v, axis, front), tumble, left * 14));
    const [fx] = spot(t.key), R = 19, x = fx + 20 + (388 - fx - 20) * (1 - (1 - q) ** 1.6), y = 312 - Math.abs(Math.sin(q * Math.PI * 2.5)) * (1 - q) * 110 - R + 4;
    ell(g, x, 314, R * 0.9, 4, 'rgba(0,0,0,.35)');
    const tint = !t.done ? [186, 160, 255] : t.crit ? [255, 205, 80] : t.ok ? [90, 220, 160] : [240, 110, 100];
    const faces = FACES.map((f, k) => { const pts = f.map((i) => turned[i]!) as [V, V, V]; return { k, pts, c: sum(...pts) }; }).filter((f) => f.c[2] > 0).sort((a, b) => a.c[2] - b.c[2]);
    for (const f of faces) {
      const light = 0.45 + 0.55 * Math.max(0, f.c[0] * -0.4 + f.c[1] * 0.55 + f.c[2] * 0.73);
      g.beginPath(); f.pts.forEach((v, i) => g[i ? 'lineTo' : 'moveTo'](x + v[0] * R, y - v[1] * R)); g.closePath();
      g.fillStyle = `rgb(${tint.map((c) => Math.round(c * light)).join()})`; g.fill(); g.strokeStyle = INKLINE; g.lineWidth = 1; g.stroke();
    }
    const face = faces.find((f) => f.k === chosen);
    if (face && face.c[2] > 0.8) { g.font = 'bold 11px Consolas, monospace'; g.textAlign = 'center'; g.fillStyle = INKLINE; g.fillText(String(t.roll), x + face.c[0] * R * 0.8, y - face.c[1] * R * 0.8 + 4); }
    if (!t.done) return;
    const word = t.crit ? `NAT ${t.roll}` : t.roll === 1 ? 'NAT 1' : t.ok ? 'HIT' : 'MISS', label = `${t.roll}${t.aim < 0 ? '−' : '+'}${Math.abs(t.aim)}=${t.roll + t.aim}  ${word}`;
    g.font = 'bold 11px Consolas, monospace'; const wide = g.measureText(label).width + 10; plate(x - wide / 2, y - R - 18, wide, 14); write(label, x, y - R - 8, `rgb(${tint.join()})`);
  }

  // ---- the character: what a ghost wears, and what gold buys it ----
  /** What on the shown character changes with the gold, filled again without building it. */
  let shelf: (() => void)[] = [], root: HTMLElement | null = null;
  /** The piece looked at in each row, when it is not the next one to buy. */
  let seen: Partial<Record<Slot, number>> = {};
  const fillShelf = (): void => { if (root?.isConnected) for (const f of shelf) f(); };
  /** The feat looked at in the tree. */
  let looked: FeatKey | '' = '';
  /** The feat tree of one ghost: what it learned, what it can learn now, and what a feat would be worth. */
  let side: 'strength' | 'looks' = 'strength', gazed = '';
  /** The two tables of feats: those that change numbers, and those that are only seen. */
  function sides(t: Tool, n: number): HTMLElement {
    const w = worn(t.key), free = { strength: toPick(w, n) + epicToPick(w, n), looks: looksToPick(w, n) };
    return el('div', 'pages sides', ...(['strength', 'looks'] as const).map((v) => { const b = button(v === 'looks' ? 'Looks' : 'Strength', () => { side = v; o.changed(); }, free[v] ? 'dot' : ''); b.dataset.k = `side ${v}`; b.setAttribute('aria-pressed', String(side === v)); if (free[v]) b.title = `${free[v]} to pick`; return b; }));
  }
  function looksOf(t: Tool, n: number): HTMLElement {
    const key = t.key, w = worn(key), free = looksToPick(w, n), have = (l: LookFeat): boolean => !!w.looks?.includes(l.key), bare = (Object.keys(GROUPS) as Group[]).find((g) => gazed === `original ${g}`), at: LookFeat = bare ? { key: gazed, group: bare, name: 'Original', text: ORIGINAL[bare] } : lookOf(gazed) ?? LOOKS.find((l) => !have(l)) ?? LOOKS[0]!, on = bare ? !shows(w, bare) : shows(w, at.group)?.key === at.key;
    const keep = (): void => { dirty = true; void persist(true); o.changed(); }, field = onField().some((x) => x.key === key) && !down(key), arms = !!cls(key) && w.w > 0;
    const see = button('Show it', () => demoOf(key, at)), act = bare ? (on ? null : button('Wear it', () => { delete w.shows?.[bare]; undemo(key); keep(); }, 'main')) : have(at) ? button(on ? 'Take off' : 'Wear it', () => { const l = (w.shows ??= {}); if (on) { delete l[at.group]; undemo(key); } else { l[at.group] = at.key; demoOf(key, at); } keep(); }, on ? '' : 'main') : free ? button('Take it', () => { if (!learn(w, at.key, level(key))) return; gazed = at.key; demoOf(key, at); o.say(`${t.name} learned ${at.name}`); keep(); }, 'main') : null;
    see.dataset.k = 'see'; if (act) act.dataset.k = 'take'; see.disabled = !field; if (!field) see.title = 'Its ghost is not on the field';
    const original = (group: Group): HTMLElement => { const shown = !shows(w, group), k = `original ${group}`, img = new Image(), b = button('', () => { gazed = k; o.changed(); }, `node learned${shown ? ' on' : ''}`); img.src = sign('original'); img.alt = ''; b.append(img, el('span', '', 'Original')); b.dataset.k = `look ${k}`; b.title = ORIGINAL[group]; b.ariaLabel = `Original ${GROUPS[group][0]}${shown ? ', worn' : ', learned'}`; b.setAttribute('aria-pressed', String(at.key === k)); return b; };
    const rows = (Object.keys(GROUPS) as Group[]).flatMap((group) => [el('h4', '', GROUPS[group][0], el('span', '', ` ${GROUPS[group][1]}`)), el('div', 'row', original(group), ...LOOKS.filter((l) => l.group === group).map((l) => {
      const mine = have(l), shown = shows(w, group)?.key === l.key, img = new Image(), b = button('', () => { gazed = l.key; letting = ''; if (field) demoOf(key, l); o.changed(); }, `node ${mine ? 'learned' : 'open'}${shown ? ' on' : ''}`); img.src = sign(l.key); img.alt = ''; b.append(img, el('span', '', l.name)); b.dataset.k = `look ${l.key}`; b.title = l.text; b.ariaLabel = `${l.name}${shown ? ', worn' : mine ? ', learned' : ''}`; b.setAttribute('aria-pressed', String(at.key === l.key)); return b;
    }))]);
    const next = n >= LAST_LOOK ? 'all chosen' : `next at level ${nextLookLevel(n)}`;
    return el('section', 'feats', sides(t, n), el('b', free ? 'ready' : '', `${w.looks?.length ?? 0} of ${lookSlots(LAST_LOOK)} learned · ${free ? `${free} to pick` : next}`), el('div', 'about', el('b', '', at.name), el('small', '', `Only seen, ${GROUPS[at.group][1]}`), el('p', '', at.text), ...((at.group === 'weapon' || at.group === 'crit') && !arms ? [el('small', '', 'Needs a class and a weapon.')] : []), el('div', 'acts', ...(bare ? on ? [el('small', '', 'Worn now')] : [] : [see]), ...(act ? [act] : [])), ...(!bare && have(at) ? [letGo(t, n, at.key, at.name, () => forgetLook(w, at.key))] : []), ...(!bare && !have(at) && !free && n >= LAST_LOOK ? [el('small', '', 'Forget another look first.')] : [])), el('div', 'sights', ...rows));
  }
  /** The button that forgets a feat for gold. It asks once more, since the choice is lost. */
  let letting = '';
  function letGo(t: Tool, n: number, k: string, called: string, does: () => boolean): HTMLElement {
    const cost = swapCost(n), id = `${t.key} ${k}`, sure = letting === id, b = button(sure ? 'Click again to forget it' : `Forget it · ${fmt(cost)} gold`, () => { if (letting !== id) { letting = id; o.changed(); return; } letting = ''; spend(cost, () => { if (does()) o.say(`${t.name} forgot ${called}`); }); }, 'forget');
    b.dataset.k = 'forget'; b.title = 'Then another one can be chosen'; shelf.push(() => { b.disabled = game.money < cost; }); return b;
  }
  function tree(t: Tool, n: number): HTMLElement {
    if (side === 'looks') return looksOf(t, n);
    const key = t.key, w = worn(key), free = toPick(w, n), at = looked || (free ? FEATS.find((f) => canTake(w, f.key))?.key : undefined);
    const keep = (): void => { dirty = true; void persist(true); o.changed(); };
    const stances = FEATS.filter((f) => f.stance && has(w, f.key));
    const stance = stances.length ? el('div', 'stances', ...[undefined, ...stances].map((f) => { const b = button(f?.name ?? 'Normal', () => { w.stance = f?.key; keep(); }); b.dataset.k = `stance ${f?.key ?? 'normal'}`; b.setAttribute('aria-pressed', String(stanceOf(w)?.key === f?.key)); return b; })) : null;
    const columns = COLUMNS.map((col) => el('div', 'col', el('h4', '', col), ...FEATS.filter((f) => f.col === col).flatMap((f, i) => {
      const state = has(w, f.key) ? 'learned' : canTake(w, f.key) ? 'open' : 'locked', img = new Image(), b = button('', () => { looked = f.key; letting = ''; o.changed(); }, `node ${state}`);
      img.src = sign(f.key); img.alt = ''; b.append(img, el('span', '', f.name)); b.dataset.k = `feat ${f.key}`; b.title = `${f.name}: ${f.text}`; b.ariaLabel = `${f.name}, ${state === 'learned' ? 'learned' : state === 'open' ? 'can be learned' : `needs ${feat(f.needs!)!.name}`}`; b.setAttribute('aria-pressed', String(at === f.key));
      return i && f.needs ? [el('i', 'link'), b] : i ? [el('i', 'link free'), b] : [b];
    })));
    const about: HTMLElement[] = [], f = at ? feat(at)! : undefined;
    if (f) {
      const worth = el('small', 'worth');
      shelf.push(() => {
        const flat: Partial<Record<FeatKey, string>> = { sneak: fighters().length > 1 ? '' : 'Needs a second ghost in the fight.', watch: '25% more damage while it is fresh.', treasure: `${TREASURE_GAIN * 100}% more gold from its hits.`, study: 'A commit gives 12 XP, not 10.', tough: 'Up longer before it goes down.', parry: 'One hit less from every monster.', riposte: 'About 4% more damage.', inspire: fighters().length > 1 ? 'The other ghosts hit more often.' : 'Needs a second ghost in the fight.' };
        if (f.key in flat) { worth.textContent = flat[f.key]!; return; }
        const hard = effort(t) || 1, before = perTurn(t.key, hard, w), after = perTurn(t.key, hard, { ...w, feats: [...(w.feats ?? []), f.key], stance: f.stance ? f.key : w.stance }), pct = before ? Math.round((after / before - 1) * 100) : 0;
        worth.textContent = has(w, f.key) && (!f.stance || stanceOf(w)?.key === f.key) ? `In use: ${fmt(before)} damage a turn.` : `vs ${foeAt(game.m).name} (AC ${foeAt(game.m).ac}): ${before.toFixed(before < 100 ? 1 : 0)} → ${after.toFixed(after < 100 ? 1 : 0)} a turn (${pct < 0 ? '−' : '+'}${Math.abs(pct)}%)`;
        worth.className = `worth ${pct < 0 ? 'down' : 'up'}`;
      });
      about.push(el('b', '', f.name), el('small', '', `${f.stance ? 'Stance' : 'Always on'}${f.needs ? ` · after ${feat(f.needs)!.name}` : ''}`), el('p', '', f.text), worth);
      if (has(w, f.key)) { const on = holds(w, f.key); about.push(on ? el('small', '', `Learned. ${on.name} needs it.`) : letGo(t, n, f.key, f.name, () => forget(w, f.key))); }
      else if (!canTake(w, f.key)) about.push(el('small', '', `Learn ${feat(f.needs!)!.name} first.`));
      else if (!free) about.push(el('small', '', nextFeatLevel(n) ? `Your next feat is at level ${nextFeatLevel(n)}.` : 'All feats are chosen. Forget one first.'));
      else { const b = button(`Take ${f.name}`, () => { if (!toPick(w, level(key)) || !canTake(w, f.key)) return; (w.feats ??= []).push(f.key); if (f.stance) w.stance = f.key; looked = f.key; o.say(`${t.name} learned ${f.name}`); keep(); }, 'main'); b.dataset.k = 'take'; about.push(b); }
    }
    const epic: HTMLElement[] = [];
    if (n >= 16 || w.epic) {
      const b = button('Take', () => { if (!epicToPick(w, level(key))) return; w.epic = (w.epic ?? 0) + 1; o.say(`${t.name} is now Epic Prowess ${w.epic}`); keep(); }); b.dataset.k = 'epic'; b.disabled = !epicToPick(w, n);
      epic.push(el('div', 'offer', el('span', '', el('b', '', `Epic Prowess${w.epic ? ` ${w.epic}` : ''}`), el('small', '', `+${EPIC_GAIN * 100}% damage each time · ${epicToPick(w, n) ? `${epicToPick(w, n)} to pick` : `next at level ${nextEpicLevel(n)}`}`)), b));
    }
    const next = nextFeatLevel(n), head = free ? `${free} to pick` : next ? `next at level ${next}` : 'all chosen';
    return el('section', 'feats', sides(t, n), el('b', free ? 'ready' : '', `${w.feats?.length ?? 0} of ${FEAT_LEVELS.length} learned · ${head}`), ...(stance ? [stance] : []), ...(about.length ? [el('div', 'about', ...about)] : []), el('div', 'tree', ...columns), ...epic);
  }
  /** The charms that were found. A ghost carries one, and one ghost carries it. */
  function charmsOf(t: Tool): HTMLElement {
    const w = worn(t.key), on = charm(w.charm ?? ''), rank = on ? game.charms?.[on.key] : undefined;
    const tiles = CHARMS.map((c) => {
      const r = game.charms?.[c.key], img = new Image(), mine = w.charm === c.key, other = Object.keys(game.gear).find((k) => k !== t.key && game.gear[k]!.charm === c.key), b = button('', () => { if (r === undefined) return; carry(game.gear, t.key, mine ? undefined : c.key); keepQuest(); }, r === undefined ? 'tile no' : `tile r${r}${mine ? ' on' : ''}`);
      img.src = charmSign(c.key); img.alt = ''; b.append(img); b.dataset.k = `charm ${c.key}`; b.disabled = r === undefined; b.title = b.ariaLabel = r === undefined ? 'Not found yet' : `${RANKS[r]} ${c.name}: ${c.text(c.by[r]!)}${other ? `. ${name(other)} carries it` : ''}`; if (r !== undefined) b.setAttribute('aria-pressed', String(mine)); return b;
    });
    return el('section', '', el('h3', '', 'Charm'), el('b', '', on && rank !== undefined ? on.name : 'No charm'), el('small', '', on && rank !== undefined ? `${RANKS[rank]}: ${on.text(on.by[rank]!)}` : Object.keys(game.charms ?? {}).length ? 'Choose one to carry' : 'Finished quests leave them'), el('div', 'tiles of-charms', ...tiles));
  }

  // ---- the quest of one tool ----
  let draft = '', size = 1, planned: Planned[] | null = null, asked = 0, loot: { key: string; charm: CharmKey; rank: number; gold: number } | null = null;
  /** What the backlog holds for the tools, read again when the tab is looked at. */
  async function readPlanned(): Promise<void> { if (Date.now() - asked < 20_000) return; asked = Date.now(); try { const a = await (await fetch('api/ghosts/backlog')).json() as { ok: boolean; items?: Planned[] }; if (a.items) { planned = a.items; o.changed(); } } catch { /* asked again later */ } }
  function hunt(key: string, text: string, item?: string): void { if (!text.trim()) return; (document.activeElement as HTMLElement | null)?.blur(); worn(key); (game.quests ??= {})[key] = begin(text, size, MONSTERS, Date.now(), item); draft = ''; loot = null; o.say(`The quest is on: ${quest(key)!.name}`); keepQuest(); }
  async function finish(t: Tool): Promise<void> {
    const q = quest(t.key); if (!q || q.chest) return; q.chest = Date.now(); sinking = { key: t.key, t: 0 }; note(t.name, `Quest: ${q.name}`, 'finished', 'crit', [`${t.name}: quest`, 'finished']); keepQuest(); if (!q.item) return;
    try { const a = await (await fetch('api/ghosts/backlog/move', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ id: q.item, lane: 'done' }) })).json() as { ok: boolean; hint?: string }; asked = 0; if (!a.ok) o.say(`Its backlog item stays open. ${a.hint ?? ''}`); } catch { o.say('Its backlog item could not be marked as done.'); }
  }
  function lift(t: Tool): void {
    const q = quest(t.key); if (!q?.chest) return; const got = openChest(q.size, game.charms ?? {}, helps(t.key, 'key')), gold = got.fresh ? 0 : bounty(foeAt(far()).hp) * (1 + HITS) * (got.rank + 1);
    if (got.fresh) (game.charms ??= {})[got.charm] = got.rank; game.money += gold; loot = { key: t.key, charm: got.charm, rank: got.rank, gold };
    game.trophies = [...(game.trophies ?? []), { name: q.name, tool: t.name, art: q.art, hue: q.hue, at: q.chest, days: daysOf(q.since, q.chest), commits: q.commits, checks: q.checks, size: q.size, charm: got.charm, rank: got.rank }].slice(-TROPHIES_MOST);
    delete game.quests![t.key]; keepQuest();
  }
  function questOf(t: Tool): HTMLElement {
    const key = t.key, q = quest(key), act = (text: string, k: string, f: () => void, cls = ''): HTMLButtonElement => { const b = button(text, f, cls); b.dataset.k = `quest ${k}`; return b; }, img = (src: string): HTMLImageElement => { const i = new Image(); i.src = src; i.alt = ''; return i; };
    if (loot?.key === key) {
      const l = loot, mine = game.gear[key]?.charm === l.charm, held = charm(game.gear[key]?.charm ?? '');
      return el('div', 'quest', el('b', 'title', 'You found a charm'), card(l.charm, l.rank), el('p', '', l.gold ? `You have one as good already, so it is sold for ${fmt(l.gold)} gold.` : `A ghost carries one charm.${held && !mine ? ` ${t.name} carries ${held.name} now.` : ' It goes with any gear.'}`),
        el('div', 'does', ...(l.gold ? [] : [act(mine ? `${t.name} carries it` : `Let ${t.name} carry it`, 'carry', () => { worn(key); carry(game.gear, key, l.charm); loot = null; keepQuest(); }, 'main')]), act('See the trophy', 'trophy', () => { loot = null; o.changed(); showHall(); }), act('Next quest', 'next', () => { loot = null; o.changed(); })));
    }
    if (q?.chest) return el('div', 'quest', el('b', 'title', `“${q.name}” is finished!`), el('p', '', 'The boss left a chest.'), el('div', 'does', act('Open the chest', 'open', () => lift(t), 'main')));
    if (q) {
      const done = weak(q), bar = el('i'), b = el('div', 'boss', img(face(q.art, q.hue))), health = el('div', done ? 'health weak' : 'health', bar); bar.style.width = `${(100 * q.hp) / q.max}%`; health.role = 'img'; health.ariaLabel = `${Math.round((100 * q.hp) / q.max)}% of its health is left`;
      return el('div', 'quest', b, el('b', 'title', q.name), el('small', '', `${SIZES[q.size]!.name} · ${q.commits} ${q.commits === 1 ? 'commit' : 'commits'}, ${q.checks} passed ${q.checks === 1 ? 'check' : 'checks'}`), health,
        el('p', '', done ? 'Your sessions did their part. When it is really finished, strike the last blow.' : `A commit takes ${WORN_BY.commit} of its ${q.max} health, a passed check ${WORN_BY.test}. You can finish it at any time.`), ...(q.item ? [el('small', '', 'Its backlog item becomes done with it.')] : []),
        el('div', 'does', act('It is done!', 'done', () => void finish(t), 'main'), act('Drop it', 'drop', () => { delete game.quests![key]; o.say('The quest is dropped.'); keepQuest(); })));
    }
    void readPlanned(); const text = el('input') as HTMLInputElement; text.value = draft; text.maxLength = NAME_MOST; text.placeholder = 'Finish the release'; text.ariaLabel = 'What do you want to finish?'; text.dataset.k = 'quest name'; text.oninput = () => { draft = text.value; }; text.onkeydown = (e) => { if (e.key === 'Enter') hunt(key, text.value); };
    const rank: Record<string, number> = { check: 0, run: 1, next: 2, idea: 3 }, l = (planned ?? []).filter((i) => i.key === key && !i.arch && i.lane in rank).sort((a, b) => rank[a.lane]! - rank[b.lane]!).slice(0, 12), LANE: Record<string, string> = { check: 'to check', run: 'at work', next: 'up next', idea: 'idea' };
    return el('div', 'quest', el('b', 'title', 'What do you want to finish?'), el('p', '', `It becomes ${t.name}’s boss. Your sessions wear it down, and it leaves a charm.`), el('div', 'ask-for', text, act('Hunt this', 'go', () => hunt(key, text.value), 'main')),
      el('h3', '', 'How big is it?'), el('div', 'sizes', ...SIZES.map((s, n) => { const b = act(s.name, `size ${n}`, () => { size = n; o.changed(); }); b.setAttribute('aria-pressed', String(n === size)); return b; })),
      ...(l.length ? [el('h3', '', 'Or take one from its backlog'), ...l.map((i) => el('div', 'item', el('span', '', i.title, el('small', '', [...new Set([i.kind, LANE[i.lane]])].join(', '))), act('Hunt this', `item ${i.id}`, () => hunt(key, i.title, i.id))))] : []));
  }
  function showHall(): void { const d = document.getElementById('hall') as HTMLDialogElement | null; if (!d) return; fillHall(d, { play: (l, late, much) => ears.play(l, late, much), hush: () => ears.stop(), trophies: game.trophies ?? [], found: game.charms ?? {}, m: far(), actors: party().slice(0, 3).map((t): Actor => (x, a, b, now) => { const c = cls(t.key); if (c) x.drawImage(classHero(t.look, c.key, armIn(t.key), worn(t.key), 'plain', -1, now), Math.round(a - MID), Math.round(b - 18 - FEET)); else { const i = hero(t.look, worn(t.key)); x.drawImage(i, Math.round(a + 9 - i.width / 2), b - i.height); } }), retired: Object.entries(game.retired ?? {}).filter(([k]) => !tools.some((t) => t.key === k)).map(([, r]) => r).sort((a, b) => b.at - a.at) }); if (!d.open) d.showModal(); }

  // ---- Wisdom ----
  const star = (): HTMLImageElement => { const i = new Image(); i.src = wiseSign(); i.alt = ''; i.className = 'star'; return i; };
  /** What gives Wisdom, what waits for the person, and what gave the last of it. It belongs to all ghosts together, like the gold. */
  function wisdomOf(): HTMLElement {
    const waits = tools.filter((x) => !x.hidden && x.project?.reqs?.need).slice(0, 4).map((x) => { const n = x.project!.reqs!.need, a = el('a', '', `${x.name}: ${n} ${n === 1 ? 'requirement waits' : 'requirements wait'} for you`) as HTMLAnchorElement; a.href = `requirements.html?tool=${encodeURIComponent(x.key)}`; return a; });
    return el('section', 'wisdom', el('h3', '', 'Wisdom'), el('b', '', `${wisdom()} to spend · ${wise.today} of ${wise.most} earned today`), el('small', '', 'Your own good decisions earn it, never a session working alone. The top tiers cost it.'),
      ...WAYS.map(([, text, n]) => el('div', 'way', el('span', '', text), el('b', 'wise', `+${n}`))), ...(waits.length ? [el('div', 'waits', ...waits)] : []),
      ...(wise.last.length ? [el('h3', 'lately', 'Lately'), ...wise.last.slice(-3).reverse().map((l) => el('div', 'way', el('span', '', `${name(l.tool)}${name(l.tool) ? ': ' : ''}${DID[l.way] ?? ''} ${l.text}`), el('b', 'wise', l.wise ? `+${l.wise}` : 'day full')))] : []));
  }
  // ---- the class ----
  /** The class looked at, when it is not the ghost's own. */
  let other: ClassKey | '' = '';
  /** A ghost that shows its attack every few seconds, as long as it is on the page. */
  function alive(look: string, c: Class, arm: () => ArmKey, gear: Worn): HTMLCanvasElement {
    const face = el('canvas') as HTMLCanvasElement, x = face.getContext('2d')!; face.width = 204; face.height = 150; let from = performance.now();
    const draw = (now: number): void => { if (now !== from && !face.isConnected) return; const k = arm(), a = ARM[k], s = (now - from) / 1000, t = calm || !gear.w ? -1 : (s % (a.time + 1.6)) - 1, at = t < 0 ? -1 : t; const p = at < 0 ? null : a.pose(at); x.clearRect(0, 0, 204, 150); x.drawImage(classHero(look, c.key, k, gear, 'plain', at, now / 1000), Math.round((p?.far ?? 0) * 26) - 6, Math.round(-Math.min(30, p?.up ?? 0) * 0.6)); if (!calm) requestAnimationFrame(draw); };
    draw(from); return face;
  }
  function become(t: Tool, c: Class): void { const w = worn(t.key); w.cls = c.key; w.arm = c.arms[0]; o.say(`${t.name} is a ${c.name} now`); other = ''; seen = {}; dirty = true; void persist(true); o.changed(); }
  /** For a ghost without a class: all of them, each showing its attacks. */
  function choose(t: Tool): HTMLElement {
    const w = worn(t.key), gear: Worn = { w: Math.max(2, w.w), h: Math.max(2, w.h), a: Math.max(2, w.a) };
    const cards = CLASSES.map((c, k) => {
      const step = (): ArmKey => c.arms[Math.floor(performance.now() / 5200 + k) % 3]!, b = button(`Be a ${c.name}`, () => become(t, c), 'main'); b.dataset.k = `class ${c.key}`;
      return el('div', 'class', alive(t.look, c, step, gear), el('b', '', c.name), el('small', 'gain', c.gain), el('small', '', c.arms.map((a) => ARMS[a].kind).join(', ')), b);
    });
    return el('section', 'classes', el('h3', '', 'Class'), el('b', '', `What is ${t.name}?`), el('small', '', 'The classes are equally strong. You can change it at any time.'), el('div', 'cards', ...cards));
  }
  /** For one that has a class: the others in small, and what the one looked at does. */
  function reclass(t: Tool, now: Class): HTMLElement {
    const at = classOf(other) ?? now, tiles = CLASSES.map((c) => { const img = new Image(), b = button('', () => { other = c.key; o.changed(); }, c.key === now.key ? 'on' : ''); img.src = classPiece(c.key, c.arms[0]!, 'w', 3); img.alt = ''; b.append(img, c.name); b.dataset.k = `class ${c.key}`; b.setAttribute('aria-pressed', String(c.key === at.key)); return b; });
    const go = button(at === now ? 'Its class' : `Be a ${at.name}`, () => become(t, at), at === now ? '' : 'main'); go.disabled = at === now; go.dataset.k = 'become';
    return el('section', 'classes', el('div', 'four', ...tiles), el('div', 'offer', el('span', '', el('b', '', at.name), el('small', '', at.gain), el('small', '', at.arms.map((a) => ARMS[a].kind).join(', '))), go), el('small', '', 'All are equally strong. Level, feats, gear and gold stay.'));
  }
  /** The three weapons of a class. They are equally strong, so changing costs nothing. */
  function kinds(t: Tool, c: Class, arm: ArmKey): HTMLElement {
    const w = worn(t.key), l = c.arms.map((a) => { const img = new Image(), b = button('', () => { w.arm = a; dirty = true; void persist(true); o.changed(); }); img.src = classPiece(c.key, a, 'w', Math.max(1, w.w)); img.alt = ''; b.append(img, ARMS[a].kind); b.dataset.k = `arm ${a}`; b.title = ARMS[a].how; b.setAttribute('aria-pressed', String(a === arm)); return b; });
    return el('div', '', el('div', 'kinds', ...l), el('small', '', `${ARMS[arm].how} All three are equally strong.`));
  }

  // ---- buying ----
  const spend = (cost: number, get: () => void, wit = 0): void => { if (game.money < cost || wisdom() < wit) return; game.money -= cost; if (wit) game.spent = (game.spent ?? 0) + wit; get(); dirty = true; void persist(true); o.changed(); drawParty(); };
  const soon = (cost: number): string => { const a = rate(); return game.money < cost && a > 0 ? ` · in about ${wait((cost - game.money) / goldFor(a, foeAt(game.m).hp))}` : ''; };
  /** A line that sells something: what it is, and its price. `no` says why it cannot be had yet; `on` is the list that keeps it fresh. */
  function offer(on: (() => void)[], k: string, title: string, about: string, cost: number, no: string, get: () => void, wit = 0, img = ''): HTMLElement {
    const a = el('small'), b = button(`${fmt(cost)} gold`, () => { if (!no) spend(cost, get, wit); }); if (wit) b.append(el('span', 'wise', star(), String(wit))); b.dataset.k = `buy ${k}`; b.ariaLabel = `${title}, ${fmt(cost)} gold${wit ? ` and ${wit} Wisdom` : ''}`;
    on.push(() => { const short = wit - wisdom(); a.textContent = about + (no ? ` · ${no}` : short > 0 ? ` · ${short} more Wisdom needed` : soon(cost)); b.disabled = !!no || game.money < cost || short > 0; });
    const pic = new Image(); pic.src = img; pic.alt = ''; return el('div', 'offer', ...(img ? [pic] : []), el('span', '', el('b', '', title), a), b);
  }
  const forgePrice = (key: string): number => Math.round(forgeCost(worn(key).f ?? 0) * (1 - helps(key, 'anvil') / 100));
  /** What a tier gives a ghost. */
  const gives = (key: string, slot: Slot, i: number): string => { const c = cls(key); return slot === 'w' ? `${dice(DICE[i]!, AIM[i]!)} damage, +${AIM[i]! + (c?.aim ?? 0)} to hit (${Math.round(chance(i, foeAt(game.m).ac, c?.aim) * 100)}%)` : `+${WEAR[i]} damage${slot === 'a' ? `, armor class ${guard(key, i)}` : ''}`; };
  /** One tier of a row, for sale. */
  function sale(t: Tool, c: Class, slot: Slot, i: number, pictured = false): HTMLElement {
    const w = worn(t.key), arm = armIn(t.key), name = namesOf(c, arm, slot)[i - 1]!, costs = SLOTS.find((x) => x[0] === slot)![3];
    return offer(shelf, slot, name, gives(t.key, slot, i), costs[i - 1]!, level(t.key) < NEED[i]! ? `needs level\u00a0${NEED[i]}` : '', () => { w.own[slot] = w[slot] = i; delete seen[slot]; o.say(`${t.name} got ${name}`); }, WISE[slot][i], pictured ? classPiece(c.key, arm, slot, i) : '');
  }
  function forge(t: Tool, c: Class, pictured = false): HTMLElement {
    const w = worn(t.key), n = level(t.key), arm = armIn(t.key), names = namesOf(c, arm, 'w'), had = w.f ?? 0;
    return offer(shelf, 'forge', `Forge to +${had + 1}`, `${times(FORGE_GAIN)} damage`, forgePrice(t.key), !w.w ? 'hold a weapon first' : !canForge(w.own.w, n, wisdom()) ? `first buy ${names[w.own.w]}` : had >= forgeMost(n) ? `level ${2 * had} needed` : '', () => { w.f = had + 1; o.say(`${t.name}: ${names[w.w - 1]} is now +${w.f}`); }, 0, pictured ? classPiece(c.key, arm, 'w', Math.max(1, w.w)) : '');
  }
  /** The rows whose next tier can be had right now, and whether the weapon can be forged. */
  function buyable(key: string): (Slot | 'forge')[] {
    if (!cls(key)) return []; const w = worn(key), n = level(key), l: (Slot | 'forge')[] = SLOTS.filter(([slot, , , costs]) => { const i = w.own[slot] + 1; return i <= costs.length && n >= NEED[i]! && game.money >= costs[i - 1]! && wisdom() >= (WISE[slot][i] ?? 0); }).map((x) => x[0]);
    return w.w && canForge(w.own.w, n, wisdom()) && (w.f ?? 0) < forgeMost(n) && game.money >= forgePrice(key) ? [...l, 'forge'] : l;
  }

  // ---- the sheet: how it is, what it wears, and what it learned, one page at a time ----
  const PAGES = ['now', 'gear', 'feats', 'class'] as const;
  let page: (typeof PAGES)[number] = 'now';
  const turnTo = (p: typeof page): void => { page = p; o.changed(); };
  /** How the ghost is, where its XP came from, and what it could get next. */
  function nowOf(t: Tool, c: Class): HTMLElement[] {
    const key = t.key, w = worn(key), n = level(key), aim = style(key).mods.aim ?? 0, health = el('b'), hits = el('b'), vital = el('small', 'vital'), fact = (b: HTMLElement, text: string, title = ''): HTMLElement => { const d = el('div', '', b, el('small', '', text)); d.title = title; return d; };
    shelf.push(() => { const l = life(key), b = blowOf(game.m, foeAt(game.m).boss); health.textContent = `${Math.ceil(l.h * most(key))}/${most(key)}`; hits.textContent = fmt(perTurn(key, 1)); hits.title = `against ${foeAt(game.m).name}`; vital.textContent = l.down ? `Down · back in ${wait(until(key))}${mood(key) === 'works' ? '' : ', sooner with a working session'}` : `${foeAt(game.m).name} hits it ${Math.round(100 * Math.max(0.05, Math.min(0.95, (21 + b.aim - guard(key)) / 20)))}% of the time`; });
    const x = { works: 0, commit: 0, proven: 0, talk: 0, ...week[key] }, rows: [string, number, string][] = [['You said it works', x.works, ''], ['Commits', x.commit, ''], ['Messages', x.talk, ''], ['Checks and edits, proven', x.proven, ''], ['Checks and edits, waiting', later[key] ?? 0, 'held']], top = Math.max(1, ...rows.map((r) => r[1]));
    const free = toPick(w, n) + epicToPick(w, n), unseen = looksToPick(w, n), can = buyable(key), sight = new Image(), choice = button('Choose', () => { side = 'looks'; turnTo('feats'); }, 'main'), pick = button('Choose', () => { side = 'strength'; turnTo('feats'); }, 'main'), sign1 = new Image(); pick.dataset.k = 'to feats'; sign1.src = sign('focus'); sign1.alt = ''; choice.dataset.k = 'to looks'; sight.src = sign('dragon'); sight.alt = '';
    const next = [...(free ? [el('div', 'offer', sign1, el('span', '', el('b', '', `${free} ${free === 1 ? 'feat' : 'feats'} to pick`), el('small', '', 'Its level gave it')), pick)] : []), ...(unseen ? [el('div', 'offer', sight, el('span', '', el('b', '', `${unseen} ${unseen === 1 ? 'look' : 'looks'} to pick`), el('small', '', 'Only for the eye')), choice)] : []), ...can.map((k) => (k === 'forge' ? forge(t, c, true) : sale(t, c, k, w.own[k] + 1, true)))].slice(0, 3);
    return [el('div', 'facts', fact(health, 'Health'), fact(el('b', '', String(guard(key))), 'Armor class'), fact(el('b', '', signed(AIM[w.w]! + aim).replace(' ', '')), 'To hit'), fact(hits, 'Damage a turn', `${dice(DICE[w.w]!, AIM[w.w]! + WEAR[w.h]! + WEAR[w.a]! + game.train)}, times its level, forging and feats`)), vital,
      el('section', 'from', el('h3', '', 'XP this week'), ...rows.map(([text, v, k]) => { const i = el('i', k); i.style.width = `${(100 * v) / top}%`; return el('div', '', el('span', '', text), el('span', 'line', i), el('b', '', part(v))); }), el('small', '', 'Checks and edits count when a commit or your “It works” proves them.')),
      el('section', '', el('h3', '', 'Next'), ...(next.length ? next : [el('small', '', 'Nothing to choose or buy right now.')]))];
  }
  function gearOf(t: Tool, c: Class): HTMLElement[] {
    const key = t.key, w = worn(key), arm = armIn(key), forged = w.f ?? 0;
    return [...SLOTS.map(([slot, title]) => {
      const names = namesOf(c, arm, slot), own = w.own[slot], on = w[slot], at = seen[slot] && seen[slot]! > own ? seen[slot]! : own + 1;
      const tiles = names.map((label, k) => {
        const i = k + 1, img = new Image(), b = button('', () => { if (i > own) { seen[slot] = i; } else { w[slot] = i; dirty = true; void persist(true); } o.changed(); }, `${i === on ? 'tile on' : i <= own ? 'tile' : i === at ? 'tile at' : 'tile no'}${i > own && WISE[slot][i] ? ' wit' : ''}`); if (i > own && WISE[slot][i]) b.append(star());
        img.src = classPiece(c.key, arm, slot, i); img.alt = ''; b.append(img); b.dataset.k = `${slot}${i}`; b.title = `${label}: ${gives(key, slot, i)}`; b.ariaLabel = `${label}, ${i === on ? 'worn' : i <= own ? 'bought, wear it' : 'not bought, see its price'}`; if (i <= own) b.setAttribute('aria-pressed', String(i === on)); return b;
      });
      return el('section', '', el('h3', '', title), el('b', '', on ? names[on - 1]! + (slot === 'w' && forged ? ` +${forged}` : '') : { w: 'Bare hands', h: 'No hat', a: 'No armor' }[slot]), el('small', '', on || slot === 'w' ? gives(key, slot, on) : 'Nothing worn yet'), ...(slot === 'w' ? [kinds(t, c, arm)] : []), el('div', 'tiles', ...tiles), ...(at <= names.length ? [sale(t, c, slot, at)] : []), ...(slot === 'w' && own ? [forge(t, c)] : []));
    }), charmsOf(t)];
  }
  function character(t: Tool): HTMLElement {
    const key = t.key, { level: n, xp: have, next: need } = levelOf(xp[key] ?? 0), w = worn(key), c = cls(key), arm = armIn(key), late = Math.floor(later[key] ?? 0); shelf = [];
    const wears = SLOTS.map(([slot, , names]) => (c ? namesOf(c, arm, slot) : names)[w[slot] - 1]).filter(Boolean).join(', ') || 'nothing yet', doll = c ? alive(t.look, c, () => arm, w) : new Image(); if (doll instanceof HTMLImageElement) { doll.src = hero(t.look, w).toDataURL(); doll.alt = `${t.name}, wearing ${wears}`; } else { doll.setAttribute('role', 'img'); doll.ariaLabel = `${t.name}, wearing ${wears}`; }
    const sure = el('i'), more = el('i', 'held'), bar = el('span', 'xp', sure, more); sure.style.width = `${(100 * have) / need}%`; sure.style.background = colourOf(t.look).a; more.style.width = `${(100 * late) / need}%`; bar.role = 'img'; bar.ariaLabel = `${have} of ${need} XP to level ${n + 1}${late ? `, ${late} more wait for a result` : ''}`;
    const dots = { now: false, gear: buyable(key).length > 0, feats: picks(key, n) > 0, class: false }, pages = el('div', 'pages', ...PAGES.map((p) => { const b = button({ now: 'Now', gear: 'Gear', feats: 'Feats', class: 'Class' }[p], () => turnTo(p), dots[p] ? 'dot' : ''); b.dataset.k = `page ${p}`; b.setAttribute('aria-pressed', String(page === p)); if (dots[p]) b.title = p === 'gear' ? 'There is something you can buy' : 'There is a feat to pick'; return b; }));
    root = el('div', 'character', el('div', 'brow', el('div', 'doll', doll), el('div', '', el('b', 'lv', `Level ${n}${c ? ` ${c.name}` : ''}`), ...(c ? [el('small', '', c.gain)] : []), bar, el('small', '', `${have} of ${need} XP`), ...(late ? [el('small', 'late', `+${late} when a result works`)] : []))),
      ...(c ? [pages, ...(page === 'now' ? nowOf(t, c) : page === 'gear' ? gearOf(t, c) : page === 'feats' ? [tree(t, n)] : [reclass(t, c)])] : [choose(t), tree(t, n)]));
    for (const f of shelf) f(); return root;
  }

  // ---- what all ghosts share: Wisdom, and the training of the party ----
  let common: (() => void)[] = [];
  function drawParty(): void {
    if (shared.hidden) return; common = []; const close = button('Close', () => { shared.hidden = true; purse.setAttribute('aria-expanded', 'false'); purse.focus(); });
    shared.replaceChildren(el('div', 'character', el('div', 'level', el('h2', '', 'All ghosts together'), close), el('small', '', `${fmt(game.money)} gold to spend`), game.train >= TRAIN_MOST ? el('small', '', `Party training is complete: every hit +${TRAIN_MOST} damage`) : offer(common, 'train', 'Party training', `level ${game.train} of ${TRAIN_MOST}, each gives every hit +1 damage`, trainCost(game.train), '', () => { game.train++; }), wisdomOf())); for (const f of common) f();
  }
  purse.onclick = () => { shared.hidden = !shared.hidden; purse.setAttribute('aria-expanded', String(!shared.hidden)); drawParty(); };
  shared.onclick = (e) => e.stopPropagation(); shared.onkeydown = (e) => { if (e.key === 'Escape') { e.stopPropagation(); shared.hidden = true; purse.setAttribute('aria-expanded', 'false'); purse.focus(); } };

  // ---- the camp: nobody works, so here is what could be next ----
  const camp = el('div', 'camp'); camp.hidden = true; camp.onclick = (e) => e.stopPropagation(); if (!small) field.append(camp);
  let camped = '', starting = false;
  function drawCamp(): void {
    const on = (quiet() === 'camps' || quiet() === 'done') && recap.hidden && !replays.length && !strikes.length && !waiting.length; if (!on) { camp.hidden = true; return; } void readPlanned();
    const order = tools.filter((t) => !t.hidden).sort((a, b) => Number(b.key === selected) - Number(a.key === selected) || Math.max(0, ...b.sessions.map((s) => s.last || s.since)) - Math.max(0, ...a.sessions.map((s) => s.last || s.since))).map((t) => t.key), l = (planned ?? []).filter((i) => order.includes(i.key) && (i.lane === 'check' || i.lane === 'next')).sort((a, b) => Number(b.lane === 'check') - Number(a.lane === 'check') || order.indexOf(a.key) - order.indexOf(b.key)), i = l[0];
    camp.hidden = !i; const now = JSON.stringify([i, starting]); if (!i || now === camped) return; camped = now;
    const go = i.lane === 'check' ? (() => { const a = el('a', 'go', 'Look at it') as HTMLAnchorElement; a.href = `backlog.html?tool=${encodeURIComponent(i.key)}`; return a; })() : button(starting ? 'Starting…' : 'Start', () => void startOn(i), 'main'); if (go instanceof HTMLButtonElement) { go.disabled = starting; go.title = 'Starts a session on it'; }
    camp.replaceChildren(el('span', '', el('small', '', i.lane === 'check' ? `${name(i.key)}: ready to try` : `${name(i.key)}: up next`), el('b', '', i.title)), go);
  }
  async function startOn(i: Planned): Promise<void> {
    if (starting) return; starting = true; drawCamp();
    try { const a = await (await fetch('api/ghosts/backlog/start', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ id: i.id, mode: 'ask', where: 'new' }) })).json() as { ok: boolean; hint?: string }; asked = 0; planned = null; o.say(a.ok ? `${name(i.key)} starts on it.` : a.hint ?? 'It could not be started.'); } catch { o.say('It could not be started.'); }
    starting = false; camped = ''; drawCamp();
  }

  // ---- keeping ----
  /** `mine` when the person did something here: then this page takes the lead. The monster's name is for VS Code's status bar. */
  async function persist(mine = false): Promise<void> {
    mine ||= unsaved; if (!loaded || !dirty || (!leads && !mine)) return; dirty = false; if (mine) { leads = unsaved = true; touched++; } const ask = mine ? ++asks : 0;
    const foe = foeAt(game.m), body = JSON.stringify({ me, force: mine, game: { ...game, at: Date.now(), foe: foe.name, full: foe.hp } });
    try { const r = await fetch('api/ghosts/hunt', { method: 'POST', headers: { 'content-type': 'application/json' }, body, keepalive: true }), a = r.ok ? await r.json() as Answer : null; if (!a?.ok) { dirty = true; if (a?.led) { leads = false; if (mine) unsaved = false; /* Gear was sold in another window: this game is read again first */ } } /* A file that is busy for a moment is no other window */ else if (mine) { touched++; if (ask === asks) unsaved = false; } } catch { dirty = true; }
    if (ask && ask === asks && unsaved) window.setTimeout(() => void persist(), 1000);
  }
  /** Hidden pages give way to a page that can be seen, and the strip to the full page. */
  const rank = (): number => (document.hidden ? 0 : small ? 1 : 2);
  async function poll(): Promise<void> {
    try {
      const at = touched, a = await (await fetch(`api/ghosts/hunt?me=${me}&rank=${rank()}&after=${shown}`)).json() as Answer;
      if (a.ok) {
        // A page that leads keeps its own game; one that follows, or just took over, has the saved one
        if (at === touched && !unsaved) { const ordered = (a.game?.ordered ?? 0) > (game.ordered ?? 0); if (!loaded || !leads || !a.lead || ordered) { const followed = !loaded || !leads; const l = game.gear; game = { ...fresh(), ...a.game }; game.gear = into(l, game.gear); dirty = rebalanced(game); show.checked = game.dice; showSound(); if (!loaded) turn = null; loaded = true; const away = followed && a.lead && game.at ? (Date.now() - game.at) / 1000 : 0; if (away > 30) rest(away); } leads = !!a.lead; }
        const before = Object.fromEntries(Object.keys(a.xp ?? {}).map((k) => [k, level(k)])), had = Object.keys(xp).length > 0;
        xp = a.xp ?? {}; later = a.held ?? {}; moods = null; week = a.week ?? {}; worked = a.worked ?? 0; give(); if (a.wise) { if (JSON.stringify(a.wise) !== JSON.stringify(wise)) { wise = a.wise; drawParty(); } }
        const all = (a.events ?? []).filter((e) => e.n > shown), first = !shown; if (all.length) { shown = all.at(-1)!.n; localStorage.setItem(SHOWN, String(shown)); }
        for (const e of all) if (e.what === 'test' && quest(e.tool) && Date.now() - e.n < 15_000) checked.set(e.tool, clock); if (leads) for (const e of all) { const q = quest(e.tool); if (e.what === 'test' && q && belongs(q, e.n) && e.n > (q.tested ?? 0)) { wear(q, 'test'); q.tested = e.n; dirty = true; } }
        const commits = all.filter((e) => e.what === 'commit');
        // A strike that landed while no page could deal it is dealt now
        if (leads) { for (const e of landed.filter((x) => !dealt(x.tool, x.n))) deal(e.tool, [e.n]); landed = []; } for (const e of commits) if (!first || !dealt(e.tool, e.n)) join(waiting, { key: e.tool, text: e.text ?? '', n: e.n });
        for (const e of all) { if (e.what === 'works') glad.set(e.tool, clock); if (e.what === 'wise') { if (e.wise) { const at = onField().some((x) => x.key === e.tool) ? spot(e.tool) : [FX - 150, FY]; float(`+${e.wise} Wisdom`, at[0]!, at[1]! - 96, '#cfcaff'); if (!small) o.say(`+${e.wise} Wisdom: ${DID[e.way ?? ''] ?? ''} ${e.text ?? ''}`); } note(name(e.tool) || 'You', `${DID[e.way ?? ''] ?? ''} “${e.text ?? ''}”`, e.wise ? `+${e.wise} Wisdom` : 'enough for today', 'xp'); continue; } const t = onField().find((x) => x.key === e.tool); if (t) { const [x, y] = spot(t.key); if (has(worn(t.key), 'study') && !moments.some((m) => m.what === 'study' && m.key === t.key)) moment('study', t.key); float(e.waits ? `+${e.xp} XP waits` : `+${part(e.xp + (e.freed ?? 0))} XP`, x, y - 96, e.waits ? '#d5dcff' : '#c8ffdf'); } note(name(e.tool), e.title ? `“${e.title}” ${WORK[e.what]}` : `you ${WORK[e.what]}`, e.waits ? `${e.xp} XP waits` : `+${part(e.xp + (e.freed ?? 0))} XP`, 'xp'); }
        if (had) for (const k of Object.keys(xp)) if (level(k) > (before[k] ?? 0) && name(k)) o.say(`${name(k)} reached level ${level(k)}${featSlots(level(k)) + epicSlots(level(k)) > featSlots(before[k] ?? 0) + epicSlots(before[k] ?? 0) ? ': a feat to pick' : lookSlots(level(k)) > lookSlots(before[k] ?? 0) ? ': a look to pick' : NEED.includes(level(k)) ? ': new gear to buy' : ''}`);
        o.changed();
      }
    } catch { /* the page says it is not connected */ }
    window.setTimeout(() => void poll(), 4000);
  }

  sound.onchange = () => { game.sound = { on: sound.checked, v: game.sound?.v ?? 0.5 }; showSound(); if (sound.checked) { ears.wake(); window.setTimeout(() => ears.play(WEAPONS.sword.hit), 120); } else ears.stop(); dirty = true; void persist(true); };
  loud.oninput = () => { game.sound = { on: true, v: Number(loud.value) / 100 }; dirty = true; }; loud.onchange = () => { ears.play(WEAPONS.sword.hit); void persist(true); };
  show.onchange = () => { game.dice = show.checked; dirty = true; void persist(true); };
  /** The strip is as wide as its place. Its pixels stay whole ones of the screen. */
  function fit(): void {
    const r = canvas.getBoundingClientRect(), dots = window.devicePixelRatio || 1, times = Math.max(1, Math.floor(Math.min((r.height * dots) / 170, (r.width * dots) / 260))), w = Math.max(260, Math.round((r.width * dots) / times)), h = Math.max(130, Math.round((r.height * dots) / times));
    if (!r.width || !r.height || (w === canvas.width && h === canvas.height)) return;
    canvas.width = WIDE = W = w; canvas.height = DEEP = H = h; FLOOR = h - 66; FY = h - 24; FX = w - Math.min(150, Math.max(74, Math.round(w * 0.16)));
  }
  /** The ghosts page: one picture behind the menu, the bar and the panel. In a narrow window, where things stand under each other, only its own place. */
  const roomy = matchMedia('(min-width: 861px)');
  function spread(): void {
    const r = field.getBoundingClientRect(), k = Math.min(r.width / W, r.height / H); if (!k) return; const one = roomy.matches; document.body.classList.toggle('one-scene', one);
    const x = (r.left + (r.width - W * k) / 2) / k, y = (r.bottom - H * k) / k, ox = one ? Math.ceil(x) : 0, oy = one ? Math.ceil(y) : 0, w = one ? Math.ceil(innerWidth / k + ox - x) : W, h = one ? Math.ceil(innerHeight / k + oy - y) : H;
    OX = ox; OY = oy; if (w !== canvas.width || h !== canvas.height) { canvas.width = WIDE = w; canvas.height = DEEP = h; }
    Object.assign(canvas.style, one ? { left: `${(x - ox) * k}px`, top: `${(y - oy) * k}px`, width: `${w * k}px`, height: `${h * k}px` } : { left: '', top: '', width: '', height: '' });
  }
  /** The title bar of the window goes on with the sky. */
  const crown = (): void => { const m = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]'); if (m && document.body.classList.contains('one-scene')) m.content = places()[Math.floor(game.m / 6) % ZONES.length]![0]; };
  if (!small) window.addEventListener('doppel-theme', crown);
  if (small) { fit(); new ResizeObserver(fit).observe(canvas); } else { spread(); new ResizeObserver(() => { spread(); paint(); }).observe(field); window.addEventListener('resize', spread); }
  /** The session whose result waits: one that asks for a look, or else the last one. */
  const resultOf = (t: Tool): string | undefined => [...t.sessions].sort((a, b) => Number(b.state === 'needs') - Number(a.state === 'needs') || (b.last || b.since) - (a.last || a.since))[0]?.id;
  field.onclick = (e) => {
    if (log.contains(e.target as Node)) return; const r = field.getBoundingClientRect(), scale = Math.min(r.width / W, r.height / H), x = (e.clientX - r.left - (r.width - W * scale) / 2) / scale, y = (e.clientY - r.top - (r.height - H * scale)) / scale;
    if (!small) { const hit = [...spots].reverse().find((h) => x >= h.x0 && x <= h.x1 && y >= h.y0 && y <= h.y1); if (hit) { hit.run(); return; } if (hunting().length && !cornered()) return; }
    const t = onField().find((n) => { const [a, b] = spot(n.key), up = roleOf(n.key) === 'done'; return Math.abs(a - x) < (up ? 46 : 36) && y > b - (up ? (small ? 106 : 150) : 70) && y < b + 24; }); if (t) { o.pick(t.key, roleOf(t.key) === 'done' ? resultOf(t) : undefined); return; }
    const key = small ? questShown() : '', bx = BX(); if (key && (y < (small ? 24 : 40) || (Math.abs(x - bx) < 24 * bossSize() && y < FLOOR) || (quest(key)?.chest && Math.abs(x - CHEST()) < 40 && y > FLOOR))) o.quest(key);
  };
  document.addEventListener('visibilitychange', () => { if (document.hidden) { ears.stop(); hid = Date.now(); void persist(); } });
  // What still waits to strike counts when the page closes: it is not shown again
  window.addEventListener('pagehide', () => { for (const b of [...strikes.filter((s) => !s.done), ...waiting.splice(0)]) deal(b.key, b.ns, false); void persist(); });
  let last = performance.now(), drew = last, saved = 0, filled = 0;
  window.setInterval(() => {
    const now = performance.now(); let left = Math.min(30, (now - last) / 1000); last = now; // A window in the back is slowed: it catches up
    if (!loaded) { paint(); return; }
    saved += left; filled += left; prompt = left < 0.6;
    while (left > 0) { step(Math.min(0.25, left)); left -= 0.25; }
    if (saved > 5) { saved = 0; void persist(); }
    if (document.hidden) return;
    if (!small) beat();
    const gone = Math.min(0.1, (now - drew) / 1000); build(gone); if (now - drew > 1000) { stands.clear(); sizes.clear(); } /* Nobody looked: who went elsewhere is there already */ stroll(gone); drew = now; paint();
    const a = rate(); gold.textContent = `${fmt(game.money)} gold`; purse.textContent = `${wisdom()} Wisdom`;
    info.textContent = !cornered() && hunting().length ? `Hunting “${quest(hunting()[0]!)!.name}”` : trial !== null ? `Preview · monster ${trial + 1} of ${MONSTERS} · nothing counts` : a > 0 ? `Monster ${game.m + 1} · beaten in ${wait(game.hp / a)}${game.far ? ` · ${foeAt(game.far.m).name} waits` : ''}` : quiet() === 'holds' ? 'The fight holds until you answer' : quiet() === 'done' ? 'The fight holds until a session works' : quiet() === 'camps' ? 'Resting until a session works' : party().some((t) => down(t.key)) ? `Everybody is down · back in ${wait(Math.min(...party().filter((t) => down(t.key)).map((t) => until(t.key))))}` : '';
    canvas.setAttribute('aria-label', `${party().map((t) => `${t.name}, level ${level(t.key)}, ${down(t.key) ? 'down' : { works: 'working', waits: 'waiting for you', done: 'finished, its result waits for you', camps: 'resting', sleeps: 'asleep' }[mood(t.key)]}`).join('; ')} ${quiet() ? 'before' : 'fighting'} ${foeAt(game.m).name}`);
    if (!small) window.doppelTheme?.place(Math.floor(game.m / 6) % ZONES.length);
    if (filled > 1) { filled = 0; fillShelf(); if (!small) { placeLog(); welcome(); drawCamp(); for (const f of common) if (!shared.hidden) f(); } }
  }, BEAT);
  void poll();

  return {
    take(l: Tool[]): void {
      const old = new Map(tools.flatMap((t) => t.sessions.map((s) => [s.id, s]))), idle = new Set(tools.filter((t) => !working(t)).map((t) => t.key)), now = Date.now(); tools = l; moods = null;
      const back = loaded ? l.filter((t) => idle.has(t.key) && working(t)) : []; if (back.length) { game.fresh = { ...Object.fromEntries(Object.entries(game.fresh ?? {}).filter(([, until]) => until > now)), ...Object.fromEntries(back.map((t) => [t.key, now + FRESH])) }; dirty = true; for (const t of back) { const e = lookAt(t.key, 'enter'); if (e && !document.hidden) entered.set(t.key, { look: e, at: clock }); } }
      for (const t of l) if (loaded && t.sessions.some((s) => { const was = old.get(s.id); return was && quick(was, s, now); })) { game.rally = { ...Object.fromEntries(Object.entries(game.rally ?? {}).filter(([, until]) => until > now)), [t.key]: now + RALLY + helps(t.key, 'hourglass') * 60_000 }; dirty = true; void persist(); note(t.name, 'Rally: you answered quickly', `damage ${times(RALLY_GAIN)} for ${RALLY / 60_000 + helps(t.key, 'hourglass')} min`, 'crit', [`${t.name} rallies`, `damage ${times(RALLY_GAIN)}`]); if (!small) o.say(`${t.name} rallies! Double damage for ${RALLY / 60_000 + helps(t.key, 'hourglass')} minutes`); }
    },
    select(key: string): void { if (key !== selected) { seen = {}; looked = gazed = letting = ''; other = ''; page = 'now'; } selected = key; },
    /** Says when what `character` shows is out of date. */
    /** The XP that waits for a commit or a word that it works. */
    held: (key: string): number => later[key] ?? 0,
    stamp: (key: string): string => `${xp[key] ?? 0}${JSON.stringify([later[key], week[key], page, side, gazed, letting, other, buyable(key), game.gear[key], wise, game.spent, game.train, seen, looked, fighters().length, game.quests?.[key], game.charms, Object.values(game.gear).map((g) => g.charm), size, loot, planned?.filter((i) => i.key === key).map((i) => [i.id, i.title, i.lane])])}`,
    level,
    /** How many things a tool's ghost has waiting to be chosen: feats, and its class. */
    toPick: (key: string): number => picks(key) + (loaded && !cls(key) ? 1 : 0),
    /** The first session of a person: its village has burned. With a class its ghost gets that, and a first weapon as a gift. */
    begin(key: string, cls?: ClassKey): void { gift = { key, ...(cls ? { cls } : {}) }; give(); },
    character,
    quest: questOf,
    /** Whether a tool's quest waits for the person: worn down, or with a chest to open. */
    ripe: (key: string): boolean => { const q = quest(key); return !!q && (!!q.chest || weak(q)); },
  };
}
