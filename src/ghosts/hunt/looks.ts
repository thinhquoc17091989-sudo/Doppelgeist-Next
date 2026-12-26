/**
 * The feats that are only seen: how a weapon burns, how a ghost arrives, what a critical or a commit looks like. They
 * never change a number. A level that brings no feat of strength (feats.ts) brings one of these; one of each group is on.
 */
import { featSlots } from './feats';

export type Group = 'weapon' | 'aura' | 'enter' | 'crit' | 'kill' | 'commit';
export const GROUPS: Record<Group, [string, string]> = { weapon: ['Weapon', 'on every attack'], aura: ['Aura', 'while a session works'], enter: ['Entrance', 'when a session starts work'], crit: ['Critical', 'on a natural 20'], kill: ['Victory', 'when it beats a monster'], commit: ['Commit Strike', 'on every commit'] };
/** What is seen without a look: every ghost has these from the start. */
export const ORIGINAL: Record<Group, string> = { weapon: 'The weapon as it is.', aura: 'No aura.', enter: 'It is simply there.', crit: 'The critical of its own weapon.', kill: 'It stays in its place.', commit: 'The seal of the commit opens above the monster and strikes.' };
/** What the weapon that falls from the sky is made of. */
export type Style = 'real' | 'light' | 'spirit' | 'crystal' | 'lava' | 'stars';
export const STYLES: [Style, string, string][] = [['real', 'Masterwork', 'in full detail, with a shine'], ['light', 'Pure Light', 'of white and gold light, and it dissolves into sparks'], ['spirit', 'Spirit', 'a see-through one'], ['crystal', 'Crystal', 'cut from ice, and it shatters'], ['lava', 'Molten', 'of black stone with glowing cracks'], ['stars', 'Starry', 'a piece of the night sky, and it breaks into stars']];
export type LookFeat = { key: string; group: Group; name: string; text: string; style?: Style };
export const LOOKS: LookFeat[] = [
  { key: 'flame', group: 'weapon', name: 'Flaming Weapon', text: 'The weapon burns, and so does everything it throws.' },
  { key: 'frost', group: 'weapon', name: 'Frost Edge', text: 'Snow and ice fall from the weapon.' },
  { key: 'shadow', group: 'weapon', name: 'Shadow Blade', text: 'Every swing leaves dark copies of the weapon behind.' },
  { key: 'fire', group: 'aura', name: 'Spirit Fire', text: 'Cool blue flames burn round the ghost.' },
  { key: 'wisps', group: 'aura', name: 'Spirit Guardians', text: 'Three small ghosts circle round it.' },
  { key: 'storm', group: 'aura', name: 'Storm Soul', text: 'Small lightning jumps round the ghost.' },
  { key: 'meteor', group: 'enter', name: 'Meteor Landing', text: 'It falls from the sky in flames, and the ground cracks.' },
  { key: 'mist', group: 'enter', name: 'Misty Step', text: 'A ring of mist opens, and the ghost steps out.' },
  { key: 'thunder', group: 'enter', name: 'Thunder Step', text: 'Lightning strikes, and the ghost stands there.' },
  { key: 'dragon', group: 'crit', name: 'Dragon Strike', text: 'A dragon of fire flies through the monster.' },
  { key: 'blossom', group: 'crit', name: 'Blossom Storm', text: 'The blow bursts into petals.' },
  ...STYLES.map(([style, name, text]): LookFeat => ({ key: `titan-${style}`, group: 'crit', name: `${name} Titan`, text: `A giant copy of its weapon falls on the monster, ${text}.`, style })),
  { key: 'dance', group: 'kill', name: 'Victory Dance', text: 'It jumps, turns and dances to its own tune.' },
  { key: 'works', group: 'kill', name: 'Fireworks', text: 'Three rockets go up over the field.' },
  { key: 'banner', group: 'kill', name: 'Plant the Banner', text: 'It puts its own flag where the monster stood.' },
  { key: 'phoenix', group: 'commit', name: 'Phoenix', text: 'A bird of fire dives through the monster.' },
  { key: 'giant', group: 'commit', name: 'Giant Form', text: 'The ghost grows huge and lands on the monster.' },
  ...STYLES.map(([style, name, text]): LookFeat => ({ key: `rain-${style}`, group: 'commit', name: `${name} Rain`, text: `Copies of its weapon rain from the sky, ${text.replace('a see-through one', 'see-through ones').replace('it dissolves', 'they dissolve').replace('it shatters', 'they shatter').replace('a piece of the night sky, and it breaks', 'pieces of the night sky, and they break')}.`, style })),
];
export const lookOf = (key: string | undefined): LookFeat | undefined => LOOKS.find((l) => l.key === key);

/** The looks a ghost has learned, and the one of each group it shows. */
export type Shown = { looks?: string[]; shows?: Partial<Record<Group, string>> };
export const shows = (b: Shown, group: Group): LookFeat | undefined => { const l = lookOf(b.shows?.[group]); return l && l.group === group && b.looks?.includes(l.key) ? l : undefined; };
/** Every level brings something: a feat of strength, or else a look, until all are learned. */
export const LAST_LOOK = 20;
export const lookSlots = (level: number): number => { const n = Math.min(LAST_LOOK, level); return Math.max(0, n - featSlots(n)); };
export const looksToPick = (b: Shown, level: number): number => Math.max(0, lookSlots(level) - (b.looks ?? []).filter((k) => lookOf(k)).length);
export const nextLookLevel = (level: number): number => { let n = level + 1; while (lookSlots(n) <= lookSlots(level) && n < level + 9) n++; return n; };
/** Learns one, and shows it. False when no level allows it. */
export function learn(b: Shown, key: string, level: number): boolean {
  const l = lookOf(key); if (!l || b.looks?.includes(key) || !looksToPick(b, level)) return false;
  (b.looks ??= []).push(key); (b.shows ??= {})[l.group] = key; return true;
}
/** Forgets one, and shows it no more. */
export function forgetLook(b: Shown, key: string): boolean {
  const l = lookOf(key); if (!l || !b.looks?.includes(key)) return false;
  b.looks = b.looks.filter((k) => k !== key); if (b.shows?.[l.group] === key) delete b.shows[l.group]; return true;
}
