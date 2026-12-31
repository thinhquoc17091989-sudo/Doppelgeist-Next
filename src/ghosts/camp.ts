/**
 * The camp: your ghosts round the fire, drawn as in the Hunt, and the talks between them. You pick who starts, who it
 * asks and the question (dev/talk.mjs runs it); what each says pops up over its ghost and stands in the chat beside.
 * A click on a ghost opens its own chat there, the same one as in Sessions.
 */
import { $, again, button, el, type Tool } from './common';
import { rail } from './rail';
import { isDay, themeButton } from './theme';
import { words } from './words';
import { colourOf } from './sprite';
import { campfire, roast, walk } from './hunt/finished';
import { village, HOMES } from './hunt/village';
import { classHero, FEET, MID } from './hunt/outfits';
import { armOf, classOf } from './hunt/classes';
import { hero, type Face, type Worn } from './hunt/art';
import { ell, INKLINE } from './hunt/brush';
import { HAZE, scenery } from './hunt/scenery';

type P = [number, number];
type Ask = { rid: string; title?: string; detail?: string; questions?: unknown[] };
type Member = { name: string; session: string; busy: boolean; asks: Ask[] };
type Msg = { at: number; from: string; to: string; text: string; failed?: boolean };
type Talk = { id: string; at: number; question: string; from: string; ask: string[]; state: 'running' | 'done' | 'stopped' | 'failed' | 'elsewhere'; hint: string; messages: Msg[]; members: Record<string, Member> };
type Wear = Partial<Worn> & { cls?: string; arm?: string };
type Camp = { ok: boolean; hint?: string; tools?: Tool[]; wear?: Record<string, Wear>; talks?: Talk[]; claude?: boolean; village?: boolean };

const COLOURS = ['#ffb02e', '#4fd7c4', '#c49bff', '#ff8fa3', '#8ab4ff'], EDGE = '#cbb994';
/** Seats round the fire; who has nothing to do sleeps in the front corners. */
const FIRE = ['left', 'backL', 'backR', 'right', 'frontL', 'frontR'], BEDS = ['sleepL', 'sleepR'];
let tools: Tool[] = [], wear: Record<string, Wear> = {}, talks: Talk[] = [], claude = true, burned = false, loaded = false, trouble = '';
/** 'camp', 'new', or the key of the ghost whose chat is beside. */
let tab = 'camp', picked = '', jump = -1;
const draft = { from: '', ask: new Set<string>(), q: '', memory: true };
const seats = new Map<string, string>(), stands = new Map<string, P>();

const post = async (path: string, body: object): Promise<{ ok: boolean; hint?: string; id?: string }> => {
  try { return await (await fetch(path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })).json() as { ok: boolean; hint?: string; id?: string }; } catch { return { ok: false, hint: 'Doppelgeist is not running any more. Open it again from VS Code.' }; }
};
const say = (text: string): void => { const t = $('toast'); t.textContent = text; t.hidden = !text; window.clearTimeout(Number(t.dataset.timer)); if (text) t.dataset.timer = String(window.setTimeout(() => { t.hidden = true; }, 6000)); };

