/**
 * The Hunt on the ghosts page: each tool with an open session has a ghost that fights, one turn at a time.
 * Sessions make it grow (dev/hunt.mjs counts the work); gold buys what it wears. The die can be left out, and
 * the combat log stays shut until it is opened. The strip under a chat in VS Code is the same game, drawn smaller.
 *
 * Several pages may show the Hunt at once. One of them leads (dev/hunt.mjs says which): only its game is kept, and the
 * others follow it.
 */
import { button, el, runs, type Tool } from '../common';
import { colourOf } from '../sprite';
import { hero, piece, type Worn } from './art';
import { ell, INKLINE } from './brush';
import { monster } from './foes';
import { allLearned, canTake, CLEAVE_GAIN, COLUMNS, EPIC_GAIN, epicTimes, feat, FEATS, featSlots, fighting as attacking, has, nextFeatLevel, SNEAK_DICE, stanceOf, toPick, TREASURE_GAIN, type FeatKey } from './feats';
import { sign } from './icons';
import { AIM, attack, canForge, chance, DICE, dice, FORGE_GAIN, foeAt, forgeCost, LEVEL_GAIN, might, GOLD_PER_DAMAGE, levelOf, NEED, perAttack, moodsOf, QUICK, quick, RALLY, RALLY_GAIN, roundLength, SLOTS, strength, strikeDamage, TRAIN_MOST, trainCost, waitsSince, WEAR, type Hit, type Mood, type Slot } from './rules';
import { DARK, dim, dimmed, drawStrike, GONE, jump, LAND, OVER, squash, type Look } from './strike';

type Gear = Worn & { own: Worn; f?: number; feats?: string[]; stance?: string; epic?: number };
/** `rally` says until when a ghost hits harder; `struck` is the last commit that was dealt with. */
type Game = { money: number; m: number; hp: number; train: number; dice: boolean; gear: Record<string, Gear>; rally?: Record<string, number>; struck?: number };
type Event = { n: number; tool: string; title: string; text?: string; what: 'edit' | 'test' | 'commit'; xp: number };
type Answer = { ok: boolean; lead?: boolean; xp?: Record<string, number>; game?: Partial<Game>; events?: Event[] };
/** `small` is the strip in VS Code: the field alone, as wide and high as its place. */
type Options = { pick: (key: string) => void; dress: (key: string) => void; say: (text: string) => void; changed: () => void; small?: boolean };

/** The size of the field and where things stand on it: the ground's edge, and the monster's feet. */
let W = 640, H = 360, FLOOR = 232, FX = 490, FY = 298;
const ROLLING = 1.2;
/** Up to this many commits strike one by one when the page comes back; older ones strike together. */
const REPLAY = 3, SHOWN = 'doppelgeist.hunt.shown';
const PLACES: [number, number][] = [[70, 268], [185, 258], [300, 268], [128, 334], [250, 334]];
const ZONES: [string, string, string, string][] = [['#1f2b4a', '#2f5a52', '#3f7a52', '#6a4f38'], ['#1b1730', '#33285a', '#46367a', '#3a3350'], ['#2a2140', '#4a3f66', '#55606a', '#4a4438'], ['#3a1a28', '#7a2f2f', '#a8503a', '#3f2a2a']];
const UNITS = ['', 'K', 'M', 'B', 'T', 'Qa', 'Qi', 'Sx', 'Sp', 'Oc', 'No', 'Dc'];
const fmt = (n: number): string => { if (n < 1000) return String(Math.floor(n)); const e = Math.floor(Math.log10(n) / 3), v = n / 1000 ** e; return e < UNITS.length ? (v < 100 ? Math.floor(v * 10) / 10 : Math.floor(v)) + UNITS[e]! : n.toExponential(1); };
const times = (n: number): string => `×${n < 10 ? Math.round(n * 100) / 100 : fmt(n)}`;
const wait = (s: number): string => (s < 90 ? `${Math.ceil(s)}s` : s < 5400 ? `${Math.round(s / 60)} min` : s < 172800 ? `${Math.round(s / 360) / 10} h` : 'days');
const signed = (n: number): string => (n < 0 ? `− ${-n}` : `+ ${n}`);
const WORK = { edit: 'changed files', test: 'passed a check', commit: 'made a commit' };

