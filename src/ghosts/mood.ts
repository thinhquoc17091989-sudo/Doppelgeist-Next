/** What a ghost says while its session works, in place of a spinner. The words fit what it does. */
import type { State } from './sprite';

export type Doing = 'think' | Exclude<State, 'needs' | 'rest'>;
export const WORDS: Record<Doing, string[]> = {
  think: ['Haunting', 'Boo-ting up', 'Floating an idea', 'Communing', 'Brewing ectoplasm', 'Sensing a presence', 'Hovering', 'Materializing'],
  read: ['Peeking through walls', 'Lurking in the files', 'Drifting through pages', 'Spooking around', 'Following whispers'],
  build: ['Conjuring', 'Possessing the code', 'Weaving a sheet', 'Summoning', 'Moving things at night'],
  test: ['Rattling chains', 'Hunting bugs', 'Checking for gremlins', 'Going bump', 'Shaking the attic'],
};
const EVERY = 6000;
/** The word for this moment. Sessions side by side do not say the same thing at the same time. */
export function wordAt(does: Doing, id: string, now: number): string { const l = WORDS[does], from = [...id].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 997, 0); return l[(Math.floor(now / EVERY) + from) % l.length]!; }