// ---- who is where ----
const toolOf = (key: string): Tool | undefined => tools.find((t) => t.key === key);
/** The talk in view: the one picked, or else the latest. */
const shown = (): Talk | undefined => talks.find((t) => t.id === picked) ?? talks.at(-1);
const colour = (t: Talk): string => COLOURS[talks.indexOf(t) % COLOURS.length]!;
/** The talks that are at the fire: those that run, and the one in view. */
const lit = (): Talk[] => { const s = shown(); return talks.filter((t) => t.state === 'running' || t === s); };
const talkOf = (key: string): Talk | undefined => [...lit()].sort((a, b) => Number(b === shown()) - Number(a === shown())).find((t) => key in t.members);
const nameIn = (t: Talk, key: string): string => (key === 'you' ? 'You' : t.members[key]?.name ?? toolOf(key)?.name ?? 'A ghost');
const asksOf = (key: string): Ask[] => talks.flatMap((t) => t.members[key]?.asks ?? []);
const busy = (key: string): boolean => talks.some((t) => t.state === 'running' && !!t.members[key]?.busy);
const awake = (key: string): boolean => !!toolOf(key)?.sessions.some((s) => s.live) || talks.some((t) => t.state === 'running' && key in t.members);
const lastUsed = (t: Tool): number => Math.max(0, ...t.sessions.map((s) => s.last || s.since));
/** Up to eight have a place: those in a talk first, then those awake, then the latest to work. */
function atCamp(): Tool[] {
  const rank = (t: Tool): number => { const talk = talkOf(t.key); return talk ? 3 - Number(talk !== shown()) : awake(t.key) ? 1 : 0; };
  return tools.filter((t) => !t.hidden).sort((a, b) => rank(b) - rank(a) || lastUsed(b) - lastUsed(a) || a.name.localeCompare(b.name)).slice(0, FIRE.length + BEDS.length);
}
/** Who had a seat keeps it while nothing about it changes; a talk's own sit beside each other, the one who leads on the left. */
function seat(): void {
  const here = atCamp(), talk = shown(), order = talk ? [talk.from, ...talk.ask].filter((k) => here.some((t) => t.key === k)) : [], taken = new Set<string>(), want = new Map<string, string>();
  const give = (key: string, from: string[]): void => { const free = from.find((s) => !taken.has(s)); if (free) { want.set(key, free); taken.add(free); } };
  for (const key of order) give(key, FIRE);
  const rest = here.map((t) => t.key).filter((k) => !want.has(k)), isUp = (k: string): boolean => !!talkOf(k) || awake(k);
  for (const key of rest) { const was = seats.get(key); if (was && !taken.has(was) && BEDS.includes(was) !== isUp(key)) { want.set(key, was); taken.add(was); } }
  for (const key of rest) if (!want.has(key)) give(key, isUp(key) ? [...FIRE.slice(4), ...FIRE.slice(0, 4), ...BEDS] : [...BEDS, ...FIRE.slice(4), ...FIRE.slice(0, 4)]);
  seats.clear(); for (const [k, v] of want) seats.set(k, v);
}

// ---- how a ghost looks ----
const figure = (t: Tool, face: Face, clock: number): { img: HTMLCanvasElement; dx: number; dy: number } => {
  const w = wear[t.key] ?? {}, gear = { w: w.w ?? 0, h: w.h ?? 0, a: w.a ?? 0 }, cls = classOf(w.cls);
  if (!cls) { const img = hero(t.look, gear, face); return { img, dx: img.width / 2 - 9, dy: img.height }; }
  return { img: classHero(t.look, cls.key, armOf(cls, w.arm), gear, face, -1, clock), dx: MID, dy: 16 + FEET };
};
/** A ghost's head and shoulders, for the lists and the chat. */
function portraitOf(t: Tool | undefined, face: Face = 'plain'): HTMLCanvasElement {
  const c = el('canvas', 'face') as HTMLCanvasElement; c.width = c.height = 66; if (!t) return c;
  const f = figure(t, face, 0), x = c.getContext('2d')!; x.imageSmoothingEnabled = false; const classed = !!classOf(wear[t.key]?.cls);
  x.drawImage(f.img, classed ? MID - 33 : 24, classed ? FEET - 60 : 30, 66, 66, 0, 0, 66, 66); return c;
}
function flame(): HTMLCanvasElement { const c = el('canvas', 'face') as HTMLCanvasElement; c.width = c.height = 66; campfire(c.getContext('2d')!, 33, 52, 1, 1.3); return c; }