export function createHunt(stage: HTMLElement, o: Options) {
  const canvas = el('canvas') as HTMLCanvasElement, g = canvas.getContext('2d')!; canvas.width = W; canvas.height = H; canvas.setAttribute('role', 'img');
  const gold = el('b', 'gold'), info = el('span', 'info'), show = el('input') as HTMLInputElement; show.type = 'checkbox';
  const list = el('ol'), log = el('details', 'log', el('summary', '', 'Combat log'), list) as HTMLDetailsElement;
  const open = button('Gear', () => { const key = tools.some((t) => t.key === selected) ? selected : party()[0]?.key; if (key) o.dress(key); else o.say('There is no ghost to dress yet.'); }), bar = el('div', 'bar', gold, info, el('label', '', show, 'Show dice'), open);
  const small = !!o.small, calm = matchMedia('(prefers-reduced-motion: reduce)').matches; stage.append(el('div', 'field', canvas), ...(small ? [] : [bar, log]));

  const fresh = (): Game => ({ money: 0, m: 0, hp: foeAt(0).hp, train: 0, dice: true, gear: {} });
  let game = fresh(), xp: Record<string, number> = {}, tools: Tool[] = [], selected = '', loaded = false, dirty = false, clock = 0, order = 0;
  /** The attack in the air. A stance with several strikes makes one of these for each, `k` of `of`. */
  let turn: (Hit & { key: string; t: number; done: boolean; ac: number; effort: number; power: number; rolling: number; k: number; of: number; stance: string; cleaving: boolean }) | null = null;
  /** Whose attack hit last, for a sneak attack to follow. */
  let struck = '';
  let floats: { text: string; x: number; y: number; c: string; t: number }[] = [];
  let lines: { who: string; sum: string; result: string; tone: string }[] = [];
  /** This page, whether it leads, and the last thing that happened which it has shown. */
  const me = Math.random().toString(36).slice(2, 12); let leads = false, shown = Number(localStorage.getItem(SHOWN)) || 0, touched = 0;
  /** Commits on their way to the monster, the first one in the air. `ns` are their numbers in the log. */
  type Strike = { key: string; text: string; ns: number[]; t: number; done: boolean; damage: number; foe: ReturnType<typeof foeAt>; beaten: boolean };
  let strikes: Strike[] = [];

  const worn = (key: string): Gear => (game.gear[key] ??= { w: 0, h: 0, a: 0, own: { w: 0, h: 0, a: 0 } });
  const level = (key: string): number => levelOf(xp[key] ?? 0).level;
  /** Kept until the sessions are read again: it is asked for many times a frame. */
  let moods: Map<string, Mood> | null = null;
  const working = (t: Tool): number => t.sessions.filter((s) => s.live && runs(s.state)).length;
  const mood = (key: string): Mood => (moods ??= moodsOf(tools.filter((t) => !t.hidden).map((t) => ({ key: t.key, working: working(t), waiting: t.needs, open: t.sessions.filter((s) => s.live).length, last: Math.max(0, ...t.sessions.map((s) => s.last || s.since)) })))).get(key) ?? 'sleeps';
  const effort = (t: Tool): number => strength(mood(t.key), working(t)) * (mood(t.key) !== 'works' && has(worn(t.key), 'watch') ? 2 : 1) * (rallied(t.key) ? RALLY_GAIN : 1);
  const rallied = (key: string): boolean => (game.rally?.[key] ?? 0) > Date.now();
  const power = (key: string): number => might(level(key), worn(key)) * epicTimes(worn(key));
  const inspired = (key: string): boolean => fighters().some((t) => t.key !== key && has(worn(t.key), 'inspire'));
  /** Average damage of one turn against the monster now, for a ghost with what it has learned or would learn. */
  const perTurn = (t: Tool, build: Gear = worn(t.key), hard = effort(t)): number => { const f = attacking(build, inspired(t.key)); return f.strikes * perAttack(build, game.train, foeAt(game.m).ac, hard * power(t.key) * f.part, f.mods) * (has(build, 'cleave') ? 1 + CLEAVE_GAIN / 2 : 1); };
  /** Who is on the field: up to five ghosts that are not asleep or have an open session, the strongest first. */
  function party(): Tool[] {
    return tools.filter((t) => !t.hidden && (mood(t.key) !== 'sleeps' || t.sessions.some((s) => s.live))).sort((a, b) => effort(b) - effort(a) || a.name.localeCompare(b.name)).slice(0, PLACES.length).sort((a, b) => a.name.localeCompare(b.name));
  }
  /** Who takes turns: all of them but the sleeping. */
  const fighters = (): Tool[] => party().filter((t) => mood(t.key) !== 'sleeps');
  /** Who is drawn: all of them, or in the strip as many as fit, this window's own first. */
  const onField = (): Tool[] => { const p = party(); if (!small) return p; const n = Math.max(1, Math.floor((FX - 80) / 92)); return p.length <= n ? p : [...p].sort((a, b) => Number(b.here) - Number(a.here)).slice(0, n); };
  /** Where a ghost stands. One that is not on the field comes in from the side, for its strike. */
  const spot = (key: string): [number, number] => { const p = onField(), i = p.findIndex((t) => t.key === key); if (small) return i < 0 ? [FX - 150, FY] : [FX - 150 - (p.length - 1 - i) * Math.min(120, (FX - 200) / Math.max(1, p.length - 1)), FY - 2 - (i % 2) * 4]; return i < 0 ? [350, 334] : PLACES[i]!; };
  const name = (key: string): string => tools.find((t) => t.key === key)?.name ?? '';
  const float = (text: string, x: number, y: number, c = '#ffd36b'): void => { if (floats.length < 30) floats.push({ text, x, y, c, t: 1.4 }); };
  /** Average damage a second against the monster now. */
  const rate = (): number => { const p = fighters(); return p.reduce((n, t) => n + perTurn(t), 0) / roundLength(p.length); };

  function note(who: string, sum: string, result: string, tone: string): void { lines.unshift({ who, sum, result, tone }); lines.length = Math.min(lines.length, 60); if (log.open) drawLog(); }
  function drawLog(): void { list.replaceChildren(...(lines.length ? lines.map((l) => el('li', '', el('b', '', l.who), el('span', '', l.sum), el('em', l.tone, l.result))) : [el('li', '', 'No attack yet.')])); }
  log.ontoggle = drawLog;

  function land(): void {
    const t = turn!, w = worn(t.key); t.done = true; dirty = true; struck = t.ok ? t.key : '';
    float(t.ok ? `-${fmt(t.damage)}` : 'MISS', FX + t.k * 26, (small ? FY - 48 : 196) - t.k * 12, t.crit ? '#ffd36b' : t.ok ? '#fff' : '#b7b0d0');
    note(`${name(t.key)} → ${foeAt(game.m).name}`, `${t.stance ? `${t.stance}${t.of > 1 ? ` ${t.k + 1}/${t.of}` : ''}: ` : ''}${t.again ? 'low roll, rolled again: ' : ''}d20 ${t.roll} ${signed(t.aim)} = ${t.roll + t.aim} vs AC ${t.ac}`, !t.ok ? (t.roll === 1 ? 'natural 1, miss' : 'miss') : `${t.crit ? `NATURAL ${t.roll}` : 'hit'}: ${t.dice}${t.power === 1 ? '' : ` ${times(t.power)}`}${t.cleaving ? ` ${times(1 + CLEAVE_GAIN)} cleave` : ''}${t.effort === 1 ? '' : ` at ${Math.round(t.effort * 100)}%`} = ${fmt(t.damage)} damage`, !t.ok ? 'miss' : t.crit ? 'crit' : 'hit');
    hurt(t.key, t.damage, has(w, 'cleave'));
  }
  /** Damage past the last of a monster's health earns nothing and is lost, unless it goes on to the next. */
  function hurt(key: string, damage: number, on: boolean): void {
    const w = worn(key); dirty = true;
    for (let left = damage, n = 0; left > 0 && n < 50; n++) {
      const foe = foeAt(game.m), dealt = Math.min(left, game.hp);
      game.money += dealt * GOLD_PER_DAMAGE * (has(w, 'treasure') ? 1 + TREASURE_GAIN : 1); game.hp -= dealt; left -= dealt;
      if (game.hp <= 0) {
        game.money += foe.hp; game.m++; game.hp = foeAt(game.m).hp; float(`+${fmt(foe.hp)} gold`, FX - 20, small ? FY - 80 : 140);
        note('Party', `${foe.name} is beaten`, `bounty ${fmt(foe.hp)} gold`, 'crit'); o.say(`${foe.name} is beaten! Next: ${foeAt(game.m).name}`);
      }
      if (!on) break;
    }
  }

  /** What a commit does to the monster now. Several at once do that much more, and what is left goes to the next. */
  function strikeNow(key: string, n: number): number { return strikeDamage(worn(key), game.train, power(key) * (rallied(key) ? RALLY_GAIN : 1), foeAt(game.m).hp) * n; }
  /** Deals the strikes among `ns` that no page has dealt yet. Only the page that leads does. */
  function deal(key: string, ns: number[]): number { const open = ns.filter((n) => n > (game.struck ?? 0)); if (!leads || !open.length) return 0; const d = strikeNow(key, open.length); hurt(key, d, open.length > 1); game.struck = Math.max(...open); dirty = true; void persist(); return d; }
  function strikeStep(dt: number): boolean {
    const s = strikes[0]; if (!s) return false; if (!s.t) s.foe = foeAt(game.m); s.t += dt;
    if (!s.done && s.t >= LAND) { s.done = true; const at = game.m, would = strikeNow(s.key, s.ns.length); s.damage = deal(s.key, s.ns) || would; s.beaten = game.m > at; note(`${name(s.key)} → ${s.foe.name}`, `Commit Strike${s.text ? `: “${s.text}”` : ''}`, `${fmt(s.damage)} damage`, 'crit'); }
    if (s.t >= OVER) strikes.shift(); return true;
  }
  /** New commits: the last few strike one by one, those before them together. */
  function strike(l: Event[]): void {
    const fresh = (e: Event[], text: string): Strike => ({ key: e.at(-1)!.tool, text, ns: e.map((x) => x.n), t: 0, done: false, damage: 0, foe: foeAt(game.m), beaten: false });
    const early = l.slice(0, Math.max(0, l.length - REPLAY)), by = new Map<string, Event[]>(); for (const e of early) by.set(e.tool, [...(by.get(e.tool) ?? []), e]);
    strikes.push(...[...by.values()].sort((a, b) => a.at(-1)!.n - b.at(-1)!.n).map((e) => fresh(e, e.length > 1 ? `${e.length} commits` : e[0]!.text ?? '')), ...l.slice(early.length).map((e) => fresh([e], e.text ?? '')));
  }
  function next(late: number): void {
    const p = fighters(); if (!p.length) { turn = null; return; }
    const again = turn && turn.k + 1 < turn.of ? p.find((x) => x.key === turn!.key) : undefined, k = again ? turn!.k + 1 : 0;
    const t = again ?? p[order++ % p.length]!, foe = foeAt(game.m), w = worn(t.key), f = attacking(w, inspired(t.key));
    const sneaks = !k && has(w, 'sneak') && !!struck && struck !== t.key, slot = roundLength(p.length) / p.length / f.strikes;
    const cleaving = has(w, 'cleave') && game.hp < foe.hp / 2;
    turn = { ...attack(w, game.train, foe.ac, effort(t) * power(t.key) * f.part * (cleaving ? 1 + CLEAVE_GAIN : 1), Math.random, { ...f.mods, extra: sneaks ? SNEAK_DICE : 0 }), key: t.key, t: late, done: false, ac: foe.ac, effort: effort(t), power: power(t.key), rolling: Math.min(ROLLING, slot * 0.6), k, of: f.strikes, stance: stanceOf(w)?.name ?? '', cleaving };
  }
  function step(dt: number): void {
    clock += dt; for (const f of floats) f.t -= dt; floats = floats.filter((f) => f.t > 0);
    if (strikeStep(dt)) return; // Everybody stops to look
    if (turn && !fighters().some((t) => t.key === turn!.key)) turn = null;
    if (!turn) next(0); if (!turn) return;
    turn.t += dt;
    for (let n = 0; n < 20 && turn; n++) {
      if (!turn.done && turn.t >= turn.rolling) land();
      const length = roundLength(fighters().length) / fighters().length / turn.of; if (turn.t < length) break;
      next(turn.t - length);
    }
  }

  // ---- drawing ----
  const rect = (x: number, y: number, w: number, h: number, c: string): void => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
  const put = (img: HTMLCanvasElement, x: number, y: number, s: number): void => { g.drawImage(img, Math.round(x - (img.width * s) / 2), y - img.height * s, img.width * s, img.height * s); };
  const write = (text: string, x: number, y: number, c: string, size = 11): void => { g.font = `bold ${size}px Consolas, monospace`; g.textAlign = 'center'; g.fillStyle = INKLINE; g.fillText(text, x + 1, y + 1); g.fillStyle = c; g.fillText(text, x, y); };
  function scene(zone: number): void {
    const [sky, far, near, ground] = ZONES[zone]!;
    const low = small ? 0.55 : 1, moon = small ? 13 : 22, F = FLOOR; // The strip has little sky, so its hills are lower
    rect(0, 0, W, H, sky); for (let i = 0; i < W / 10.7; i++) rect((i * i * 41 + i * 97) % W, (i * 53) % Math.round(F * 0.65), 1, 1, i % 9 === Math.floor(clock * 3) % 9 ? '#fff' : '#8a84b8');
    const mx = small ? W * 0.66 : W - 80; ell(g, mx, small ? 24 : 50, moon, moon, zone === 3 ? '#ff9a5a' : '#f6ecc4'); ell(g, mx - (small ? 4 : 8), small ? 20 : 44, moon / 4.4, moon / 5.5, 'rgba(0,0,0,.08)');
    for (let i = 0; i < W / 80; i++) ell(g, i * 100, F, 80, (60 + ((i * 37) % 40)) * low, far);
    for (let i = 0; i < W / 72; i++) {
      const x = (i * 86 + 20) % W, h = (60 + ((i * 29) % 50)) * (small ? 0.75 : 1);
      if (zone === 0) { for (let j = 0; j < 4; j++) for (let k = 0; k < 14; k++) rect(x - k * (1 + j * 0.4), F - h + j * 16 + k, k * (2 + j * 0.8) + 2, 1, near); rect(x - 2, F - 18, 6, 24, '#4a382c'); }
      else if (zone === 1) { for (let k = 0; k < h * 0.6; k++) rect(x - k / 6, F - h * 0.6 + k, k / 3 + 2, 1, i % 2 ? '#6fd8e8' : '#b98bff'); }
      else if (zone === 2) { ell(g, x, F - 10, 11, 12, near); rect(x - 11, F - 10, 23, 16, near); rect(x - 2, F - 16, 4, 14, far); rect(x - 6, F - 12, 12, 3, far); }
      else { for (let k = 0; k < h; k++) rect(x - k * 0.7, F - h + k, k * 1.4 + 4, 1, near); rect(x - 2, F - h - 2, 8, 6, '#ffb02e'); }
    }
    rect(0, F, W, H - F, ground); rect(0, F, W, 5, zone === 0 ? '#6cc256' : far); for (let i = 0; i < W / 4.6; i++) rect((i * i * 31 + i * 83) % W, F + 8 + ((i * 47) % (H - F - 8)), 3, 2, 'rgba(0,0,0,.18)');
  }
  function paint(): void {
    const s = strikes[0], foe = s && s.t < GONE ? s.foe : foeAt(game.m), sizeOf = (boss: boolean): number => (boss ? 4 : 3) - (small ? (H < 200 && boss ? 2 : 1) : 0), size = sizeOf(foe.boss), frame = Math.floor(clock * 2.5) % 2, fighting = onField(), zone = Math.floor((s && s.t < GONE && s.beaten ? game.m - 1 : game.m) / 6) % ZONES.length;
    const striker = s && tools.find((t) => t.key === s.key), at = s ? spot(s.key) : null;
    const look: Look | null = s && at ? { t: s.t, from: [at[0], at[1] - 62], to: [FX, FY - 6], tall: 43 * sizeOf(s.foe.boss), w: W, h: H, small, calm, text: s.text, damage: `-${fmt(s.damage)}` } : null;
    scene(zone); if (look) dim(g, look); stage.style.background = look ? `color-mix(in srgb, ${DARK} ${Math.round(100 * dimmed(look.t))}%, ${ZONES[zone]![0]})` : ZONES[zone]![0];
    g.save(); if (s && s.t > LAND && s.t < LAND + 0.4 && !calm) g.translate(Math.round(Math.sin(clock * 95) * 14 * (LAND + 0.4 - s.t)), Math.round(Math.cos(clock * 80) * 10 * (LAND + 0.4 - s.t)));
    // Some monsters float
    const [wide, tall] = s?.done && s.t < GONE ? squash(s.t, s.beaten) : [1, 1], img = monster(foe.art, frame, size), lift = [1, 7, 12].includes(foe.art) && tall === 1 ? Math.round((small ? -12 : -26) + Math.sin(clock * 3) * (small ? 4 : 8)) : 0;
    ell(g, FX, FY - 6, 20 * size, 4 * size, 'rgba(0,0,0,.3)'); if (s?.beaten && s.t < GONE) g.globalAlpha = Math.min(1, (GONE - s.t) * 4); if (foe.hue) g.filter = `hue-rotate(${foe.hue}deg)`;
    g.drawImage(img, Math.round(FX - (img.width * wide) / 2), Math.round(FY + lift - img.height * tall), Math.round(img.width * wide), Math.round(img.height * tall)); g.filter = 'none'; g.globalAlpha = 1;
    const top = small ? Math.max(18, FY - 43 * size - 12) : foe.boss ? 102 : 108, long = small ? 116 : 200, health = s?.beaten && s.t < GONE ? 0 : Math.min(1, game.hp / foe.hp);
    if (!s || s.t > OVER - 0.1) { rect(FX - long / 2, top, long, small ? 7 : 10, INKLINE); rect(FX - long / 2 + 2, top + 2, (long - 4) * Math.max(0, health), small ? 3 : 6, foe.boss ? '#ff5a4a' : '#4fd79a'); write(small ? `${foe.name} ${Math.ceil(health * 100)}%` : `${foe.name}  ${fmt(Math.max(0, game.hp))} HP · AC ${foe.ac}`, FX, top - 5, '#fff'); }
    else if (s.done) { rect(FX - long / 2, FY + 6, long, 7, INKLINE); rect(FX - long / 2 + 2, FY + 8, (long - 4) * Math.max(0, health), 3, foe.boss ? '#ff5a4a' : '#4fd79a'); }
    if (s && at && striker && !fighting.includes(striker)) { ell(g, at[0], at[1], 20, 5, 'rgba(0,0,0,.3)'); g.globalAlpha = Math.min(1, s.t * 4, (OVER - s.t) * 3); put(hero(striker.look, worn(s.key), 'plain', s.t < 0.7), at[0] + 9, Math.round(at[1] - 2 - jump(s.t)), 1); write(striker.name.slice(0, 14), at[0], at[1] + 15, '#fff', 10); g.globalAlpha = 1; }
    for (const t of [...fighting].sort((a, b) => spot(a.key)[1] - spot(b.key)[1])) {
      const [x, y] = spot(t.key), its = s?.key === t.key ? s : undefined, mine = !s && turn?.key === t.key, swung = its ? its.t < 0.7 || (its.t > LAND && its.t < LAND + 0.5) : !!mine && turn!.done && turn!.t < turn!.rolling + 0.45, weapon = worn(t.key).w, lunge = swung && !its && weapon !== 4 && weapon !== 6 ? 34 : 0, is = mood(t.key), asleep = is === 'sleeps';
      ell(g, x, y, 20, 5, 'rgba(0,0,0,.3)'); if (t.key === selected) ell(g, x, y + 1, 26, 7, 'rgba(255,211,107,.55)');
      const hot = rallied(t.key); if (hot) for (let k = 0; k < 14; k++) { const h = (clock * 60 + k * 17) % 58; rect(x - 28 + k * 4.2, y - h, 4, 6, h < 22 ? '#ffd36b' : h < 42 ? '#ff9a3c' : '#e0563f'); }
      put(hero(t.look, worn(t.key), its ? 'plain' : t.needs ? 'needs' : is === 'works' ? 'plain' : asleep ? 'rest' : 'tired', swung), x + lunge + 9, Math.round(asleep ? y + 2 + Math.sin(clock + x) : y - 2 + Math.sin(clock * (is === 'hangs' ? 1.5 : 3) + x) * 3 - (its ? jump(its.t) : 0)), 1);
      if (hot) write('RALLY ×2', x, y - (small ? 78 : 98), '#ffb04a', small ? 11 : 13);
      if (asleep) for (let k = 0; k < 3; k++) { const a = (clock * 0.4 + k / 3 + x / 50) % 1; g.globalAlpha = 1 - a; write('z', x + 20 + a * 14 + Math.sin(a * 9) * 2, y - 62 - a * 30, '#d5dcff', 9 + Math.round(a * 5)); g.globalAlpha = 1; }
      if (mine && !small) { const yy = y - 92 + Math.sin(clock * 6) * 3; for (let j = 0; j < 8; j++) rect(x - 8 + j, yy + j, 17 - j * 2, 1, '#ffd36b'); }
      if (t.needs) { rect(x + 22, y - 82, 14, 18, '#ff9a4a'); write('!', x + 29, y - 68, '#fff', 14); }
      // its open sessions: green works, amber waits for you, grey rests
      if (!small) t.sessions.filter((s) => s.live).slice(0, 3).forEach((s, k) => {
        const c = runs(s.state) ? ['rgba(79,215,154,.35)', '#d5ffe9'] : s.state === 'needs' ? ['rgba(255,176,46,.35)', '#ffe0a8'] : ['rgba(160,168,200,.25)', '#9aa2c0'], wx = x - 34 + k * 34 * (k === 2 ? 0 : 2), wy = y - (k === 2 ? 92 : 66) + Math.sin(clock * 2 + k * 2 + x) * 4;
        ell(g, wx, wy, 7, 7, c[0]!); ell(g, wx, wy, 4, 4, c[1]!); rect(wx - 2, wy - 1, 1, 2, INKLINE); rect(wx + 1, wy - 1, 1, 2, INKLINE);
      });
      const { level: n, xp: have, next: need } = levelOf(xp[t.key] ?? 0), label = `${t.name.slice(0, 14)} Lv${n}${toPick(worn(t.key), n) ? ' ★' : ''}`;
      g.font = 'bold 10px Consolas, monospace'; const wide = g.measureText(label).width + 8; rect(x - wide / 2, y + 5, wide, 13, INKLINE); write(label, x, y + 15, '#fff', 10);
      rect(x - 24, y + 19, 48, 3, INKLINE); rect(x - 24, y + 19, (48 * have) / need, 3, '#4fd79a');
      // how long a rally lasts, or how long an answer still counts as a quick one
      const left = hot ? (game.rally![t.key]! - Date.now()) / RALLY : Math.max(0, ...t.sessions.filter((v) => v.live && v.state === 'needs').map((v) => 1 - (Date.now() - waitsSince(v)) / QUICK));
      if (left > 0) { rect(x - 25, y - (small ? 74 : 94), 50, 5, INKLINE); rect(x - 24, y - (small ? 73 : 93), 48 * Math.min(1, left), 3, hot ? '#ffb04a' : '#ff9a4a'); }
    }
    const up = fighting.filter((t) => mood(t.key) === 'hangs').length; if (up && !small && !s) write(`Nobody is awake. ${up === 1 ? 'One ghost barely hangs' : 'Two ghosts barely hang'} on.`, 200, 150, '#fff', 13);
    if (!fighting.length && !s) write(small ? 'No session is open' : 'No ghost yet. Start a Claude Code session in any folder.', small ? (FX - 60) / 2 : 320, small ? FY - 30 : 190, '#fff', small ? 11 : 14);
    if (!s && turn?.done && turn.crit && turn.t < turn.rolling + 0.9) {
      if (turn.t < turn.rolling + 0.15) rect(0, 0, W, H, 'rgba(255,230,140,.35)');
      for (let k = 0; k < 12; k++) { const a = (k * Math.PI) / 6 + clock * 2; for (let r = small ? 26 : 46; r < (small ? 62 : 100); r += 7) rect(FX + Math.cos(a) * r - 2, (small ? FY - 40 : 240) + Math.sin(a) * r * 0.7 - 2, r < 80 ? 5 : 3, r < 80 ? 5 : 3, k % 2 ? '#ffd36b' : '#fff3c4'); }
      write('CRITICAL!', FX, small ? FY - 62 : 168, '#ffd36b', small ? 17 : 30);
    }
    if (game.dice && !small && !s) drawDie();
    for (const f of floats) write(f.text, f.x, f.y - (1.4 - f.t) * 16, f.c);
    if (look) drawStrike(g, look);
    if (small && !s) { g.font = 'bold 11px Consolas, monospace'; const text = `${fmt(game.money)} gold`; write(text, 8 + g.measureText(text).width / 2, 15, '#ffd36b'); }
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
    g.font = 'bold 11px Consolas, monospace'; const wide = g.measureText(label).width + 10; rect(x - wide / 2, y - R - 18, wide, 14, INKLINE); write(label, x, y - R - 8, `rgb(${tint.join()})`);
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
  function character(t: Tool): HTMLElement {
    const key = t.key, { level: n, xp: have, next: need } = levelOf(xp[key] ?? 0), w = worn(key), forged = w.f ?? 0; shelf = [];
    const spend = (cost: number, get: () => void): void => { if (game.money < cost) return; game.money -= cost; get(); dirty = true; void persist(true); o.changed(); };
    const soon = (cost: number): string => { const a = rate(); return game.money < cost && a > 0 ? ` · in about ${wait((cost - game.money) / (a * GOLD_PER_DAMAGE))}` : ''; };
    /** A line that sells something: what it is, and its price. `no` says why it cannot be had yet. */
    const offer = (k: string, title: string, about: string, cost: number, no: string, get: () => void): HTMLElement => {
      const a = el('small'), b = button(`${fmt(cost)} gold`, () => { if (!no) spend(cost, get); }); b.dataset.k = `buy ${k}`; b.ariaLabel = `${title}, ${fmt(cost)} gold`;
      shelf.push(() => { a.textContent = about + (no ? ` · ${no}` : soon(cost)); b.disabled = !!no || game.money < cost; }); return el('div', 'offer', el('span', '', el('b', '', title), a), b);
    };
    const what = (slot: Slot, i: number): string => (slot === 'w' ? `${dice(DICE[i]!, AIM[i]!)} damage, +${AIM[i]} to hit (${Math.round(chance(i, foeAt(game.m).ac) * 100)}%)` : `+${WEAR[i]} damage`);
    const rows = SLOTS.map(([slot, title, names, costs]) => {
      const own = w.own[slot], on = w[slot], at = seen[slot] && seen[slot]! > own ? seen[slot]! : own + 1;
      const tiles = names.map((label, k) => {
        const i = k + 1, img = new Image(), b = button('', () => { if (i > own) { seen[slot] = i; } else { w[slot] = i; dirty = true; void persist(true); } o.changed(); }, i === on ? 'tile on' : i <= own ? 'tile' : i === at ? 'tile at' : 'tile no');
        img.src = piece(slot, i); img.alt = ''; b.append(img); b.dataset.k = `${slot}${i}`; b.title = `${label}: ${what(slot, i)}`; b.ariaLabel = `${label}, ${i === on ? 'worn' : i <= own ? 'bought, wear it' : 'not bought, see its price'}`; if (i <= own) b.setAttribute('aria-pressed', String(i === on)); return b;
      });
      const name = names[at - 1], none = { w: 'Bare hands', h: 'No hat', a: 'No armor' }[slot];
      return el('section', '', el('h3', '', title), el('b', '', on ? names[on - 1]! + (slot === 'w' && forged ? ` +${forged}` : '') : none), el('small', '', on || slot === 'w' ? what(slot, on) : 'Nothing worn yet'), el('div', 'tiles', ...tiles),
        ...(name ? [offer(slot, name, what(slot, at), costs[at - 1]!, n < NEED[at]! ? `needs level\u00a0${NEED[at]}` : '', () => { w.own[slot] = w[slot] = at; delete seen[slot]; o.say(`${t.name} got ${name}`); })] : []),
        ...(slot === 'w' && own ? [offer('forge', 'Forge the weapon', `every step ${times(FORGE_GAIN)} damage, without end`, forgeCost(forged), !on ? 'hold a weapon first' : canForge(own, n) ? '' : `first buy ${names[own]}`, () => { w.f = forged + 1; o.say(`${t.name}: ${names[on - 1]} is now +${w.f}`); })] : []));
    });
    const doll = new Image(), bar = el('i'); doll.src = hero(t.look, w).toDataURL(); doll.alt = `${t.name}, wearing ${SLOTS.map(([slot, , names]) => names[w[slot] - 1]).filter(Boolean).join(', ') || 'nothing yet'}`; bar.style.width = `${(100 * have) / need}%`; bar.style.background = colourOf(t.look).a;
    const gold = el('b', 'gold'); shelf.push(() => { gold.textContent = `${fmt(game.money)} gold`; });
    root = el('div', 'character', el('div', 'doll', doll), el('div', 'level', el('b', '', `Level ${n}`), gold), el('span', 'xp', bar), el('small', '', `${have} of ${need} XP to level ${n + 1} · ${n ? `damage ${times(1 + LEVEL_GAIN * n)} from its level` : `each level adds ${LEVEL_GAIN * 100}% damage`}`), el('small', '', 'XP: changed files 1, passed check 3, commit 10'), tree(t, n), ...rows,
      el('section', '', el('h3', '', 'All ghosts together'), game.train >= TRAIN_MOST ? el('small', '', `Party training is complete: every hit +${TRAIN_MOST} damage`) : offer('train', 'Party training', `level ${game.train} of ${TRAIN_MOST}, each gives every hit +1 damage`, trainCost(game.train), '', () => { game.train++; })));
    for (const f of shelf) f(); return root;
  }

  // ---- keeping ----
  /** `mine` when the person did something here: then this page takes the lead. The monster's name is for VS Code's status bar. */
  async function persist(mine = false): Promise<void> {
    if (!loaded || !dirty || (!leads && !mine)) return; dirty = false; if (mine) { leads = true; touched++; }
    const foe = foeAt(game.m), body = JSON.stringify({ me, force: mine, game: { ...game, foe: foe.name, full: foe.hp } });
    try { const r = await fetch('api/ghosts/hunt', { method: 'POST', headers: { 'content-type': 'application/json' }, body, keepalive: true }), a = r.ok ? await r.json() as Answer : null; if (!a?.ok) { dirty = true; if (a) leads = false; } } catch { dirty = true; }
  }
  /** Hidden pages give way to a page that can be seen, and the strip to the full page. */
  const rank = (): number => (document.hidden ? 0 : small ? 1 : 2);
  async function poll(): Promise<void> {
    try {
      const at = touched, a = await (await fetch(`api/ghosts/hunt?me=${me}&rank=${rank()}&after=${shown}`)).json() as Answer;
      if (a.ok) {
        // A page that leads keeps its own game; one that follows, or just took over, has the saved one
        if (at === touched) { if (!loaded || !leads || !a.lead) { game = { ...fresh(), ...a.game }; show.checked = game.dice; if (!loaded) turn = null; loaded = true; dirty = false; } leads = !!a.lead; }
        const before = Object.fromEntries(Object.keys(a.xp ?? {}).map((k) => [k, level(k)])), had = Object.keys(xp).length > 0;
        xp = a.xp ?? {};
        const all = (a.events ?? []).filter((e) => e.n > shown), first = !shown; if (all.length) { shown = all.at(-1)!.n; localStorage.setItem(SHOWN, String(shown)); }
        const commits = all.filter((e) => e.what === 'commit'); strike(commits.filter((e) => !first || e.n > (game.struck ?? 0)));
        for (const e of all) { const t = onField().find((x) => x.key === e.tool); if (t) { const [x, y] = spot(t.key); float(`+${e.xp} XP`, x, y - 96, '#c8ffdf'); } note(name(e.tool), e.title ? `“${e.title}” ${WORK[e.what]}` : `you ${WORK[e.what]}`, `+${e.xp} XP`, 'xp'); }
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
    canvas.width = W = w; canvas.height = H = h; FLOOR = h - 66; FY = h - 24; FX = w - Math.min(150, Math.max(74, Math.round(w * 0.16)));
  }
  if (small) { fit(); new ResizeObserver(fit).observe(canvas); }
  canvas.onclick = (e) => {
    const r = canvas.getBoundingClientRect(), scale = Math.min(r.width / W, r.height / H), x = (e.clientX - r.left - (r.width - W * scale) / 2) / scale, y = (e.clientY - r.top - (r.height - H * scale)) / scale;
    const t = onField().find((n) => { const [a, b] = spot(n.key); return Math.abs(a - x) < 36 && y > b - 70 && y < b + 24; }); if (t) o.pick(t.key);
  };
  document.addEventListener('visibilitychange', () => { if (document.hidden) void persist(); });
  let last = performance.now(), saved = 0, filled = 0;
  window.setInterval(() => {
    const now = performance.now(); let left = Math.min(30, (now - last) / 1000); last = now; // A window in the back is slowed: it catches up
    if (!loaded) { paint(); return; }
    saved += left; filled += left;
    while (left > 0) { step(Math.min(0.25, left)); left -= 0.25; }
    if (saved > 5) { saved = 0; void persist(); }
    if (document.hidden) return;
    paint();
    const a = rate(); gold.textContent = `${fmt(game.money)} gold`;
    info.textContent = a > 0 ? `Monster ${game.m + 1} · beaten in ${wait(game.hp / a)}` : '';
    canvas.setAttribute('aria-label', `${party().map((t) => `${t.name}, level ${level(t.key)}, ${{ works: 'working', waits: 'waiting for you', hangs: 'barely awake', sleeps: 'asleep' }[mood(t.key)]}`).join('; ')} fighting ${foeAt(game.m).name}`);
    if (filled > 1) { filled = 0; fillShelf(); }
  }, 50);
  void poll();

  return {
    take(l: Tool[]): void {
      const old = new Map(tools.flatMap((t) => t.sessions.map((s) => [s.id, s]))), now = Date.now(); tools = l; moods = null;
      for (const t of l) if (loaded && t.sessions.some((s) => { const was = old.get(s.id); return was && quick(was, s, now); })) { game.rally = { ...Object.fromEntries(Object.entries(game.rally ?? {}).filter(([, until]) => until > now)), [t.key]: now + RALLY }; dirty = true; void persist(); note(t.name, 'Rally: you answered quickly', `damage ${times(RALLY_GAIN)} for ${RALLY / 60_000} min`, 'crit'); if (!small) o.say(`${t.name} rallies! Double damage for ${RALLY / 60_000} minutes`); }
    },
    select(key: string): void { if (key !== selected) { seen = {}; looked = ''; } selected = key; },
    /** Says when what `character` shows is out of date. */
    stamp: (key: string): string => `${xp[key] ?? 0}${JSON.stringify([game.gear[key], game.train, seen, looked, fighters().length])}`,
    level,
    /** How many feats a tool's ghost has waiting. */
    toPick: (key: string): number => toPick(game.gear[key] ?? {}, level(key)),
    character,
  };
}
