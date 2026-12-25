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
import { ARM, tint } from './arms';
import { CRIT, CRITS, dusk, painOf } from './crit';
import { hero, type Face, type Worn } from './art';
import { ell, INKLINE } from './brush';
import { monster } from './foes';
import { allLearned, canTake, CLEAVE_GAIN, COLUMNS, EPIC_GAIN, epicTimes, feat, FEATS, featSlots, fighting as attacking, has, nextFeatLevel, SNEAK_DICE, stanceOf, toPick, TREASURE_GAIN, type FeatKey } from './feats';
import { card, face, fillHall } from './hall';
import { charmSign, chest } from './charms';
import { ARMS, armOf, CLASSES, classOf, namesOf, type ArmKey, type Class, type ClassKey } from './classes';
import { classHero, classPiece, FEET, MID } from './outfits';
import { adds, begin, belongs, carry, charm, CHARMS, daysOf, NAME_MOST, open as openChest, RANKS, SIZES, TROPHIES_MOST, weak, wear, WEAR as WORN_BY, type CharmKey, type Found, type Quest, type Trophy } from './quest';
import { sign, wiseSign } from './icons';
import { AIM, attack, canForge, chance, DICE, dice, FORGE_GAIN, foeAt, forgeCost, forgeMost, bounty, goldFor, HITS, into, LEVEL_GAIN, might, levelOf, MONSTERS, NEED, perAttack, moodsOf, QUICK, quick, RALLY, RALLY_GAIN, roundLength, SLOTS, strength, strikeDamage, TRAIN_MOST, trainCost, waitsSince, WEAR, WISE, type Foe, type Hit, type Mood, type Slot } from './rules';
import { DARK, dim, dimmed, drawStrike, GONE, jump, LAND, OVER, squash, type Look } from './strike';
import { HOMES, rebuilt, village } from './village';
import { drawWave, light, reaches, SLAM, slam, SLAMMED, stone, thrown } from './slam';
import { DANGERS, gloom, rear, SPENT, WIND, type Danger } from './danger';
import { armorClass, blow, blowOf, BLOW_EVERY, comesBack, dangerOdds, DOWN, healthAt, mend, REST, wound, type Blow, type Life } from './wounds';

type Gear = Worn & { own: Worn; f?: number; feats?: string[]; stance?: string; epic?: number; charm?: string; /** Its class, and the weapon of that class it chose. */ cls?: string; arm?: string };
/** `rally` says until when a ghost hits harder; `struck` is the last commit that was dealt with. */
type Game = { money: number; m: number; hp: number; train: number; dice: boolean; gear: Record<string, Gear>; rally?: Record<string, number>; struck?: number; quests?: Record<string, Quest>; charms?: Found; trophies?: Trophy[]; life?: Record<string, Life>; /** When this was kept, for the time no page was open. */ at?: number; /** Wisdom that was paid. What was earned is the server's to count. */ spent?: number; /** The village that burned before the first session: how many results had worked by then. */ village?: { from: number } };
type Event = { n: number; tool: string; title: string; text?: string; what: 'edit' | 'test' | 'commit' | 'works' | 'wise'; xp: number; way?: string; wise?: number };
type Wise = { all: number; today: number; most: number; last: { at: number; tool: string; way: string; text: string; wise: number }[] };
type Answer = { ok: boolean; lead?: boolean; led?: boolean; xp?: Record<string, number>; worked?: number; game?: Partial<Game>; events?: Event[]; wise?: Wise };
/** `small` is the strip in VS Code: the field alone, as wide and high as its place. */
type Options = { pick: (key: string) => void; dress: (key: string) => void; say: (text: string) => void; changed: () => void; /** Shows a tool's quest. */ quest: (key: string) => void; small?: boolean };
type Planned = { id: string; key: string; title: string; kind: string; lane: string; arch: boolean };

/** The size of the field and where things stand on it: the ground's edge, and the monster's feet. */
/** On the ghosts page the picture fills the whole window (WIDE × DEEP), and the fight stands in it at OX, OY. */
let OX = 0, OY = 0, WIDE = 640, DEEP = 360;
let W = 640, H = 360, FLOOR = 232, FX = 490, FY = 298;
const ROLLING = 1.2;
/** Up to this many commits strike one by one when the page comes back; older ones strike together. */
const REPLAY = 3, SHOWN = 'doppelgeist.hunt.shown', STAND = 'doppelgeist.hunt.houses';
const PLACES: [number, number][] = [[70, 268], [185, 258], [300, 268], [128, 334], [250, 334]];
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
const times = (n: number): string => `×${n < 10 ? Math.round(n * 100) / 100 : fmt(n)}`;
const wait = (s: number): string => (s < 90 ? `${Math.ceil(s)}s` : s < 5400 ? `${Math.round(s / 60)} min` : s < 172800 ? `${Math.round(s / 360) / 10} h` : 'days');
const signed = (n: number): string => (n < 0 ? `− ${-n}` : `+ ${n}`);
/** What gives Wisdom, as the person reads it (dev/wisdom.mjs gives it). */
const WAYS: [string, string, number][] = [['proven', 'A requirement you agreed to passes all its checks', 2], ['approve', 'Approve a changed design, once a week in a project', 2], ['confirm', 'Look at a design again: still right, once a week', 1], ['fixed', 'Say what is wrong with a result, until it works, once a day in a project', 2], ['works', 'Try a result and say that it works, once a day in a project', 1], ['rule', 'Keep what you said as a rule, once a day in a project', 1], ['agree', 'Decide about requirements, once a day in a project', 1]];
const DID: Record<string, string> = { agree: 'you agreed to', decide: 'you decided about', confirm: 'still right:', proven: 'now proven:', approve: 'you approved', review: 'you reviewed', fixed: 'works now, thanks to you:', works: 'you tried', rule: 'a rule from' };
const WORK = { edit: 'changed files', test: 'passed a check', commit: 'made a commit', works: 'works, you tried it' };