// ---- the camp ----
const stage = $('stage'), canvas = $<HTMLCanvasElement>('camp'), pops = $('pops'), g = canvas.getContext('2d')!;
let W = 520, H = 440, FLOOR = 190, k = 1.5, CX = 260, CY = 300, RX = 180, RY = 60, clock = 0, hover = '';
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const place = scenery();
const SEAT: Record<string, () => P> = {
  left: () => [CX - RX, CY - RY * 0.25], right: () => [CX + RX, CY - RY * 0.25], backL: () => [CX - RX * 0.48, CY - RY], backR: () => [CX + RX * 0.48, CY - RY],
  frontL: () => [CX - RX * 0.48, CY + RY * 1.2], frontR: () => [CX + RX * 0.48, CY + RY * 1.2], sleepL: () => [CX - RX * 1.12, CY + RY * 1.35], sleepR: () => [CX + RX * 1.12, CY + RY * 1.35],
};
function fit(): void {
  const r = stage.getBoundingClientRect(); if (!r.width || !r.height) return;
  k = Math.max(1, Math.min(r.width / 500, r.height / 350)); W = Math.ceil(r.width / k); H = Math.ceil(r.height / k);
  canvas.width = W; canvas.height = H; FLOOR = Math.round(H * 0.43); CX = Math.round(W / 2); CY = Math.round(H * 0.69); RX = Math.min(180, W * 0.37); RY = Math.min(70, H * 0.15);
  stands.clear();
}
const rect = (x: number, y: number, w: number, h: number, c: string): void => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
const write = (text: string, x: number, y: number, c: string, size = 10): void => {
  g.font = `bold ${size}px Consolas, monospace`; g.textAlign = 'center';
  if (isDay()) { g.fillStyle = INKLINE; g.fillText(text, x, y); return; } g.fillStyle = INKLINE; g.fillText(text, x + 1, y + 1); g.fillStyle = c; g.fillText(text, x, y);
};
const plate = (x: number, y: number, w: number, h: number): void => { if (!isDay()) return rect(x, y, w, h, INKLINE); rect(x, y, w, h, EDGE); rect(x + 1, y + 1, Math.round(w) - 2, h - 2, HAZE); };
const at = (key: string): P => stands.get(key) ?? SEAT[seats.get(key) ?? 'frontL']!();
/** The one in a talk who speaks: the last to say something, while it runs. */
const speaks = (key: string): boolean => talks.some((t) => t.state === 'running' && t.messages.at(-1)?.from === key);
const chosen = (key: string): boolean => tab === 'new' && (draft.from === key || draft.ask.has(key));

