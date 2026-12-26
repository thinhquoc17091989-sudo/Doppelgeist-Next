/** How much of your Claude limits is used, inside the panel of the model and the mode. */
import { el } from './common';

export type Limit = { name: string; used: number; ends: number | null; long: number };
type Usage = { ok: boolean; hint?: string; limits?: Limit[]; at?: number };
const DAY = 86400000, FRESH = 60000;
/** "10:20", or with its day when that is not today: "Tue 23:00". */
export function when(t: number, now = Date.now()): string {
  const d = new Date(t), clock = `${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`; return d.toDateString() === new Date(now).toDateString() ? clock : `${t - now < 7 * DAY ? '' : `${d.getDate()}. `}${d.toLocaleDateString('en', { weekday: 'short' })} ${clock}`;
}
/** What one limit comes to. It runs out early when the average pace so far would use it up before it starts again; the first tenth of its time says too little for that. */
export function read(l: Limit, now = Date.now()): { gone: number | null; level: 'ok' | 'early' | 'full'; text: string; next: string } {
  if (l.ends === null) return { gone: null, level: l.used >= 90 ? 'full' : 'ok', text: '', next: '' };
  const over = l.long - (l.ends - now), gone = Math.max(0, Math.min(1, over / l.long)), next = `Starts again ${when(l.ends, now)}`; if (l.ends <= now) return { gone: null, level: 'ok', text: 'Has started again', next: '' };
  const empty = l.used > 0 ? now + over * (100 / l.used - 1) : Infinity, early = gone >= 0.1 && empty < l.ends;
  return { gone, level: l.used >= 90 ? 'full' : early ? 'early' : 'ok', text: l.used >= 100 ? 'Used up' : early ? `Runs out about ${when(empty, now)}` : gone >= 0.1 ? 'Lasts at this pace' : '', next };
}

let got: Usage | null = null, asked = 0, waiting: Promise<void> | null = null;
/** Asks once for the whole page, and again when the answer is a minute old. One that failed is asked again at once when the panel is `opened`. */
export function askUsage(opened = false): Promise<void> {
  if (waiting) return waiting; if (got && (got.ok || !opened) && Date.now() - asked < FRESH) return Promise.resolve();
  return waiting = (async () => { let a: Usage; try { a = await (await fetch('api/ghosts/usage', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' })).json() as Usage; } catch { a = { ok: false, hint: 'Your limits could not be read.' }; } if (a.ok || !got?.ok) got = a; asked = Date.now(); waiting = null; })();
}
/** Changes when the part below would look different. */
export const usageStamp = (): string => JSON.stringify([got, !!waiting, Math.floor(Date.now() / 60000)]);
export function usagePart(): HTMLElement {
  const head = el('h3', '', 'Used of your limits'), part = el('div', 'part used', head); if (!got) { part.append(el('p', 'wait', 'Reading your limits…')); return part; } if (!got.ok || !got.limits) { part.append(el('p', '', got.hint ?? 'Your limits could not be read.')); return part; }
  part.append(el('div', 'limits', ...got.limits.map((l) => {
    const r = read(l), bar = el('div', 'bar', el('i')); (bar.firstChild as HTMLElement).style.width = `${l.used}%`; bar.role = 'meter'; bar.ariaLabel = `${l.name} used`; bar.ariaValueNow = String(l.used); bar.ariaValueMin = '0'; bar.ariaValueMax = '100';
    if (r.gone !== null) { const u = el('u'); u.style.left = `${r.gone * 100}%`; bar.append(u); bar.title = `${l.used}% used. The line shows how much of the time is gone: ${Math.round(r.gone * 100)}%.`; }
    return el('div', `limit ${r.level}`, el('div', 'much', el('b', '', l.name), el('strong', '', `${l.used}%`)), bar, ...(r.text ? [el('span', 'says', r.text)] : []), ...(r.next ? [el('span', '', r.next)] : []));
  })), el('p', '', `All your Claude sessions together${got.at ? `, at ${when(got.at)}` : ''}.${waiting ? ' Reading again…' : ''}`)); return part;
}