export function createHunt(stage: HTMLElement, o: Options) {
  const canvas = el('canvas') as HTMLCanvasElement, g = canvas.getContext('2d')!; canvas.width = W; canvas.height = H; canvas.setAttribute('role', 'img');
  const gold = el('b', 'gold'), purse = el('b', 'wise'), info = el('span', 'info'), show = el('input') as HTMLInputElement; show.type = 'checkbox';
  const demo = el('input') as HTMLInputElement, demoLabel = el('label', '', demo, 'Preview special attacks'); demo.type = 'checkbox'; demoLabel.title = 'Every attack is a critical, and each monster in turn shows its special attack. Nothing counts meanwhile.';
  /** The last two lines of the fight, in a corner of the sky. A click shows the ones before them, and the rolls. */
  const list = el('ol'), latest = button('', () => { list.hidden = !list.hidden; log.classList.toggle('open', !list.hidden); drawLog(); placeLog(); list.scrollTop = list.scrollHeight; }, 'latest'), log = el('div', 'log', list, latest); list.hidden = true; list.tabIndex = 0;
  log.onkeydown = (e) => { if (e.key === 'Escape' && !list.hidden) { latest.click(); latest.focus(); } };
  const open = button('Gear', () => { const key = tools.some((t) => t.key === selected) ? selected : party()[0]?.key; if (key) o.dress(key); else o.say('There is no ghost to dress yet.'); }), hall = button('Trophies', () => showHall()), bar = el('div', 'bar', gold, purse, info, demoLabel, el('label', '', show, 'Show dice'), themeButton(), hall, open);
  const small = !!o.small, calm = matchMedia('(prefers-reduced-motion: reduce)').matches; const field = el('div', 'field', canvas, ...(small ? [] : [log])); stage.append(field, ...(small ? [] : [bar]));

  const fresh = (): Game => ({ money: 0, m: 0, hp: foeAt(0).hp, train: 0, dice: true, gear: {} });
  let game = fresh(), xp: Record<string, number> = {}, tools: Tool[] = [], selected = '', loaded = false, dirty = false, clock = 0, order = 0;
  /** The attack in the air. A stance with several strikes makes one of these for each, `k` of `of`. */
  let turn: (Hit & { key: string; t: number; done: boolean; ac: number; effort: number; power: number; rolling: number; k: number; of: number; stance: string; cleaving: boolean; /** The monster a critical fell on, and whether that was the end of it. */ foe?: Foe; beaten?: boolean; /** Its health before that. */ had?: number }) | null = null;
  /** Whose attack hit last, for a sneak attack to follow. */
  let struck = '';
  let floats: { text: string; x: number; y: number; c: string; t: number ; s?: number }[] = [];
  let lines: { who: string; sum: string; result: string; tone: string; /** The same in a few words, for the shut log. */ brief: [string, string] }[] = [];
  /** This page, whether it leads, and the last thing that happened which it has shown. */
  const me = Math.random().toString(36).slice(2, 12); let leads = false, shown = Number(localStorage.getItem(SHOWN)) || 0, touched = 0;
  /** What the person did here and is not in the file yet: until it is, no saved game takes the place of this one. */
  let asks = 0, unsaved = false;
  /** Commits on their way to the monster, the first one in the air. `ns` are their numbers in the log. */
  type Strike = { key: string; text: string; ns: number[]; t: number; done: boolean; damage: number; foe: ReturnType<typeof foeAt>; beaten: boolean; /** It goes for the tool's quest, and the monster in front is only hit along with it. */ boss: boolean };
  let strikes: Strike[] = [];
  /** The results that worked so far, how far each house of the village stands, and how many the person has seen stand. */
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
    if (homes[i] === 1) { localStorage.setItem(STAND, String(i + 1)); o.say(i + 1 < HOMES.length ? `It works, so a house stands again: ${i + 1} of ${HOMES.length}` : 'It works, and the whole village stands again'); }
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
  const most = (key: string): number => Math.round(healthAt(level(key)) * (cls(key)?.health ?? 1)), guard = (key: string, armor = worn(key).a): number => armorClass(armor) + (cls(key)?.ac ?? 0);
  const level = (key: string): number => levelOf(xp[key] ?? 0).level;
  /** Kept until the sessions are read again: it is asked for many times a frame. */
  let moods: Map<string, Mood> | null = null;
  const working = (t: Tool): number => t.sessions.filter((s) => s.live && runs(s.state)).length;
  const mood = (key: string): Mood => (moods ??= moodsOf(tools.filter((t) => !t.hidden).map((t) => ({ key: t.key, working: working(t), waiting: t.needs, open: t.sessions.filter((s) => s.live).length, last: Math.max(0, ...t.sessions.map((s) => s.last || s.since)) })))).get(key) ?? 'sleeps';
  const effort = (t: Tool): number => strength(mood(t.key), working(t)) * (mood(t.key) !== 'works' && has(worn(t.key), 'watch') ? 2 : 1) * (rallied(t.key) ? RALLY_GAIN : 1) * (mood(t.key) !== 'works' ? 1 + helps(t.key, 'lantern') / 100 : 1);
  /** What the charm a ghost carries adds. */
  const helps = (key: string, what: CharmKey): number => adds(game.gear[key]?.charm, game.charms, what);
  const rallied = (key: string): boolean => (game.rally?.[key] ?? 0) > Date.now();
  const power = (key: string): number => might(level(key), worn(key)) * (cls(key)?.damage ?? 1) * epicTimes(worn(key)) * (foeAt(game.m).boss ? 1 + helps(key, 'tooth') / 100 : 1);
  const inspired = (key: string): boolean => fighters().some((t) => t.key !== key && has(worn(t.key), 'inspire'));
  /** How a ghost attacks: its stance and feats, and the sure hand of its class. */
  const style = (key: string, build: Gear = worn(key)): ReturnType<typeof attacking> => { const f = attacking(build, inspired(key)); return { ...f, mods: { ...f.mods, aim: (f.mods.aim ?? 0) + (cls(key)?.aim ?? 0) } }; };
  /** Average damage of one turn against the monster now, for a ghost with what it has learned or would learn. */
  const perTurn = (t: Tool, build: Gear = worn(t.key), hard = effort(t)): number => { const f = style(t.key, build); return f.strikes * perAttack(build, game.train, foeAt(game.m).ac, hard * power(t.key) * f.part, f.mods) * (has(build, 'cleave') ? 1 + CLEAVE_GAIN / 2 : 1); };
  /** Who is on the field: up to five ghosts that are not asleep or have an open session, the strongest first. */
  function party(): Tool[] {
    return tools.filter((t) => !t.hidden && (mood(t.key) !== 'sleeps' || t.sessions.some((s) => s.live))).sort((a, b) => effort(b) - effort(a) || a.name.localeCompare(b.name)).slice(0, PLACES.length).sort((a, b) => a.name.localeCompare(b.name));
  }
  /** Who takes turns: all of them but the sleeping and those who are down. */
  const fighters = (): Tool[] => party().filter((t) => mood(t.key) !== 'sleeps' && !down(t.key));
  /** Who is drawn: all of them, or in the strip as many as fit, this window's own first. */
  const onField = (): Tool[] => { const p = party(); if (!small) return p; const n = Math.max(1, Math.floor((FX - 80) / 92)); return p.length <= n ? p : [...p].sort((a, b) => Number(b.here) - Number(a.here)).slice(0, n); };
  /** Where a ghost stands. One that is not on the field comes in from the side, for its strike. */
  const spot = (key: string): [number, number] => { const p = onField(), i = p.findIndex((t) => t.key === key); if (small) return i < 0 ? [FX - 150, FY] : [FX - 150 - (p.length - 1 - i) * Math.min(120, (FX - 200) / Math.max(1, p.length - 1)), FY - 2 - (i % 2) * 4]; return i < 0 ? [350, 334] : PLACES[i]!; };
  const name = (key: string): string => tools.find((t) => t.key === key)?.name ?? '';
  const float = (text: string, x: number, y: number, c = '#ffd36b', late = 0, s = 11): void => { if (floats.length < 30) floats.push({ text, x, y, c, t: 1.4 + late, s }); };
  /** Average damage a second against the monster now. */
  const rate = (): number => { const p = fighters(); return !p.length ? 0 : p.reduce((n, t) => n + perTurn(t), 0) / roundLength(p.length); };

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
    const w = field.clientWidth, h = field.clientHeight, scale = Math.min(w / W, h / H), top = h - H * scale, left = (w - W * scale) / 2 + 125 * scale, meets = !!questShown() && !quest(questShown())?.chest && left < 14 + log.offsetWidth && top + 4 * scale < 14 + log.offsetHeight;
    log.style.top = `${meets ? Math.round(top + 40 * scale) : 14}px`;
  }
  if (!small) drawLog();

  // ---- the preview: criticals and special attacks one after the other, and nothing counts ----
  /** The monster that shows its attack, while the preview is on. */
  let trial: number | null = null, paused = 0;
  const front = (): Foe => foeAt(trial ?? game.m);
  demo.onchange = () => {
    turn = slammed = null; floats = []; if (demo.checked) { paused = since; since = 0; trial = game.m % DANGERS.length; } else { since = paused; trial = null; }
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
  /** During a Commit Strike the weapon is held high, then down. */
  const held = (key: string, t: number): number => { const h = swing(key).hits[0]!; return t < LAND ? (t < 0.7 ? h * 0.6 : -1) : t < LAND + 0.5 ? h + 0.04 : -1; };

  /** The finishing move of a turn that rolled a critical, when a weapon and a class are there to make it. */
  const moveOf = (t: NonNullable<typeof turn>): (typeof CRITS)[ArmKey] | null => (t.crit && worn(t.key).w && cls(t.key) ? CRITS[armIn(t.key)] : null);
  /** The move that is on now, and how far. */
  const finishing = (): { t: NonNullable<typeof turn>; move: (typeof CRITS)[ArmKey]; k: number } | null => { const t = turn, move = t?.done && !strikes[0] && !slammed ? moveOf(t) : null, k = t ? t.t - t.rolling : 0; return t && move && k < CRIT ? { t, move, k } : null; };
  function land(): void {
    const t = turn!, w = worn(t.key); t.done = true; dirty = true; struck = t.ok ? t.key : '';
    // A weapon that strikes several times shows a part of the damage for each; it is one roll all the same
    const a = swing(t.key), move = moveOf(t), hits = t.ok && w.w && cls(t.key) && !move ? a.hits : [0], part = (i: number): number => Math.round((t.damage * i) / hits.length);
    hits.forEach((h, i) => { const d = part(i + 1) - part(i); if (!t.ok || d) float(t.ok ? `-${fmt(d)}` : 'MISS', move && !small ? FX + (front().boss ? 116 : 96) : FX + t.k * 26 + i * 16, move && !small ? 226 : (small ? FY - 48 : 196) - t.k * 12 - i * 6, t.crit ? '#ffd36b' : t.ok ? '#fff' : '#b7b0d0', move ? move.hit : (h - hits[0]!) / speed(t), t.crit && !small ? 24 : t.crit ? 15 : 11); });
    if (trial !== null) { t.foe = front(); t.had = t.foe.hp; t.beaten = false; return; }
    note(`${name(t.key)} → ${foeAt(game.m).name}`, `${t.stance ? `${t.stance}${t.of > 1 ? ` ${t.k + 1}/${t.of}` : ''}: ` : ''}${t.again ? 'low roll, rolled again: ' : ''}d20 ${t.roll} ${signed(t.aim)} = ${t.roll + t.aim} vs AC ${t.ac}`, !t.ok ? (t.roll === 1 ? 'natural 1, miss' : 'miss') : `${t.crit ? `NATURAL ${t.roll}` : 'hit'}: ${t.dice}${t.power === 1 ? '' : ` ${times(t.power)}`}${t.cleaving ? ` ${times(1 + CLEAVE_GAIN)} cleave` : ''}${t.effort === 1 ? '' : ` at ${Math.round(t.effort * 100)}%`} = ${fmt(t.damage)} damage`, !t.ok ? 'miss' : t.crit ? 'crit' : 'hit', [`${name(t.key)} ${t.crit ? 'hits critically' : t.ok ? 'hits' : 'attacks'}`, t.ok ? `${fmt(t.damage)} damage` : 'miss']);
    const at = game.m; t.foe = foeAt(at); t.had = game.hp; hurt(t.key, t.damage, has(w, 'cleave'), move?.hit); t.beaten = game.m > at;
  }
  /** Damage past the last of a monster's health earns nothing and is lost, unless it goes on to the next. */
  function hurt(key: string, damage: number, on: boolean, late = 0): void {
    const w = worn(key); dirty = true;
    for (let left = damage, n = 0; left > 0 && n < 50; n++) {
      const foe = foeAt(game.m), dealt = Math.min(left, game.hp);
      game.money += goldFor(dealt, foe.hp) * (has(w, 'treasure') ? 1 + TREASURE_GAIN : 1) * (1 + helps(key, 'coin') / 100); game.hp -= dealt; left -= dealt;
      if (game.hp <= 0) {
        game.money += bounty(foe.hp); game.m++; game.hp = foeAt(game.m).hp; for (const l of Object.values(game.life ?? {})) if (!l.down) l.h = Math.min(1, l.h + REST); float(`+${fmt(bounty(foe.hp))} gold`, FX - 20, small ? FY - 80 : 140, '#ffd36b', late);
        note('Party', `${foe.name} is beaten`, `bounty ${fmt(bounty(foe.hp))} gold`, 'crit', [`${foe.name} is beaten`, `+${fmt(bounty(foe.hp))} gold`]); o.say(`${foe.name} is beaten! Next: ${foeAt(game.m).name}`);
      }
      if (!on) break;
    }
  }

  /** What a commit does to the monster now. Several at once do that much more, and what is left goes to the next. */
  function strikeNow(key: string, n: number): number { return strikeDamage(worn(key), game.train, power(key) * (rallied(key) ? RALLY_GAIN : 1), foeAt(game.m).hp) * n * (1 + helps(key, 'quill') / 100); }
  /** Deals the strikes among `ns` that no page has dealt yet. Only the page that leads does. */
  function deal(key: string, ns: number[]): number { const open = ns.filter((n) => n > (game.struck ?? 0)); if (!leads || !open.length) return 0; const d = strikeNow(key, open.length), q = quest(key), ours = q ? open.filter((n) => belongs(q, n)).length : 0; if (q && ours) wear(q, 'commit', ours); hurt(key, d, open.length > 1); game.struck = Math.max(...open); dirty = true; void persist(); return d; }
  let landed: { n: number; tool: string }[] = [];
  function strikeStep(dt: number): boolean {
    const s = strikes[0]; if (!s) return false; if (!s.t) { back(s.key, 'its commit brought it back'); s.foe = foeAt(game.m); const q = quest(s.key); s.boss = !!q && !q.chest && s.ns.at(-1)! > q.since; } s.t += dt;
    if (!s.done && s.t >= LAND) { s.done = true; const at = game.m, would = strikeNow(s.key, s.ns.length); s.damage = deal(s.key, s.ns); if (!s.damage) { s.damage = would; landed.push(...s.ns.map((n) => ({ n, tool: s.key }))); } s.beaten = game.m > at; if (s.boss) { float(`-${fmt(s.damage)}`, FX, small ? FY - 48 : 196, '#d5fff6'); o.changed(); } note(`${name(s.key)} → ${s.foe.name}`, `Commit Strike${s.text ? `: “${s.text}”` : ''}`, `${fmt(s.damage)} damage`, 'crit', [`${name(s.key)}: Commit Strike`, `${fmt(s.damage)} damage`]); }
    if (s.t >= OVER) strikes.shift(); return true;
  }
  /** New commits: the last few strike one by one, those before them together. */
  function strike(l: Event[]): void {
    const fresh = (e: Event[], text: string): Strike => ({ key: e.at(-1)!.tool, text, ns: e.map((x) => x.n), t: 0, done: false, damage: 0, foe: foeAt(game.m), beaten: false, boss: false });
    const early = l.slice(0, Math.max(0, l.length - REPLAY)), by = new Map<string, Event[]>(); for (const e of early) by.set(e.tool, [...(by.get(e.tool) ?? []), e]);
    strikes.push(...[...by.values()].sort((a, b) => a.at(-1)!.n - b.at(-1)!.n).map((e) => fresh(e, e.length > 1 ? `${e.length} commits` : e[0]!.text ?? '')), ...l.slice(early.length).map((e) => fresh([e], e.text ?? '')));
  }
  // ---- the monster strikes back ----
  /** The blow in the air: one roll for each ghost, dealt when the wave reaches it. */
  let slammed: { t: number; foe: string; /** Its dangerous attack, when it is that. */ danger?: Danger; hits: (Blow & { key: string; at: number; done: boolean })[] } | null = null, since = 0;
  /** When a ghost was thrown, went down or came back, on this page's clock. */
  const threw = new Map<string, number>(), fell = new Map<string, number>(), rose = new Map<string, number>();
  function back(key: string, why: string): void { if (!down(key)) return; game.life![key] = { h: 1 }; rose.set(key, clock); fell.delete(key); dirty = true; note(name(key), why, 'back in the fight', 'xp'); }
  function startSlam(): void {
    since = 0; turn = null; const foe = front(), danger = trial !== null || Math.random() < dangerOdds(game.m, foe.boss) ? DANGERS[foe.art] : undefined, when = (x: number): number => (danger ? danger.at(Math.max(0, Math.min(1, (FX - x) / FX))) : reaches(x, FX));
    slammed = { t: 0, foe: foe.name, ...(danger ? { danger } : {}), hits: party().filter((t) => !down(t.key)).map((t) => ({ ...blow(trial ?? game.m, foe.boss, guard(t.key), most(t.key), Math.random, !!danger), key: t.key, at: when(spot(t.key)[0]), done: false })) };
  }
  function slamStep(dt: number): boolean {
    const s = slammed; if (!s) return false; s.t += dt;
    for (const h of s.hits) if (!h.done && s.t >= h.at) {
      h.done = true; const asleep = mood(h.key) === 'sleeps', [x, y] = spot(h.key), seen = onField().some((t) => t.key === h.key); if (down(h.key)) continue; dirty = true;
      const dead = trial === null && h.ok && wound(life(h.key), h.damage / most(h.key), asleep); if (h.ok) threw.set(h.key, clock); if (dead) { fell.set(h.key, clock); rose.delete(h.key); }
      if (seen) float(h.ok ? `-${asleep ? Math.ceil(h.damage / 2) : h.damage}` : 'BLOCKED', x, y - (small ? 60 : 102), h.ok ? '#ff8a7a' : '#d5dcff');
      if (trial === null) note(`${s.foe}${s.danger ? `, ${s.danger.name}` : ''} → ${name(h.key)}`, `d20 ${h.roll} ${signed(h.aim)} = ${h.roll + h.aim} vs AC ${h.ac}`, h.ok ? `${h.crit ? 'NATURAL 20' : 'hit'}: ${asleep ? `${Math.ceil(h.damage / 2)} damage, it sleeps` : `${h.damage} damage`}${dead ? ', and it is down' : ''}` : 'blocked', h.ok ? 'hurt' : 'miss', [`${s.danger?.name ?? s.foe} ${dead ? 'beats' : h.ok ? 'hits' : 'misses'} ${name(h.key)}`, h.ok ? `−${asleep ? Math.ceil(h.damage / 2) : h.damage}` : 'blocked']);
      if (dead && !small) o.say(`${name(h.key)} is down. ${mood(h.key) === 'works' ? 'Its working session brings it back soon' : 'A working session brings it back faster'}`);
    }
    if (s.t >= (s.danger ? SPENT : SLAMMED)) { slammed = null; if (trial !== null) trial = (trial + 1) % DANGERS.length; } return true;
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
    const p = fighters(); if (!p.length) { turn = null; return; }
    const again = turn && turn.k + 1 < turn.of ? p.find((x) => x.key === turn!.key) : undefined, k = again ? turn!.k + 1 : 0;
    const t = again ?? p[order++ % p.length]!, foe = front(), first = trial === null ? Math.random : ((n) => () => (n++ ? Math.random() : 0.999))(0), w = worn(t.key), f = style(t.key);
    const sneaks = !k && has(w, 'sneak') && !!struck && struck !== t.key, slot = roundLength(p.length) / p.length / f.strikes;
    const cleaving = has(w, 'cleave') && game.hp < foe.hp / 2;
    turn = { ...attack(w, game.train, foe.ac, effort(t) * power(t.key) * f.part * (cleaving ? 1 + CLEAVE_GAIN : 1), first, { ...f.mods, extra: sneaks ? SNEAK_DICE : 0 }), key: t.key, t: late, done: false, ac: foe.ac, effort: effort(t), power: power(t.key), rolling: Math.min(ROLLING, slot * 0.6), k, of: f.strikes, stance: stanceOf(w)?.name ?? '', cleaving };
  }
  function step(dt: number): void {
    clock += dt; if (sinking && (sinking.t += dt) > 1.4) sinking = null; for (const f of floats) f.t -= dt; floats = floats.filter((f) => f.t > 0);
    rest(dt); if (strikeStep(dt) || slamStep(dt)) return; // Everybody stops to look
    if (fighters().length || trial !== null) since += dt; if (trial !== null && !fighters().length && since > 1) { startSlam(); return; }
    if (turn && !fighters().some((t) => t.key === turn!.key)) turn = null;
    if (!turn) next(0); if (!turn) return;
    turn.t += dt;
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
  /** The quest's name and health along the top. The strip leaves the name out while a commit is written there. */
  function questBar(key: string, quiet: boolean): void {
    const q = quest(key); if (!q || q.chest) return; const wide = Math.min(small ? W - 190 : 380, W - 40), x = small ? W / 2 - 14 : W / 2, y = small ? 4 : 24, done = weak(q), end = done && !small ? ' · yours to finish' : '', most = Math.floor(wide / (small ? 6 : 7.4)) - end.length, text = `QUEST · ${q.name}`;
    rect(x - wide / 2, y, wide, small ? 6 : 12, INKLINE); rect(x - wide / 2 + 2, y + 2, (wide - 4) * (q.hp / q.max), small ? 2 : 8, done ? '#ffb02e' : '#e0563f');
    if (!quiet) { write((text.length > most ? `${text.slice(0, most - 1).trimEnd()}…` : text) + end, x, small ? 20 : 18, done ? '#ffd36b' : '#ffe9b8', small ? 10 : 13); }
  }
  function paint(): void {
    g.setTransform(1, 0, 0, 1, OX, OY);
    const s = strikes[0], quested = questShown(), flat = s && !s.boss ? s : undefined, fin = finishing(), ends = fin?.t.beaten ? fin.t.foe : undefined, foe = flat && flat.t < GONE ? flat.foe : ends ?? front(), sizeOf = (boss: boolean): number => (boss ? 4 : 3) - (small ? (H < 200 && boss ? 2 : 1) : 0), size = sizeOf(foe.boss), frame = Math.floor(clock * 2.5) % 2, fighting = onField(), zone = Math.floor(((flat && flat.t < GONE && flat.beaten) || ends ? game.m - 1 : s ? game.m : trial ?? game.m) / 6) % ZONES.length;
    const striker = s && tools.find((t) => t.key === s.key), at = s ? spot(s.key) : null;
    const look: Look | null = s && at ? { t: s.t, from: [at[0], at[1] - 62], w: W, h: H, small, calm, text: s.text, ...(s.boss ? { to: [BX(), FLOOR] as [number, number], tall: 43 * bossSize() - SINK * (small ? 0.5 : 1), damage: `-${WORN_BY.commit * s.ns.length}`, mark: (small ? [BX(), 58] : [BX() - 104, 140]) as [number, number] } : { to: [FX, FY - 6] as [number, number], tall: 43 * sizeOf(s.foe.boss), damage: `-${fmt(s.damage)}` }) } : null;
    scene(zone, () => { if (quested && !s?.boss) boss(quested, undefined); }); if (game.village && !small && (zone === 0 || homes.some((h) => h < 1))) village(g, FLOOR, homes, clock); if (look) dim(g, look); if (slammed?.danger && !s) { g.globalAlpha = gloom(slammed.t); whole(DARK); g.globalAlpha = 1; } const veil = !s && slammed?.danger?.veil?.(slammed.t); if (fin) { g.globalAlpha = dusk(fin.k); whole(DARK); g.globalAlpha = 1; } const dark = look ? dimmed(look.t) : fin ? dusk(fin.k) : slammed?.danger && !s ? gloom(slammed.t) : 0; const shaded = (c: string): string => { const d = dark ? `color-mix(in srgb, ${DARK} ${Math.round(100 * dark)}%, ${c})` : c; return veil ? `color-mix(in srgb, ${veil[0]} ${(100 * veil[1]).toFixed(1)}%, ${d})` : d; }, flash = fin ? (fin.k > fin.move.hit && fin.k < fin.move.hit + 0.09 && !calm ? 'rgb(255,244,210) 18%' : '') : !s && !slammed && turn?.done && turn.crit && turn.t < turn.rolling + 0.15 ? 'rgb(255,230,140) 35%' : '', above = shaded(places()[zone]![0]); if (!small) document.body.classList.toggle('dusk', byDay() && dark > 0.25); stage.style.background = flash ? `color-mix(in srgb, ${flash}, ${above})` : above;
    g.save(); if (s && s.t > LAND && s.t < LAND + 0.4 && !calm) g.translate(Math.round(Math.sin(clock * 95) * 14 * (LAND + 0.4 - s.t)), Math.round(Math.cos(clock * 80) * 10 * (LAND + 0.4 - s.t)));
    if (slammed?.danger && !s && slammed.t > WIND && slammed.t < WIND + 0.9 && !calm) g.translate(Math.round(Math.sin(clock * 95) * 6 * (WIND + 0.9 - slammed.t)), Math.round(Math.cos(clock * 80) * 7 * (WIND + 0.9 - slammed.t)));
    if (slammed && !slammed.danger && !s && slammed.t > SLAM && slammed.t < SLAM + 0.3 && !calm) g.translate(0, Math.round(Math.sin(clock * 90) * 12 * (SLAM + 0.3 - slammed.t)));
    if (fin && fin.k > fin.move.hit && fin.k < fin.move.hit + 0.3 && !calm) { const much = fin.move.shake * (small ? 0.5 : 1) * (1 - (fin.k - fin.move.hit) / 0.3); g.translate(Math.round(Math.sin(clock * 95) * much), Math.round(Math.cos(clock * 80) * much * 0.7)); }
    if (s?.boss) boss(quested, s); // In front of the trees for once
    // Some monsters float
    const pain = fin ? painOf(armIn(fin.t.key), fin.k, calm) : null, part = size / 3, hits = s ? null : slammed, img = monster(foe.art, frame, size), [wide, tall, leap] = flat?.done && flat.t < GONE ? [...squash(flat.t, flat.beaten), 0]  : hits ? (hits.danger ? rear : slam)(hits.t, img.height) : pain ? [pain.wide, pain.tall, Math.round(pain.dy * part)] : [1, 1, 0], push = pain ? Math.round(pain.dx * part) : 0, lift = [1, 7, 12].includes(foe.art) && (tall === 1 || hits || pain) ? Math.round((small ? -12 : -26) + Math.sin(clock * 3) * (small ? 4 : 8)) : 0;
    ell(g, FX, FY - 6, 20 * size, 4 * size, 'rgba(0,0,0,.3)'); if (flat?.beaten && flat.t < GONE) g.globalAlpha = Math.min(1, (GONE - flat.t) * 4); if (ends) g.globalAlpha = Math.min(1, Math.max(0, (CRIT - 0.1 - fin!.k) * 4)); if (foe.hue || pain?.lit) g.filter = `${foe.hue ? `hue-rotate(${foe.hue}deg)` : ''}${pain?.lit ? ' brightness(2.6) saturate(.4)' : ''}`;
    if (pain?.split) for (const side of [0, 1]) { const half = img.width / 2, gap = Math.round((side ? 1 : -1) * pain.split * part); g.drawImage(img, half * side, 0, half, img.height, Math.round(FX - half + half * side + gap), FY + lift - img.height, half, img.height); }
    else g.drawImage(img, Math.round(FX + push - (img.width * wide) / 2), Math.round(FY + lift + leap - img.height * tall), Math.round(img.width * wide), Math.round(img.height * tall)); g.filter = 'none'; g.globalAlpha = 1;
    const top = small ? Math.max(18, FY - 43 * size - 12) : foe.boss ? 102 : 108, long = small ? 116 : 200, waits = fin && fin.k < fin.move.hit, hp = waits ? fin.t.had! : ends ? 0 : trial !== null && !s ? foe.hp : Math.max(0, game.hp), health = flat?.beaten && flat.t < GONE ? 0 : Math.min(1, hp / foe.hp); // It falls when the blow lands
    if (quest(quested)?.chest && !sinking) { chest(g, CHEST(), small ? FY + 2 : 348, clock); if (!small) write('Open it!', CHEST(), 298, '#ffe9b8'); }
    if (!flat || flat.t > OVER - 0.1) { rect(FX - long / 2, top, long, small ? 7 : 10, INKLINE); rect(FX - long / 2 + 2, top + 2, (long - 4) * Math.max(0, health), small ? 3 : 6, foe.boss ? '#ff5a4a' : '#4fd79a'); const said = small ? `${foe.name} ${Math.ceil(health * 100)}%` : `${foe.name}  ${fmt(hp)} HP · AC ${foe.ac}`; if (byDay()) { g.font = 'bold 11px Consolas, monospace'; const wide = g.measureText(said).width + 10; plate(FX - wide / 2, top - 16, wide, 15); } write(said, FX, top - 5, '#fff'); }
    else if (flat.done) { rect(FX - long / 2, FY + 6, long, 7, INKLINE); rect(FX - long / 2 + 2, FY + 8, (long - 4) * Math.max(0, health), 3, foe.boss ? '#ff5a4a' : '#4fd79a'); }
    if (s && at && striker && !fighting.includes(striker)) { ell(g, at[0], at[1], 20, 5, 'rgba(0,0,0,.3)'); g.globalAlpha = Math.min(1, s.t * 4, (OVER - s.t) * 3); figure(striker, 'plain', s.t < 0.7, at[0], Math.round(at[1] - 2 - jump(s.t)), held(s.key, s.t)); write(striker.name.slice(0, 14), at[0], at[1] + 15, '#fff', 10); g.globalAlpha = 1; }
    if (hits && !hits.danger) drawWave(g, hits.t, FX, FY, small ? FY - 14 : 262, small ? FY : 334, (byDay() ? DAY_CLODS : CLODS)[zone]!, small);
    for (const t of [...fighting].sort((a, b) => spot(a.key)[1] - spot(b.key)[1])) {
      const [x, y] = spot(t.key), its = s?.key === t.key ? s : undefined, mine = !s && turn?.key === t.key, swung = its ? its.t < 0.7 || (its.t > LAND && its.t < LAND + 0.5) : !!mine && turn!.done && turn!.t < turn!.rolling + 0.45, weapon = worn(t.key).w, kind = cls(t.key), ta = kind ? (its ? held(t.key, its.t) : mine ? swinging() : -1) : -1, pose = kind && !its && ta >= 0 ? swing(t.key).pose(ta) : null, lunge = pose ? pose.far * Math.max(0, FX - 20 * size - 32 - x) : !kind && swung && !its && weapon !== 4 && weapon !== 6 ? 34 : 0, is = mood(t.key), asleep = is === 'sleeps', gone = down(t.key) && !its, dying = gone ? Math.min(1, (clock - (fell.get(t.key) ?? -9)) / 0.8) : 0, up = clock - (rose.get(t.key) ?? -9);
      ell(g, x, y, 20, 5, 'rgba(0,0,0,.3)'); if (t.key === selected) ell(g, x, y + 1, 26, 7, 'rgba(255,211,107,.55)');
      const hot = rallied(t.key); if (hot) for (let k = 0; k < 14; k++) { const h = (clock * 60 + k * 17) % 58; rect(x - 28 + k * 4.2, y - h, 4, 6, h < 22 ? '#ffd36b' : h < 42 ? '#ff9a3c' : '#e0563f'); }
      if (gone) { stone(g, x, y, colourOf(t.look).a, clock, 1 - (life(t.key).down ?? 0) / DOWN); write(`back in ${wait(until(t.key))}`, x, y - (small ? 61 : 74), '#d5dcff', small ? 9 : 11); }
      if (up < 1) light(g, x, y, up); g.globalAlpha = gone ? 1 - dying : up < 0.5 ? up * 2 : 1;
      if (!gone || dying < 1) figure(t, its ? 'plain' : t.needs ? 'needs' : is === 'works' ? 'plain' : asleep ? 'rest' : 'tired', swung, x + lunge, Math.round((pose ? pose.far * (FY + 2 - y) - pose.up : 0) + (asleep ? y + 2 + Math.sin(clock + x) : y - 2 + Math.sin(clock * (is === 'hangs' ? 1.5 : 3) + x) * 3 - (its ? jump(its.t) : 0)) - Math.round(thrown(clock - (threw.get(t.key) ?? -9)) + dying * 40)), ta); g.globalAlpha = 1;
      if (hot) write('RALLY ×2', x, y - (small ? 78 : 98), '#ffb04a', small ? 11 : 13);
      if (asleep && !gone) for (let k = 0; k < 3; k++) { const a = (clock * 0.4 + k / 3 + x / 50) % 1; g.globalAlpha = 1 - a; write('z', x + 20 + a * 14 + Math.sin(a * 9) * 2, y - 62 - a * 30, '#d5dcff', 9 + Math.round(a * 5)); g.globalAlpha = 1; }
      if (mine && !small && !gone) { const yy = y - 92 + Math.sin(clock * 6) * 3; for (let j = 0; j < 8; j++) rect(x - 8 + j, yy + j, 17 - j * 2, 1, '#ffd36b'); }
      if (!kind && !gone) { rect(x - 38, y - (small ? 80 : 102), 14, 18, '#8ab4ff'); write('?', x - 31, y - (small ? 66 : 88), INKLINE, 14); }
      if (t.needs && !gone) { rect(x + 22, y - 82, 14, 18, '#ff9a4a'); write('!', x + 29, y - 68, '#fff', 14); }
      // its open sessions: green works, amber waits for you, grey rests
      if (!small) t.sessions.filter((s) => s.live).slice(0, 3).forEach((s, k) => {
        const c = runs(s.state) ? ['rgba(79,215,154,.35)', '#d5ffe9'] : s.state === 'needs' ? ['rgba(255,176,46,.35)', '#ffe0a8'] : ['rgba(160,168,200,.25)', '#9aa2c0'], wx = x - 34 + k * 34 * (k === 2 ? 0 : 2), wy = y - (k === 2 ? 92 : 66) + Math.sin(clock * 2 + k * 2 + x) * 4;
        ell(g, wx, wy, 7, 7, c[0]!); ell(g, wx, wy, 4, 4, c[1]!); rect(wx - 2, wy - 1, 1, 2, INKLINE); rect(wx + 1, wy - 1, 1, 2, INKLINE);
      });
      const { level: n, xp: have, next: need } = levelOf(xp[t.key] ?? 0), label = `${t.name.slice(0, 14)} Lv${n}${toPick(worn(t.key), n) ? ' ★' : ''}`;
      g.font = 'bold 10px Consolas, monospace'; const wide = g.measureText(label).width + 8; plate(x - wide / 2, y + 4, wide, 14); write(label, x, y + 15, '#fff', 10);
      const h = life(t.key).h; rect(x - 25, y + 18, 50, 6, INKLINE); if (h > 0) rect(x - 24, y + 19, Math.max(1, 48 * h), 4, h > 0.5 ? '#4fd79a' : h > 0.25 ? '#ffb02e' : '#ff5a4a');
      if (!small) { rect(x - 25, y + 24, 50, 3, INKLINE); rect(x - 24, y + 24, (48 * have) / need, 2, '#8ab4ff'); }
      // how long a rally lasts, or how long an answer still counts as a quick one
      const left = hot ? (game.rally![t.key]! - Date.now()) / RALLY : Math.max(0, ...t.sessions.filter((v) => v.live && v.state === 'needs').map((v) => 1 - (Date.now() - waitsSince(v)) / QUICK));
      if (left > 0) { rect(x - 25, y - (small ? 74 : 94), 50, 5, INKLINE); rect(x - 24, y - (small ? 73 : 93), 48 * Math.min(1, left), 3, hot ? '#ffb04a' : '#ff9a4a'); }
    }
    if (hits?.danger) {
      const k = hits.t, d = hits.danger; if (veil) { g.globalAlpha = veil[1]; whole(veil[0]); g.globalAlpha = 1; } d.draw(g, { k, x: FX, y: FY + lift, s: size, to: hits.hits.map((h) => spot(h.key)), w: W, h: H, small }); g.globalAlpha = Math.min(1, k * 5, Math.max(0, (SPENT - k) * 3)); write(d.name, FX, small ? Math.max(16, top - 18) : 78, '#ff8a4a', small ? 15 : 26); g.globalAlpha = 1;
    }
    // What flies from a weapon, over everybody
    const by = !s && !slammed && turn && worn(turn.key).w && cls(turn.key) ? turn : null, ta = by ? swinging() : -1;
    if (by && ta >= 0 && !fin && fighting.some((t) => t.key === by.key)) {
      const arm = armIn(by.key), near = arm === 'sword' || arm === 'axe' || arm === 'hammer', wide = !by.ok && !near, [x, y] = spot(by.key); // A shot that misses goes past
      swing(by.key).fx(g, ta, [x + 38, y - 22], [FX - 4 + (wide ? (arm === 'staff' ? 74 : 30) : 0), FY - (small ? 20 * size : 62) - (wide && arm !== 'staff' ? 76 : 0)], worn(by.key).w - 1, !by.ok, clock); g.globalAlpha = 1;
    }
    const up = fighting.filter((t) => mood(t.key) === 'hangs' && !down(t.key)).length; if (up && !small && !s) write(`Nobody is awake. ${up === 1 ? 'One ghost barely hangs' : 'Two ghosts barely hang'} on.`, 200, 150, '#fff', 13);
    if (!fighting.length && !s && small) write('No session is open', (FX - 60) / 2, FY - 30, '#fff', 11);
    if (fin) {
      const { k, move, t } = fin, [x, y] = spot(t.key), colours = tint(worn(t.key).w - 1); move.draw(g, { k, x: FX, y: FY - 6, tall: 43 * size, from: [x + 38, y - 22], w: W, h: H, tint: colours, small, calm }); g.globalAlpha = 1;
      if (k > move.hit && k < move.hit + 0.09 && !calm) whole('rgba(255,244,210,.18)');
      if (k > move.hit) { const pop = Math.max(0, 0.12 - (k - move.hit)) * 5; g.globalAlpha = Math.min(1, (CRIT - k) * 5); write('CRITICAL!', FX, small ? Math.max(16, top - 18) : 156, '#ffd36b', Math.round((small ? 17 : 30) * (1 + pop))); if (!small) write(move.name, FX, 176, colours[0], 16); g.globalAlpha = 1; }
    } else if (!s && turn?.done && turn.crit && !moveOf(turn) && turn.t < turn.rolling + 0.9) {
      if (turn.t < turn.rolling + 0.15) whole('rgba(255,230,140,.35)');
      for (let k = 0; k < 12; k++) { const a = (k * Math.PI) / 6 + clock * 2; for (let r = small ? 26 : 46; r < (small ? 62 : 100); r += 7) rect(FX + Math.cos(a) * r - 2, (small ? FY - 40 : 240) + Math.sin(a) * r * 0.7 - 2, r < 80 ? 5 : 3, r < 80 ? 5 : 3, k % 2 ? '#ffd36b' : '#fff3c4'); }
      write('CRITICAL!', FX, small ? FY - 62 : 168, '#ffd36b', small ? 17 : 30);
    }
    if (game.dice && !small && !s && !slammed) drawDie();
    for (const f of floats) if (f.t <= 1.4) write(f.text, f.x, f.y - (1.4 - f.t) * 16, f.c, f.s);
    if (look) drawStrike(g, look);
    if (quested) questBar(quested, !!s && small);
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
  function tree(t: Tool, n: number): HTMLElement {
    const key = t.key, w = worn(key), free = toPick(w, n), at = looked || (free ? FEATS.find((f) => canTake(w, f.key))?.key : undefined);
    const keep = (): void => { dirty = true; void persist(true); o.changed(); };
    const stances = FEATS.filter((f) => f.stance && has(w, f.key));
    const stance = stances.length ? el('div', 'stances', ...[undefined, ...stances].map((f) => { const b = button(f?.name ?? 'Normal', () => { w.stance = f?.key; keep(); }); b.dataset.k = `stance ${f?.key ?? 'normal'}`; b.setAttribute('aria-pressed', String(stanceOf(w)?.key === f?.key)); return b; })) : null;
    const columns = COLUMNS.map((col) => el('div', 'col', el('h4', '', col), ...FEATS.filter((f) => f.col === col).flatMap((f, i) => {
      const state = has(w, f.key) ? 'learned' : canTake(w, f.key) ? 'open' : 'locked', img = new Image(), b = button('', () => { looked = f.key; o.changed(); }, `node ${state}`);
      img.src = sign(f.key); img.alt = ''; b.append(img, el('span', '', f.name)); b.dataset.k = `feat ${f.key}`; b.title = `${f.name}: ${f.text}`; b.ariaLabel = `${f.name}, ${state === 'learned' ? 'learned' : state === 'open' ? 'can be learned' : `needs ${feat(f.needs!)!.name}`}`; b.setAttribute('aria-pressed', String(at === f.key));
      return i && f.needs ? [el('i', 'link'), b] : i ? [el('i', 'link free'), b] : [b];
    })));
    const about: HTMLElement[] = [], f = at ? feat(at)! : undefined;
    if (f) {
      const worth = el('small', 'worth');
      shelf.push(() => {
        const flat: Partial<Record<FeatKey, string>> = { sneak: fighters().length > 1 ? '' : 'Needs a second ghost in the fight.', watch: 'Its waiting damage doubles.', treasure: `${TREASURE_GAIN * 100}% more gold from its hits.`, study: 'A commit gives 12 XP, not 10.', inspire: fighters().length > 1 ? 'The other ghosts hit more often.' : 'Needs a second ghost in the fight.' };
        if (f.key in flat) { worth.textContent = flat[f.key]!; return; }
        const hard = effort(t) || 1, before = perTurn(t, w, hard), after = perTurn(t, { ...w, feats: [...(w.feats ?? []), f.key], stance: f.stance ? f.key : w.stance }, hard), pct = before ? Math.round((after / before - 1) * 100) : 0;
        worth.textContent = has(w, f.key) && (!f.stance || stanceOf(w)?.key === f.key) ? `In use: ${fmt(before)} damage a turn.` : `vs ${foeAt(game.m).name} (AC ${foeAt(game.m).ac}): ${before.toFixed(before < 100 ? 1 : 0)} → ${after.toFixed(after < 100 ? 1 : 0)} a turn (${pct < 0 ? '−' : '+'}${Math.abs(pct)}%)`;
        worth.className = `worth ${pct < 0 ? 'down' : 'up'}`;
      });
      about.push(el('b', '', f.name), el('small', '', `${f.stance ? 'Stance' : 'Always on'}${f.needs ? ` · after ${feat(f.needs)!.name}` : ''}`), el('p', '', f.text), worth);
      if (has(w, f.key)) about.push(el('small', '', 'Learned.'));
      else if (!canTake(w, f.key)) about.push(el('small', '', `Learn ${feat(f.needs!)!.name} first.`));
      else if (!free) about.push(el('small', '', `Your next feat is at level ${nextFeatLevel(n)}.`));
      else { const b = button(`Take ${f.name}`, () => { if (!toPick(w, level(key)) || !canTake(w, f.key)) return; (w.feats ??= []).push(f.key); if (f.stance) w.stance = f.key; looked = f.key; o.say(`${t.name} learned ${f.name}`); keep(); }, 'main'); b.dataset.k = 'take'; about.push(b); }
    }
    const epic: HTMLElement[] = [];
    if (allLearned(w)) {
      const b = button('Take', () => { if (!toPick(w, level(key))) return; w.epic = (w.epic ?? 0) + 1; o.say(`${t.name} is now Epic Prowess ${w.epic}`); keep(); }); b.dataset.k = 'epic'; b.disabled = !free;
      epic.push(el('div', 'offer', el('span', '', el('b', '', `Epic Prowess${w.epic ? ` ${w.epic}` : ''}`), el('small', '', `every time +${EPIC_GAIN * 100}% damage, without end`)), b));
    }
    const head = free ? `${free} to pick` : n ? `next at level ${nextFeatLevel(n)}` : 'the first at level 1';
    return el('section', 'feats', el('h3', '', 'Feats'), el('b', free ? 'ready' : '', `${(w.feats?.length ?? 0) + (w.epic ?? 0)} learned · ${head}`), ...(stance ? [stance] : []), el('div', 'tree', ...columns), ...(about.length ? [el('div', 'about', ...about)] : []), ...epic);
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
    const q = quest(t.key); if (!q?.chest) return; const got = openChest(q.size, game.charms ?? {}, helps(t.key, 'key')), gold = got.fresh ? 0 : bounty(foeAt(game.m).hp) * (1 + HITS) * (got.rank + 1);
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
  function showHall(): void { const d = document.getElementById('hall') as HTMLDialogElement | null; if (!d) return; fillHall(d, { trophies: game.trophies ?? [], found: game.charms ?? {}, m: game.m }); if (!d.open) d.showModal(); }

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
  /** Whether the classes are shown to a ghost that has one already. */
  let changing = false;
  /** A ghost that shows its attack every few seconds, as long as it is on the page. */
  function alive(look: string, c: Class, arm: () => ArmKey, gear: Worn): HTMLCanvasElement {
    const face = el('canvas') as HTMLCanvasElement, x = face.getContext('2d')!; face.width = 204; face.height = 150; let from = performance.now();
    const draw = (now: number): void => { if (now !== from && !face.isConnected) return; const k = arm(), a = ARM[k], s = (now - from) / 1000, t = calm || !gear.w ? -1 : (s % (a.time + 1.6)) - 1, at = t < 0 ? -1 : t; const p = at < 0 ? null : a.pose(at); x.clearRect(0, 0, 204, 150); x.drawImage(classHero(look, c.key, k, gear, 'plain', at, now / 1000), Math.round((p?.far ?? 0) * 26), Math.round(-Math.min(30, p?.up ?? 0) * 0.6)); if (!calm) requestAnimationFrame(draw); };
    draw(from); return face;
  }
  function choose(t: Tool): HTMLElement {
    const w = worn(t.key), now = cls(t.key), gear: Worn = { w: Math.max(2, w.w), h: Math.max(2, w.h), a: Math.max(2, w.a) };
    const cards = CLASSES.map((c) => {
      let k = 0; const step = (): ArmKey => c.arms[Math.floor(performance.now() / 5200 + k) % 3]!; k = CLASSES.indexOf(c);
      const b = button(now?.key === c.key ? `Stay a ${c.name}` : `Be a ${c.name}`, () => { if (now?.key !== c.key) { w.cls = c.key; w.arm = c.arms[0]; o.say(`${t.name} is a ${c.name} now`); dirty = true; void persist(true); } changing = false; seen = {}; o.changed(); }, now?.key === c.key ? '' : 'main'); b.dataset.k = `class ${c.key}`;
      return el('div', 'class', alive(t.look, c, step, gear), el('div', '', el('b', '', c.name), el('small', '', c.say), el('small', 'gain', c.gain), el('small', '', c.arms.map((a) => ARMS[a].kind).join(', ')), b));
    });
    return el('section', 'classes', el('h3', '', 'Class'), el('b', '', now ? `${t.name} is a ${now.name}` : `What is ${t.name}?`), el('small', '', 'The classes are equally strong. You can change it at any time; level, feats, gear tiers and gold stay.'), ...cards);
  }
  /** The three weapons of a class. They are equally strong, so changing costs nothing. */
  function kinds(t: Tool, c: Class, arm: ArmKey): HTMLElement {
    const w = worn(t.key), l = c.arms.map((a) => { const img = new Image(), b = button('', () => { w.arm = a; dirty = true; void persist(true); o.changed(); }); img.src = classPiece(c.key, a, 'w', Math.max(1, w.w)); img.alt = ''; b.append(img, ARMS[a].kind); b.dataset.k = `arm ${a}`; b.title = ARMS[a].how; b.setAttribute('aria-pressed', String(a === arm)); return b; });
    return el('div', '', el('div', 'kinds', ...l), el('small', '', `${ARMS[arm].how} All three are equally strong.`));
  }

  function character(t: Tool): HTMLElement {
    const key = t.key, { level: n, xp: have, next: need } = levelOf(xp[key] ?? 0), w = worn(key), c = cls(key), arm = armIn(key), picking = !c || changing, forged = w.f ?? 0; shelf = [];
    const spend = (cost: number, get: () => void, wit = 0): void => { if (game.money < cost || wisdom() < wit) return; game.money -= cost; if (wit) game.spent = (game.spent ?? 0) + wit; get(); dirty = true; void persist(true); o.changed(); };
    const soon = (cost: number): string => { const a = rate(); return game.money < cost && a > 0 ? ` · in about ${wait((cost - game.money) / goldFor(a, foeAt(game.m).hp))}` : ''; };
    /** A line that sells something: what it is, and its price. `no` says why it cannot be had yet. */
    const offer = (k: string, title: string, about: string, cost: number, no: string, get: () => void, wit = 0): HTMLElement => {
      const a = el('small'), b = button(`${fmt(cost)} gold`, () => { if (!no) spend(cost, get, wit); }); if (wit) b.append(el('span', 'wise', star(), String(wit))); b.dataset.k = `buy ${k}`; b.ariaLabel = `${title}, ${fmt(cost)} gold${wit ? ` and ${wit} Wisdom` : ''}`;
      shelf.push(() => { const short = wit - wisdom(); a.textContent = about + (no ? ` · ${no}` : short > 0 ? ` · ${short} more Wisdom needed` : soon(cost)); b.disabled = !!no || game.money < cost || short > 0; }); return el('div', 'offer', el('span', '', el('b', '', title), a), b);
    };
    const what = (slot: Slot, i: number): string => (slot === 'w' ? `${dice(DICE[i]!, AIM[i]!)} damage, +${AIM[i]! + (c?.aim ?? 0)} to hit (${Math.round(chance(i, foeAt(game.m).ac, c?.aim) * 100)}%)` : `+${WEAR[i]} damage${slot === 'a' ? `, armor class ${guard(key, i)}` : ''}`);
    const rows = picking ? [] : SLOTS.map(([slot, title, , costs]) => {
      const names = namesOf(c, arm, slot);
      const own = w.own[slot], on = w[slot], at = seen[slot] && seen[slot]! > own ? seen[slot]! : own + 1;
      const tiles = names.map((label, k) => {
        const i = k + 1, img = new Image(), b = button('', () => { if (i > own) { seen[slot] = i; } else { w[slot] = i; dirty = true; void persist(true); } o.changed(); }, `${i === on ? 'tile on' : i <= own ? 'tile' : i === at ? 'tile at' : 'tile no'}${i > own && WISE[slot][i] ? ' wit' : ''}`); if (i > own && WISE[slot][i]) b.append(star());
        img.src = classPiece(c!.key, arm, slot, i); img.alt = ''; b.append(img); b.dataset.k = `${slot}${i}`; b.title = `${label}: ${what(slot, i)}`; b.ariaLabel = `${label}, ${i === on ? 'worn' : i <= own ? 'bought, wear it' : 'not bought, see its price'}`; if (i <= own) b.setAttribute('aria-pressed', String(i === on)); return b;
      });
      const name = names[at - 1], none = { w: 'Bare hands', h: 'No hat', a: 'No armor' }[slot];
      return el('section', '', el('h3', '', title), el('b', '', on ? names[on - 1]! + (slot === 'w' && forged ? ` +${forged}` : '') : none), el('small', '', on || slot === 'w' ? what(slot, on) : 'Nothing worn yet'), ...(slot === 'w' ? [kinds(t, c!, arm)] : []), el('div', 'tiles', ...tiles),
        ...(name ? [offer(slot, name, what(slot, at), costs[at - 1]!, n < NEED[at]! ? `needs level\u00a0${NEED[at]}` : '', () => { w.own[slot] = w[slot] = at; delete seen[slot]; o.say(`${t.name} got ${name}`); }, WISE[slot][at])] : []),
        ...(slot === 'w' && own ? [offer('forge', 'Forge the weapon', `every step ${times(FORGE_GAIN)} damage, one step for every two levels`, Math.round(forgeCost(forged) * (1 - helps(key, 'anvil') / 100)), !on ? 'hold a weapon first' : !canForge(own, n, wisdom()) ? `first buy ${names[own]}` : forged >= forgeMost(n) ? `level ${2 * forged} needed` : '', () => { w.f = forged + 1; o.say(`${t.name}: ${names[on - 1]} is now +${w.f}`); })] : []));
    });
    const wears = SLOTS.map(([slot, , names]) => (c ? namesOf(c, arm, slot) : names)[w[slot] - 1]).filter(Boolean).join(', ') || 'nothing yet', doll = c ? alive(t.look, c, () => arm, w) : new Image(), bar = el('i'); if (doll instanceof HTMLImageElement) { doll.src = hero(t.look, w).toDataURL(); doll.alt = `${t.name}, wearing ${wears}`; } else { doll.setAttribute('role', 'img'); doll.ariaLabel = `${t.name}, wearing ${wears}`; } bar.style.width = `${(100 * have) / need}%`; bar.style.background = colourOf(t.look).a;
    const vital = el('small'); shelf.push(() => { const l = life(key), b = blowOf(game.m, foeAt(game.m).boss), full = most(key), ac = guard(key); vital.textContent = l.down ? `Down · back in ${wait(until(key))}${mood(key) === 'works' ? '' : ', sooner with a working session'}` : `Health ${Math.ceil(l.h * full)} of ${full} · armor class ${ac} · ${foeAt(game.m).name} hits it ${Math.round(100 * Math.max(0.05, Math.min(0.95, (21 + b.aim - ac) / 20)))}% of the time`; });
    const change = button('Change class', () => { changing = true; o.changed(); }); change.dataset.k = 'change class';
    const gold = el('span', 'purse'); shelf.push(() => { gold.replaceChildren(el('b', 'gold', `${fmt(game.money)} gold`), el('b', 'wise', star(), String(wisdom()))); gold.title = `${wisdom()} Wisdom`; });
    root = el('div', 'character', el('div', 'doll', doll), el('div', 'level', el('b', '', `Level ${n}${c ? ` ${c.name}` : ''}`), gold), ...(c && !changing ? [el('div', 'of-class', el('small', '', c.gain), change)] : []), vital, el('span', 'xp', bar), el('small', '', `${have} of ${need} XP to level ${n + 1} · ${n ? `damage ${times(1 + LEVEL_GAIN * n)} from its level` : `each level adds ${LEVEL_GAIN * 100}% damage`}`), el('small', '', 'XP: a result you say works 10, commit 10, passed check after a change 1, changed files 1'), ...(picking ? [choose(t)] : []), tree(t, n), ...rows, charmsOf(t), wisdomOf(),
      el('section', '', el('h3', '', 'All ghosts together'), game.train >= TRAIN_MOST ? el('small', '', `Party training is complete: every hit +${TRAIN_MOST} damage`) : offer('train', 'Party training', `level ${game.train} of ${TRAIN_MOST}, each gives every hit +1 damage`, trainCost(game.train), '', () => { game.train++; })));
    for (const f of shelf) f(); return root;
  }

  // ---- keeping ----
  /** `mine` when the person did something here: then this page takes the lead. The monster's name is for VS Code's status bar. */
  async function persist(mine = false): Promise<void> {
    mine ||= unsaved; if (!loaded || !dirty || (!leads && !mine)) return; dirty = false; if (mine) { leads = unsaved = true; touched++; } const ask = mine ? ++asks : 0;
    const foe = foeAt(game.m), body = JSON.stringify({ me, force: mine, game: { ...game, at: Date.now(), foe: foe.name, full: foe.hp } });
    try { const r = await fetch('api/ghosts/hunt', { method: 'POST', headers: { 'content-type': 'application/json' }, body, keepalive: true }), a = r.ok ? await r.json() as Answer : null; if (!a?.ok) { dirty = true; if (a?.led) leads = false; } /* A file that is busy for a moment is no other window */ else if (mine) { touched++; if (ask === asks) unsaved = false; } } catch { dirty = true; }
    if (ask && ask === asks && unsaved) window.setTimeout(() => void persist(), 1000);
  }
  /** Hidden pages give way to a page that can be seen, and the strip to the full page. */
  const rank = (): number => (document.hidden ? 0 : small ? 1 : 2);
  async function poll(): Promise<void> {
    try {
      const at = touched, a = await (await fetch(`api/ghosts/hunt?me=${me}&rank=${rank()}&after=${shown}`)).json() as Answer;
      if (a.ok) {
        // A page that leads keeps its own game; one that follows, or just took over, has the saved one
        if (at === touched && !unsaved) { if (!loaded || !leads || !a.lead) { const l = game.gear; game = { ...fresh(), ...a.game }; game.gear = into(l, game.gear); show.checked = game.dice; if (!loaded) turn = null; loaded = true; dirty = false; const away = a.lead && game.at ? (Date.now() - game.at) / 1000 : 0; if (away > 30) rest(away); } leads = !!a.lead; }
        const before = Object.fromEntries(Object.keys(a.xp ?? {}).map((k) => [k, level(k)])), had = Object.keys(xp).length > 0;
        xp = a.xp ?? {}; worked = a.worked ?? 0; give(); if (a.wise) wise = a.wise;
        const all = (a.events ?? []).filter((e) => e.n > shown), first = !shown; if (all.length) { shown = all.at(-1)!.n; localStorage.setItem(SHOWN, String(shown)); }
        if (leads) for (const e of all) { const q = quest(e.tool); if (e.what === 'test' && q && belongs(q, e.n) && e.n > (q.tested ?? 0)) { wear(q, 'test'); q.tested = e.n; dirty = true; } }
        const commits = all.filter((e) => e.what === 'commit');
        // A strike that landed while no page could deal it is dealt now
        if (leads) { for (const e of landed.filter((x) => x.n > (game.struck ?? 0))) deal(e.tool, [e.n]); landed = []; } strike(commits.filter((e) => !first || e.n > (game.struck ?? 0)));
        for (const e of all) { if (e.what === 'wise') { if (e.wise) { const at = onField().some((x) => x.key === e.tool) ? spot(e.tool) : [FX - 150, FY]; float(`+${e.wise} Wisdom`, at[0]!, at[1]! - 96, '#cfcaff'); if (!small) o.say(`+${e.wise} Wisdom: ${DID[e.way ?? ''] ?? ''} ${e.text ?? ''}`); } note(name(e.tool) || 'You', `${DID[e.way ?? ''] ?? ''} “${e.text ?? ''}”`, e.wise ? `+${e.wise} Wisdom` : 'enough for today', 'xp'); continue; } const t = onField().find((x) => x.key === e.tool); if (t) { const [x, y] = spot(t.key); float(`+${e.xp} XP`, x, y - 96, '#c8ffdf'); } note(name(e.tool), e.title ? `“${e.title}” ${WORK[e.what]}` : `you ${WORK[e.what]}`, `+${e.xp} XP`, 'xp'); }
        if (had) for (const k of Object.keys(xp)) if (level(k) > (before[k] ?? 0) && name(k)) o.say(`${name(k)} reached level ${level(k)}${featSlots(level(k)) > featSlots(before[k] ?? 0) ? ': a feat to pick' : NEED.includes(level(k)) ? ': new gear to buy' : ''}`);
        o.changed();
      }
    } catch { /* the page says it is not connected */ }
    window.setTimeout(() => void poll(), 4000);
  }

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
  field.onclick = (e) => {
    if (log.contains(e.target as Node)) return; const r = field.getBoundingClientRect(), scale = Math.min(r.width / W, r.height / H), x = (e.clientX - r.left - (r.width - W * scale) / 2) / scale, y = (e.clientY - r.top - (r.height - H * scale)) / scale;
    const t = onField().find((n) => { const [a, b] = spot(n.key); return Math.abs(a - x) < 36 && y > b - 70 && y < b + 24; }); if (t) { o.pick(t.key); return; }
    const key = questShown(), bx = BX(); if (key && (y < (small ? 24 : 40) || (Math.abs(x - bx) < 24 * bossSize() && y < FLOOR) || (quest(key)?.chest && Math.abs(x - CHEST()) < 40 && y > FLOOR))) o.quest(key);
  };
  document.addEventListener('visibilitychange', () => { if (document.hidden) void persist(); });
  let last = performance.now(), drew = last, saved = 0, filled = 0;
  window.setInterval(() => {
    const now = performance.now(); let left = Math.min(30, (now - last) / 1000); last = now; // A window in the back is slowed: it catches up
    if (!loaded) { paint(); return; }
    saved += left; filled += left;
    while (left > 0) { step(Math.min(0.25, left)); left -= 0.25; }
    if (saved > 5) { saved = 0; void persist(); }
    if (document.hidden) return;
    if (!small) beat();
    build(Math.min(0.1, (now - drew) / 1000)); drew = now; paint();
    const a = rate(); gold.textContent = `${fmt(game.money)} gold`; purse.textContent = `${wisdom()} Wisdom`;
    info.textContent = trial !== null ? `Preview · monster ${trial + 1} of ${DANGERS.length} · nothing counts` : a > 0 ? `Monster ${game.m + 1} · beaten in ${wait(game.hp / a)}` : party().some((t) => down(t.key)) ? `Everybody is down · back in ${wait(Math.min(...party().filter((t) => down(t.key)).map((t) => until(t.key))))}` : '';
    canvas.setAttribute('aria-label', `${party().map((t) => `${t.name}, level ${level(t.key)}, ${down(t.key) ? 'down' : { works: 'working', waits: 'waiting for you', hangs: 'barely awake', sleeps: 'asleep' }[mood(t.key)]}`).join('; ')} fighting ${foeAt(game.m).name}`);
    if (!small) window.doppelTheme?.place(Math.floor(game.m / 6) % ZONES.length);
    if (filled > 1) { filled = 0; fillShelf(); if (!small) placeLog(); }
  }, BEAT);
  void poll();

  return {
    take(l: Tool[]): void {
      const old = new Map(tools.flatMap((t) => t.sessions.map((s) => [s.id, s]))), now = Date.now(); tools = l; moods = null;
      for (const t of l) if (loaded && t.sessions.some((s) => { const was = old.get(s.id); return was && quick(was, s, now); })) { game.rally = { ...Object.fromEntries(Object.entries(game.rally ?? {}).filter(([, until]) => until > now)), [t.key]: now + RALLY + helps(t.key, 'hourglass') * 60_000 }; dirty = true; void persist(); note(t.name, 'Rally: you answered quickly', `damage ${times(RALLY_GAIN)} for ${RALLY / 60_000 + helps(t.key, 'hourglass')} min`, 'crit', [`${t.name} rallies`, `damage ${times(RALLY_GAIN)}`]); if (!small) o.say(`${t.name} rallies! Double damage for ${RALLY / 60_000 + helps(t.key, 'hourglass')} minutes`); }
    },
    select(key: string): void { if (key !== selected) { seen = {}; looked = ''; changing = false; } selected = key; },
    /** Says when what `character` shows is out of date. */
    stamp: (key: string): string => `${xp[key] ?? 0}${JSON.stringify([game.gear[key], wise, game.spent, tools.map((t) => t.project?.reqs?.need), changing, game.train, seen, looked, fighters().length, game.quests?.[key], game.charms, Object.values(game.gear).map((g) => g.charm), size, loot, planned?.filter((i) => i.key === key).map((i) => [i.id, i.title, i.lane])])}`,
    level,
    /** How many things a tool's ghost has waiting to be chosen: feats, and its class. */
    toPick: (key: string): number => toPick(game.gear[key] ?? {}, level(key)) + (loaded && !cls(key) ? 1 : 0),
    /** The first session of a person: its village has burned. With a class its ghost gets that, and a first weapon as a gift. */
    begin(key: string, cls?: ClassKey): void { gift = { key, ...(cls ? { cls } : {}) }; give(); },
    character,
    quest: questOf,
    /** Whether a tool's quest waits for the person: worn down, or with a chest to open. */
    ripe: (key: string): boolean => { const q = quest(key); return !!q && (!!q.chest || weak(q)); },
  };
}