function ghost(t: Tool, dt: number): void {
  const to = SEAT[seats.get(t.key)!]!(), was = stands.get(t.key), now = !was || calm.matches ? to : walk(was, to, dt); stands.set(t.key, now);
  const [x, y] = now, moving = Math.hypot(to[0] - x, to[1] - y) > 1, talk = talkOf(t.key), asleep = !talk && !awake(t.key) && !moving, works = busy(t.key), talking = works || speaks(t.key);
  const face: Face = asleep ? 'rest' : talking && Math.floor(clock * (works ? 3 : 5)) % 2 ? 'needs' : 'plain';
  ell(g, x, y, 20, 5, 'rgba(0,0,0,.3)');
  if (talk && !moving && tab !== 'new') { g.globalAlpha = talk === shown() ? 0.55 + (works ? 0.2 * Math.sin(clock * 5) : 0) : 0.3; ell(g, x, y + 1, 27, 8, colour(talk)); g.globalAlpha = 1; ell(g, x, y + 1, 20, 5, 'rgba(0,0,0,.35)'); }
  if (hover === t.key || tab === t.key) ell(g, x, y + 1, 26, 7, 'rgba(255,211,107,.55)');
  if (chosen(t.key)) { g.globalAlpha = 0.85; ell(g, x, y + 1, 31, 9, draft.from === t.key ? '#ffd36b' : '#ffffff'); g.globalAlpha = 1; ell(g, x, y + 1, 22, 5, 'rgba(0,0,0,.4)'); }
  const py = Math.round(asleep ? y + 2 + Math.sin(clock + x) : y - 2 + Math.sin(clock * 3 + x) * (talking ? 4 : 2)), f = figure(t, face, clock);
  g.save(); if (x > CX + 10 && !asleep) { g.translate(2 * Math.round(x), 0); g.scale(-1, 1); } g.drawImage(f.img, Math.round(x - f.dx), Math.round(py - f.dy)); g.restore();
  if (!talk && !asleep && !moving) roast(g, x, y, [CX, CY]);
  if (asleep) for (let i = 0; i < 3; i++) { const a = (clock * 0.4 + i / 3 + x / 50) % 1; g.globalAlpha = 1 - a; write('z', x + 20 + a * 14 + Math.sin(a * 9) * 2, y - 62 - a * 30, '#d5dcff', 9 + Math.round(a * 5)); g.globalAlpha = 1; }
  if (asksOf(t.key).length || t.needs > 0) { const up = Math.round(Math.sin(clock * 5) * 2); rect(x + 21, y - 84 + up, 18, 22, INKLINE); rect(x + 23, y - 82 + up, 14, 18, '#ff9a4a'); write('!', x + 30, y - 68 + up, '#fff', 14); }
}
function names(here: Tool[]): void {
  for (const t of here) {
    const [x, y] = at(t.key), label = t.name.slice(0, 16); g.font = 'bold 10px Consolas, monospace'; const wide = g.measureText(label).width + 8; plate(x - wide / 2, y + 5, wide, 14); write(label, x, y + 15.5, '#fff');
    if (chosen(t.key)) { const said = draft.from === t.key ? 'STARTS' : 'ASKED', w = said.length * 6 + 8; plate(x - w / 2, y + 21, w, 13); write(said, x, y + 31, draft.from === t.key ? '#ffd36b' : '#fff'); }
  }
}
/** Sparks that fly from the one who leads to each it waits for. */
function sparks(): void {
  if (tab === 'new') return;
  for (const t of talks) {
    if (t.state !== 'running' || !stands.has(t.from)) continue;
    for (const key of t.ask) {
      if (!t.members[key]?.busy || !stands.has(key)) continue;
      const a = at(t.from), b = at(key), p0: P = [a[0], a[1] - 26], p1: P = [b[0], b[1] - 26], hx = (p0[0] + p1[0]) / 2, hy = (p0[1] + p1[1]) / 2, mid: P = [hx + (CX - hx) * 0.75, hy + (CY - 40 - hy) * 0.9], c = colour(t);
      const on = (q: number): P => [(1 - q) ** 2 * p0[0] + 2 * (1 - q) * q * mid[0] + q * q * p1[0], (1 - q) ** 2 * p0[1] + 2 * (1 - q) * q * mid[1] + q * q * p1[1]];
      for (let i = 3; i < 23; i++) { const [x, y] = on(i / 25); g.globalAlpha = 0.8; rect(x - 2, y - 2, 4, 4, INKLINE); rect(x - 1, y - 1, 2, 2, c); }
      for (let i = 0; i < 4; i++) { const [x, y] = on(0.1 + 0.8 * ((clock * 0.45 + i / 4) % 1)); g.globalAlpha = 0.35; ell(g, x, y, 8, 8, c); g.globalAlpha = 1; rect(x - 4, y - 4, 8, 8, INKLINE); rect(x - 3, y - 3, 6, 6, c); rect(x - 1, y - 1, 2, 2, '#fff'); }
      g.globalAlpha = 1;
    }
  }
}
function paint(dt: number): void {
  const zone = Number(document.documentElement.dataset.place) || 0;
  g.imageSmoothingEnabled = false; place(g, zone, isDay(), { wide: W, deep: H, ox: 0, oy: 0, floor: FLOOR, w: W, small: false }, clock, () => undefined);
  const stood = burned ? Number(localStorage.getItem('doppelgeist.hunt.houses')) || 0 : -1; if (stood >= 0 && (zone === 0 || stood < HOMES.length)) village(g, FLOOR, HOMES.map((_, i) => Number(i < stood)), clock);
  const here = atCamp().filter((t) => seats.has(t.key)).sort((a, b) => at(a.key)[1] - at(b.key)[1]);
  for (const t of here.filter((x) => at(x.key)[1] <= CY + 8)) ghost(t, dt);
  campfire(g, CX, CY, 1.8, clock);
  for (const t of here.filter((x) => at(x.key)[1] > CY + 8)) ghost(t, dt);
  sparks(); names(here); over();
}

