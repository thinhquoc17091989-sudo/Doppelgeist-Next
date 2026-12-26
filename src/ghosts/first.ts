/**
 * The first start. Nobody has a session yet, so nobody defends the village: a dragon burns it until the first session
 * brings a ghost. The dragon is the Cinder Drake, the first boss of the Hunt, so it is met again. Somebody whose
 * projects have only gone quiet gets the same card without the scene.
 */
import { again, button, el, type Tool } from './common';
import { ARM } from './hunt/arms';
import { hero } from './hunt/art';
import { ell, INKLINE } from './hunt/brush';
import { ARMS, CLASSES, type ClassKey } from './hunt/classes';
import { monster } from './hunt/foes';
import { classHero, classPiece, FEET, MID } from './hunt/outfits';
import { fire, HOMES, house, noise } from './hunt/village';
import { type First, type Place, ways } from './start';

type Call = (path: string, body?: object) => Promise<{ ok: boolean; hint?: string }>;
type Options = {
  call: Call; say: (text: string) => void;
  /** The first session runs; and the person chose what its ghost fights with. */
  began: (key: string) => void; armed: (key: string, cls: ClassKey) => void;
  /** The scene is over: the page shows this session. */
  done: (key: string, id: string) => void;
};
const WEAPON: Record<ClassKey, string> = { fighter: 'Sword', ranger: 'Bow', mage: 'Wand', rogue: 'Daggers', cleric: 'Mace', bard: 'Lute', monk: 'Fists', paladin: 'Greatsword' }, CARRIES = { w: 1, h: 0, a: 0 };
const W = 640, H = 400, F = 288, FX = 480, FY = 356, HX = 215, HY = 350, LANDED = 1.4, FIGHT = 3, ROUND = 2.6;
const clamp = (n: number): number => Math.max(0, Math.min(1, n));
const mix = (a: string, b: string, q: number): string => `#${[1, 3, 5].map((i) => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - q) + parseInt(b.slice(i, i + 2), 16) * q).toString(16).padStart(2, '0')).join('')}`;
const day = (t: number): string => new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'long' });