// ---- what pops up over the ghosts ----
const bubbles = new Map<string, { el: HTMLButtonElement; at: number; key: string }>();
const plain = (s: string): string => s.replace(/```[\s\S]*?```/g, ' … ').replace(/[*_`#>]+/g, '').replace(/\s+/g, ' ').trim();
function pop(): void {
  const want = new Map<string, [Talk, Msg, number]>();
  if (tab !== 'new') for (const t of lit()) { const i = t.messages.length - 1, m = t.messages[i]; if (m) want.set(t.id, [t, m, i]); }
  for (const [id, b] of bubbles) if (want.get(id)?.[1].at !== b.at) { b.el.remove(); bubbles.delete(id); }
  for (const [id, [t, m, i]] of want) {
    if (bubbles.has(id)) continue;
    const b = button('', () => { picked = t.id; tab = 'camp'; jump = i; draw(); }, 'pop'); b.style.setProperty('--t', colour(t)); b.title = 'Read it in the chat';
    b.append(el('small', '', m.from === 'you' ? 'You' : `${nameIn(t, m.from)} → ${m.to ? nameIn(t, m.to) : 'all'}`), el('span', '', plain(m.text).slice(0, 180)));
    pops.append(b); bubbles.set(id, { el: b, at: m.at, key: m.from });
  }
}
/** Each bubble stands over its speaker; one that would cover another moves up. */
function over(): void {
  const wide = stage.clientWidth, placed: { x: number; y: number; w: number; h: number }[] = [];
  for (const b of bubbles.values()) {
    const [x, y] = b.key === 'you' || !stands.has(b.key) ? [CX, CY + 20] : at(b.key), w = b.el.offsetWidth, h = b.el.offsetHeight, px = x * k, left = Math.max(8, Math.min(wide - w - 8, px - w / 2));
    let top = Math.max(56, (y - 90) * k - h - 6);
    for (const o of placed) if (left < o.x + o.w && o.x < left + w && top < o.y + o.h && o.y < top + h) top = Math.max(56, o.y - h - 8);
    placed.push({ x: left, y: top, w, h });
    b.el.style.left = `${left}px`; b.el.style.top = `${top}px`; b.el.style.setProperty('--tail', `${Math.max(14, Math.min(w - 14, px - left))}px`);
  }
}
const under = (e: MouseEvent): Tool | undefined => { const r = canvas.getBoundingClientRect(), x = (e.clientX - r.left) / k, y = (e.clientY - r.top) / k; return atCamp().filter((t) => stands.has(t.key)).sort((a, b) => at(b.key)[1] - at(a.key)[1]).find((t) => Math.abs(x - at(t.key)[0]) < 28 && y > at(t.key)[1] - 72 && y < at(t.key)[1] + 20); };
canvas.onmousemove = (e) => { hover = under(e)?.key ?? ''; canvas.style.cursor = hover ? 'pointer' : 'default'; };
canvas.onclick = (e) => { const t = under(e); if (!t) return; if (tab === 'new') return choose(t.key); tab = t.key; draw(); };

// ---- the side ----
/** The first click on a ghost picks who starts, the next ones who it asks. */
function choose(key: string): void { if (!draft.from) { draft.from = key; draft.ask.delete(key); } else if (draft.from === key) draft.from = ''; else if (!draft.ask.delete(key) && draft.ask.size < 4) draft.ask.add(key); draw(); }
function compose(from = ''): void { draft.from = from; draft.ask.clear(); draft.q = ''; tab = 'new'; draw(); }
function chips(): void {
  const s = shown(), recent = talks.filter((t) => t.state === 'running' || talks.indexOf(t) >= talks.length - 3);
  again($('topics'), [recent.map((t) => [t.id, t.state, t.question]), s?.id, tab], () => [...recent.map((t) => {
    const b = button('', () => { picked = t.id; tab = 'camp'; draw(); }, `${t === s ? 'on' : ''}${t.state === 'running' ? '' : ' off'}`); b.style.setProperty('--t', colour(t)); b.dataset.k = t.id; b.title = t.question;
    b.append(el('b', '', t.question), el('small', '', `${[t.from, ...t.ask].map((key) => nameIn(t, key)).join(' · ')}${t.state === 'running' ? '' : ` · ${t.state === 'done' ? 'finished' : t.state === 'elsewhere' ? 'in another window' : t.state}`}`)); return b;
  }), button('+ New talk', () => compose(), 'new')]);
}
function switcher(): void {
  const list = [...tools.filter((t) => !t.hidden)].sort((a, b) => Number(!!talkOf(b.key)) - Number(!!talkOf(a.key)) || Number(awake(b.key)) - Number(awake(a.key)) || lastUsed(b) - lastUsed(a));
  again($('switch'), [tab, list.map((t) => [t.key, t.name, t.look, wear[t.key], awake(t.key), asksOf(t.key).length || t.needs, talkOf(t.key)?.id])], () => {
    const one = (key: string, name: string, pic: HTMLElement, cls = ''): HTMLButtonElement => { const b = button('', () => { tab = key; draw(); }, `who${tab === key ? ' on' : ''}${cls}`); b.dataset.k = key; b.title = name; b.append(pic, el('span', '', name)); return b; };
    return [one('camp', 'Camp', flame()), ...list.map((t) => {
      const b = one(t.key, t.name, portraitOf(t, awake(t.key) ? 'plain' : 'rest'), awake(t.key) ? '' : ' dim'), talk = talkOf(t.key);
      if (asksOf(t.key).length || t.needs) b.append(el('i', 'bang', '!')); else if (talk) { const d = el('i', 'dot'); d.style.background = colour(talk); b.append(d); }
      return b;
    })];
  });
}
async function act(path: string, body: object): Promise<boolean> { const r = await post(path, body); if (!r.ok) say(r.hint ?? 'That did not work.'); await load(); return r.ok; }
/** One thing said in a talk. */
function message(t: Talk, m: Msg): HTMLElement {
  const d = el('div', `msg${m.from === 'you' ? ' you' : ''}${m.failed ? ' failed' : ''}`); d.style.setProperty('--t', colour(t));
  if (m.from !== 'you') d.append(portraitOf(toolOf(m.from)));
  d.append(el('div', 'body', el('small', '', m.from === 'you' ? 'You' : `${nameIn(t, m.from)} → ${m.to ? nameIn(t, m.to) : 'all'}`), words(m.text))); return d;
}
/** What a session in the talk asks you before it goes on. */
function request(t: Talk, key: string, a: Ask): HTMLElement {
  const m = t.members[key]!, box = el('div', 'request'); box.append(el('b', '', `${m.name} asks you`), el('p', '', a.title ?? 'It has a question.'));
  if (a.detail) box.append(el('pre', '', a.detail));
  const answer = (allow: boolean): void => void act('api/ghosts/decide', { id: m.session, rid: a.rid, allow });
  box.append(el('div', 'row', ...(a.questions ? [button('Answer in its chat', () => { tab = key; draw(); }, 'main')] : [button('Allow', () => answer(true), 'main'), button('Not now', () => answer(false))])));
  return box;
}
function thread(): void {
  const t = shown(), head = $('head'), feed = $('feed');
  if (!t) {
    again(head, ['none'], () => [el('div', '', el('b', '', 'The camp'), el('span', '', 'No talk yet'))]);
    again(feed, ['none', claude, loaded], () => [el('div', 'empty', el('p', '', !loaded ? 'Loading…' : claude ? 'Your ghosts can talk together. Pick one to start, the ones it should ask, and your question.' : 'Talks need Claude Code. Install its VS Code extension first.'), ...(loaded && claude ? [button('Start a talk', () => compose(), 'main')] : []))]);
    return;
  }
  const running = t.state === 'running';
  again(head, [t.id, t.state, t.question, t.hint], () => [el('div', '', el('b', '', t.question), el('span', '', `${running ? 'Talking' : t.state === 'done' ? 'Finished' : t.state === 'failed' ? 'It stopped' : t.state === 'elsewhere' ? 'Runs in another window' : 'Stopped'} · ${1 + t.ask.length} ghosts`)),
    running ? button('Stop', () => void act('api/ghosts/talk', { action: 'stop', id: t.id })) : t.state === 'elsewhere' ? el('span') : button('Remove', () => { picked = ''; void act('api/ghosts/talk', { action: 'remove', id: t.id }); })]);
  const asks = [t.from, ...t.ask].flatMap((key) => (t.members[key]?.asks ?? []).map((a) => [key, a] as const)), at_ = feed.scrollHeight - feed.scrollTop - feed.clientHeight < 80, was = feed.dataset.talk;
  const thinks = running ? [t.from, ...t.ask].filter((key) => t.members[key]?.busy && !t.members[key]!.asks.length).map((key) => nameIn(t, key)) : [];
  const is = [t.id, t.messages.length, t.state, t.hint, asks.map(([key, a]) => [key, a.rid]), thinks, tools.map((x) => [x.look, wear[x.key]])];
  again(feed, is, () => [...t.messages.map((m) => message(t, m)), ...asks.map(([key, a]) => request(t, key, a)),
    ...(thinks.length ? [el('div', 'thinks', `${thinks.join(' and ')} ${thinks.length > 1 ? 'are' : 'is'} at work…`)] : []), ...(t.hint ? [el('div', 'thinks', t.hint)] : [])]);
  const mark = jump >= 0 ? feed.querySelectorAll<HTMLElement>('.msg')[jump] : undefined;
  if (mark) { jump = -1; mark.classList.add('marked'); mark.scrollIntoView({ block: 'center' }); } else if (at_ || was !== t.id) feed.scrollTop = feed.scrollHeight;
  feed.dataset.talk = t.id;
}
function form(): void {
  const list = tools.filter((t) => !t.hidden);
  again($('head'), ['new'], () => [el('div', '', el('b', '', 'Start a new talk'), el('span', '', 'Pick below, or click ghosts at the camp'))]);
  again($('feed'), ['new', draft.from, [...draft.ask], draft.memory, list.map((t) => [t.key, t.name, t.look, wear[t.key]])], () => {
    const row = (kind: string, on: (t: Tool) => boolean, off: (t: Tool) => boolean, run: (t: Tool) => void): HTMLElement => el('div', 'picks', ...list.map((t) => {
      const b = button('', () => { run(t); draw(); }, on(t) ? 'on' : ''); b.dataset.k = `${kind} ${t.key}`; b.disabled = off(t); b.title = t.folder; b.ariaPressed = String(on(t)); b.append(portraitOf(t, awake(t.key) ? 'plain' : 'rest'), el('span', '', t.name)); return b;
    }));
    const input = el('textarea') as HTMLTextAreaElement, go = button('Start the talk', () => void start(), 'main'), ready = (): boolean => !!draft.from && !!draft.ask.size && !!draft.q.trim();
    input.rows = 3; input.value = draft.q; input.dataset.k = 'q'; input.placeholder = 'For example: How should a ride end when the signal is lost?'; input.oninput = () => { draft.q = input.value; go.disabled = !ready(); }; go.disabled = !ready();
    const memory = el('input') as HTMLInputElement; memory.type = 'checkbox'; memory.checked = draft.memory; memory.dataset.k = 'memory'; memory.onchange = () => { draft.memory = memory.checked; };
    return [el('div', 'step-title', '1 · Who starts?'), row('from', (t) => draft.from === t.key, () => false, (t) => { draft.from = t.key; draft.ask.delete(t.key); }),
      el('div', 'step-title', '2 · Who should it ask? (up to 4)'), row('ask', (t) => draft.ask.has(t.key), (t) => draft.from === t.key || (draft.ask.size >= 4 && !draft.ask.has(t.key)), (t) => { if (!draft.ask.delete(t.key)) draft.ask.add(t.key); }),
      el('div', 'step-title', '3 · About what?'), input,
      el('label', 'check', memory, el('span', '', 'Each brings what it knows: a copy of its latest chat. The chat itself stays as it is.')),
      el('p', 'small', 'Every ghost in a talk uses your usage limit, more with a long chat to copy. What one answers is shown to the one that leads. They ask you before they change a file or run a command.'),
      el('div', 'row', go, button('Cancel', () => { tab = 'camp'; draw(); }))];
  });
}
let starting = false;
async function start(): Promise<void> {
  if (starting) return; starting = true;
  const r = await post('api/ghosts/talk', { action: 'start', from: draft.from, ask: [...draft.ask], question: draft.q, memory: draft.memory }); starting = false;
  if (!r.ok) return say(r.hint ?? 'The talk could not be started.');
  picked = r.id ?? ''; tab = 'camp'; draft.q = ''; await load();
}
/** A ghost's own chat, the same page as beside an architecture map. */
function chat(key: string): void {
  const t = toolOf(key), head = $('head'), feed = $('feed'), frame = $<HTMLIFrameElement>('chat'), talk = talkOf(key);
  const id = talk?.members[key]?.session || [...(t?.sessions ?? [])].sort((a, b) => (b.last || b.since) - (a.last || a.since))[0]?.id || '';
  again(head, [key, t?.name, id, talk?.id], () => [el('div', '', el('b', '', t?.name ?? 'This ghost is gone'), el('span', '', talk?.members[key]?.session ? 'Its chat in the talk' : id ? 'Its latest chat' : 'No chat yet')), ...(t ? [button('Start a talk', () => compose(key))] : [])]);
  if (!id) return again(feed, ['no chat', key], () => [el('div', 'empty', el('p', '', 'This ghost has no chat yet. Start a talk with it, or a session in Sessions.'))]);
  const src = `watch.html?one=${encodeURIComponent(id)}`; if (frame.getAttribute('src') !== src) frame.setAttribute('src', src);
}
function panel(): void {
  const key = tab !== 'camp' && tab !== 'new' ? tab : '', has = !!key && (!!talkOf(key)?.members[key]?.session || !!toolOf(key)?.sessions.length), t = shown();
  $('chat').hidden = !has; $('feed').hidden = has; $('box').hidden = tab !== 'camp' || !t || t.state === 'elsewhere';
  if (key) chat(key); else if (tab === 'new') form(); else thread();
  $<HTMLInputElement>('say').placeholder = t?.state === 'running' ? 'Add something. It is read with the next answers…' : 'Ask more about this…';
}
function draw(): void { seat(); chips(); switcher(); panel(); pop(); }

$<HTMLFormElement>('box').onsubmit = (e) => {
  e.preventDefault(); const box = $<HTMLInputElement>('say'), t = shown(), text = box.value.trim(); if (!t || !text) return;
  box.value = ''; void act('api/ghosts/talk', { action: 'say', id: t.id, text }).then((ok) => { if (!ok && !box.value) box.value = text; });
};
// The chat beside says when its close button is used
window.addEventListener('message', (e) => { if (e.origin === location.origin && (e.data as { doppel?: string; close?: boolean })?.doppel === 'chat' && (e.data as { close?: boolean }).close) { tab = 'camp'; draw(); } });

let asked = 0;
async function load(): Promise<void> {
  const mine = ++asked; let a: Camp;
  try { a = await (await fetch('api/ghosts/camp')).json() as Camp; } catch { a = { ok: false, hint: 'Doppelgeist is not running any more. Open it again from VS Code.' }; }
  if (mine !== asked) return;
  if (!a.ok) { if (trouble !== a.hint) say(trouble = a.hint ?? 'Not connected'); return; }
  trouble = ''; tools = a.tools ?? []; wear = a.wear ?? {}; talks = a.talks ?? []; claude = a.claude !== false; burned = !!a.village; loaded = true; side.take(tools); draw();
}
const side = rail({ mode: 'camp', feeds: true, busy: () => tab === 'new' });
$('tools').append(themeButton());
let before = 0;
function tick(now: number): void {
  const dt = Math.min(0.05, (now - before) / 1000 || 0); before = now; if (!calm.matches) clock += dt;
  paint(dt); window.requestAnimationFrame(tick);
}
new ResizeObserver(() => { fit(); pop(); }).observe(stage); fit();
void load().then(function next(): void { window.setTimeout(() => void (document.hidden ? Promise.resolve() : load()).then(next), talks.some((t) => t.state === 'running') ? 1000 : 4000); });
window.requestAnimationFrame(tick);