export function createFirst(root: HTMLElement, o: Options) {
  const canvas = el('canvas') as HTMLCanvasElement, g = canvas.getContext('2d')!, card = el('section', 'card'); canvas.width = W; canvas.height = H; canvas.setAttribute('role', 'img'); card.setAttribute('aria-live', 'polite'); root.append(canvas, card);
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let first: First | null = null, step: 'ask' | 'write' | 'came' | 'failed' = 'ask', place: Place | undefined, wish = '', id = '', key = '', look = 'lantern', cls: ClassKey | null = null, note = '', sending = false, clock = calm ? 1 : 0, since = 0, armedAt = 0, was = 0, scene = false, ended = '';
  const on = (): boolean => !root.hidden;

  // ---- what the person does ----
  const go = (what: Place['what']): void => { void o.call('/first').then((a) => { if (a.ok) first = a as First; place = first?.places.find((p) => p.what === what); step = place ? 'write' : 'ask'; note = ''; draw(); card.querySelector('textarea')?.focus(); }); };
  async function send(text: string): Promise<void> {
    if (sending || !place) return; wish = text.trim(); if (!wish) { note = 'Write what Claude should do first.'; draw(); card.querySelector('textarea')?.focus(); return; }
    sending = true; note = ''; draw(); const a = await o.call('/first/start', { what: place.what, text: wish }) as { ok: boolean; hint?: string; id?: string; key?: string }; sending = false;
    if (!a.ok || !a.id || !a.key) { note = a.hint ?? 'That did not work.'; draw(); return; }
    id = a.id; key = a.key; o.began(key); if (!scene) { end(); return; } step = 'came'; since = 0; cls = null; draw(); void watch(id);
  }
  /** Claude Code can start and stop at once, for example when nobody is signed in. */
  async function watch(which: string): Promise<void> {
    while (on() && step === 'came' && id === which) { const a = await o.call(`/first?id=${encodeURIComponent(which)}`) as First; if (id === which && step === 'came' && a.ok && a.note) { note = a.note; step = 'failed'; draw(); return; } await new Promise((r) => setTimeout(r, 1000)); }
  }
  const end = (): void => { root.hidden = true; const [k, s] = [key, id]; ended = id; step = 'ask'; note = id = key = ''; cls = null; o.done(k, s); };
  /** The session went away again after the scene: then this says why, and keeps what was written. */
  async function why(): Promise<void> { const which = ended; ended = ''; const a = await o.call(`/first?id=${encodeURIComponent(which)}`) as First; if (a.ok && a.note && step === 'ask') { place ??= a.places[0]; note = a.note; step = 'failed'; draw(); } }
  const arm = (c: ClassKey): void => { if (cls) return; cls = c; armedAt = since; o.armed(key, c); draw(); };

  function build(): HTMLElement[] {
    const says = note ? [el('p', 'hot', note)] : [];
    if (step === 'write' && place) {
      const t = el('textarea') as HTMLTextAreaElement, start = button(sending ? 'Starting…' : 'Start', () => void send(t.value), 'main'); t.value = wish; t.placeholder = 'For example: add a dark mode'; t.ariaLabel = `What should Claude do in ${place.name}?`; t.dataset.k = 'wish'; start.dataset.k = 'start'; start.disabled = t.disabled = sending;
      t.oninput = () => { wish = t.value; }; t.onkeydown = (e) => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); void send(t.value); } };
      return [el('h1', '', `What should Claude do in ${place.name}?`), el('p', '', 'Your ghost fights while Claude works.'), t, ...says, el('div', 'does', start, button('Back', () => { step = 'ask'; note = ''; draw(); }))];
    }
    if (step === 'failed') return [el('h1', '', `Claude did not start in ${place?.name ?? 'your folder'}`), el('p', '', /log(ged)? ?in|sign|auth|api key/i.test(note) ? 'Sign in to Claude Code in VS Code first.' : 'It said:'), ...says, el('div', 'does', button('Try again', () => { step = 'write'; note = ''; draw(); }, 'main'))];
    if (step === 'came' && cls) return [el('h1', '', 'Your ghost is ready'), el('p', '', 'Every result that works builds a house again.')];
    if (step === 'came') return [el('h1', '', 'Your ghost is here'), el('p', '', 'What does it fight with?'), el('div', 'arms', ...CLASSES.map((c) => { const i = new Image(), b = button('', () => arm(c.key)); i.src = classPiece(c.key, c.arms[0]!, 'w', 1); i.alt = ''; b.dataset.k = c.key; b.title = `${c.name}: ${ARMS[c.arms[0]!].how}`; b.append(i, el('b', '', WEAPON[c.key]), el('small', '', c.name)); return b; }))];
    const f = first!, last = f.places[0]?.what === 'last' ? f.places[0] : undefined, [title, text] = !f.claude ? ['Your ghost needs Claude Code', 'Get it for VS Code. Then this page goes on by itself.'] : last ? ['Your ghosts are asleep', `${last.name} has been quiet since ${day(last.since!)}.`] : ['Nobody is here to stop it', 'Start your first session and your ghost comes.'];
    return [el('h1', '', title), el('p', '', text), ways(f, go, (t) => { note = t; draw(); }), ...says];
  }
  function draw(): void {
    if (!first) return; canvas.setAttribute('aria-label', step === 'came' ? 'The dragon flies away and your ghost stands before the village' : 'A red dragon burns a village, and nobody is there');
    again(card, [step, place, note, sending, cls, first], build);
  }

  // ---- the scene ----
  const rect = (x: number, y: number, w: number, h: number, c: string): void => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
  const write = (t: string, x: number, y: number, c: string, size = 11): void => { g.font = `bold ${size}px Consolas, monospace`; g.textAlign = 'center'; g.fillStyle = INKLINE; g.fillText(t, x + 1, y + 1); g.fillStyle = c; g.fillText(t, x, y); };
  const put = (img: HTMLCanvasElement, x: number, y: number, w = 1, h = 1): void => { g.drawImage(img, Math.round(x - (img.width * w) / 2), Math.round(y - img.height * h), Math.round(img.width * w), Math.round(img.height * h)); };
  function land(calmed: number): void {
    const [sky, far, edge, ground] = [['#35152a', '#1f2b4a'], ['#5a2233', '#2f5a52'], ['#3a2230', '#6cc256'], ['#4a3230', '#6a4f38']].map(([a, b]) => mix(a!, b!, calmed)) as [string, string, string, string];
    rect(0, 0, W, H, sky); for (let i = 0; i < 60; i++) rect((i * i * 41 + i * 97) % W, (i * 53) % 187, 1, 1, '#8a84b8');
    ell(g, 566, 96, 22, 22, mix('#ff9a6a', '#f6ecc4', calmed)); for (let i = 0; i < 8; i++) ell(g, i * 100, F, 80, 60 + ((i * 37) % 40), far);
    rect(0, F, W, H - F, ground); rect(0, F, W, 5, edge); for (let i = 0; i < 139; i++) rect((i * i * 31 + i * 83) % W, F + 8 + ((i * 47) % (H - F - 8)), 3, 2, 'rgba(0,0,0,.18)');
  }
  function drake(away: number, cycle: number, blows: boolean): void {
    const stomp = !away && !blows && !calm ? Math.abs(Math.sin(cycle * 5)) * 9 : 0, x = FX + 30 + away * away * 260, y = FY + 14 - stomp - away * 330;
    if (!away) ell(g, FX + 30, FY + 6, 100, 15, 'rgba(0,0,0,.35)'); put(monster(5, Math.floor(clock * (away ? 9 : 2.5)) % 2, 5), x, y); if (!blows) return;
    const q = clamp(cycle / 0.35) * clamp((1.7 - cycle) / 0.3);
    for (let k = 0; k < 60; k++) { const a = (k / 60 + clock * 1.6) % 1; if (a > q) continue; const yy = y - 98 + a * 34 + (noise(k) - 0.5) * (5 + a * 34) * 1.6, z = 6 + a * 17; rect(x - 96 - a * 235 - z / 2, yy - z / 2, z, z, a < 0.3 ? '#fff0b0' : a < 0.55 ? '#ffc24a' : a < 0.8 ? '#f0702a' : '#c2331f'); }
  }
  /** The ghost lands; with a weapon in hand it goes for the first monster of the Hunt. */
  function arrival(): void {
    const come = clamp((since - 0.5) / 0.9), t0 = cls ? since - Math.max(FIGHT, armedAt + 0.5) : -1, t = t0 >= 0 ? t0 % ROUND : -1, c = CLASSES.find((x) => x.key === cls), arm = c ? ARM[c.arms[0]!] : null, swings = !!arm && t >= 0 && t < arm.time, hit = arm?.hits[0] ?? 0, struck = t > hit && t < hit + 0.25 && t0 >= 0;
    const pose = swings ? arm!.pose(t) : { far: 0, up: 0 }, slime = clamp((since - 1.8) / 0.8), fx = FX + (1 - slime) * 230;
    if (slime > 0) { ell(g, fx, FY - 6, 60, 12, 'rgba(0,0,0,.3)'); put(monster(0, Math.floor(clock * 2.5) % 2, 3), fx, FY - (slime < 1 ? Math.abs(Math.sin(slime * 9)) * 18 : 0), struck ? 1.12 : 1, struck ? 0.88 : 1); if (slime >= 1) write('Dust Slime', FX, FY - 104, '#fff'); }
    if (since < 2) for (let k = 0; k < 4; k++) { const w = 84 * clamp((2 - since) / 0.5) * (1 - k * 0.2); g.fillStyle = `rgba(255,240,190,${0.22 * clamp(since / 0.4)})`; g.fillRect(Math.round(HX - w / 2), 0, Math.round(w), HY); }
    const x = HX + pose.far * Math.max(0, FX - HX - 96), y = HY - (1 - come) ** 2 * 330 - pose.up - (come < 1 || calm ? 0 : 2 - Math.sin(clock * 3) * 3); ell(g, x, HY, 20, 5, 'rgba(0,0,0,.3)');
    g.globalAlpha = come; if (c) g.drawImage(classHero(look, c.key, c.arms[0]!, CARRIES, 'plain', swings ? t : -1, clock), Math.round(x - MID), Math.round(y - FEET)); else put(hero(look, { w: 0, h: 0, a: 0 }), x + 9, y); g.globalAlpha = 1;
    if (since > LANDED && since < 1.9) for (let k = 0; k < 14; k++) { const a = (k * Math.PI) / 7, r = (since - LANDED) * 120; rect(HX + Math.cos(a) * r, HY + Math.sin(a) * r * 0.3, 5, 4, '#ffe9a8'); }
    if (swings) { arm!.fx(g, t, [x + 38, HY - 22], [FX - 4, FY - 62], 0, false, clock); g.globalAlpha = 1; }
    if (come >= 1 && place) { g.font = 'bold 10px Consolas, monospace'; const name = place.name.slice(0, 14), w = g.measureText(name).width + 8; rect(x - w / 2, HY + 5, w, 13, INKLINE); write(name, x, HY + 15, '#fff', 10); }
  }
  function paint(): void {
    const came = step === 'came', away = came ? clamp((since - 0.8) / 1.6) : 0, cycle = clock % 3.4, blows = !came && cycle < 1.7, burns = came ? 1 - 0.65 * clamp((since - 1.5) / 3) : 1;
    g.save(); if (!calm && !came && cycle > 1.8) g.translate(0, Math.round(Math.max(0, Math.cos(cycle * 10)) * 2)); land(came ? clamp((since - 2) / 2.5) : 0);
    HOMES.forEach((h, i) => { house(g, h, F + h.y, 0); fire(g, h.x + h.w * 0.45, F + h.y - h.h * 0.35, h.w * 0.85, 62 + i * 7, burns, clock + i * 7); });
    for (let k = 0; k < 26; k++) { const a = (clock * 0.16 + k / 26) % 1; g.globalAlpha = (1 - a) * burns; rect(((k * 61) % W) + Math.sin(a * 9 + k) * 14, F + 30 - a * 270, 2, 2, k % 2 ? '#ffb04a' : '#ff6a3a'); } g.globalAlpha = 1;
    if (away < 1) drake(away, cycle, blows); if (came) arrival(); g.restore();
  }
  function run(now: number): void {
    if (!on()) { was = 0; return; } const dt = was ? Math.min(0.05, (now - was) / 1000) : 0; was = now || 1; if (!calm) clock += dt; since += dt; if (scene) paint();
    if (step === 'came' && cls && since > Math.max(FIGHT, armedAt + 0.5) + ROUND * 1.4) end(); requestAnimationFrame(run);
  }

  return {
    /** While it is on, the page below waits, also when the first session is already there. */
    on,
    /** Shows it, or what has changed about it. `start` goes straight to the message for that place. */
    show(f: First, start?: Place['what']): void {
      first = f; const fresh = !on(); if (step === 'ask') { scene = f.places[0]?.what !== 'last'; root.classList.toggle('asleep', !scene); canvas.hidden = !scene; }
      if (fresh) { root.hidden = false; was = 0; requestAnimationFrame(run); } if (start) go(start); else if (fresh && ended) void why(); draw();
    },
    /** The sessions there are now; none of them started here: then this is over. */
    take(tools: Tool[]): void { const t = tools.find((x) => x.key === key); if (t) look = t.look; if (on() && step !== 'came' && step !== 'failed' && !sending && tools.length) root.hidden = true; },
  };
}
