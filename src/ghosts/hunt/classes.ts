/**
 * The three classes a tool's ghost can have, chosen by the person. A class decides what its gear looks like and is
 * called, and gives one strength; the tiers and their prices are the same for all. No drawing here.
 */
import type { Slot } from './rules';

export type ClassKey = 'fighter' | 'ranger' | 'mage';
export type ArmKey = 'sword' | 'axe' | 'hammer' | 'short' | 'long' | 'cross' | 'wand' | 'staff' | 'sphere';
/** `health`, `ac` and `damage` change the ghost itself, `aim` its rolls. They are worth the same (test/classes.test.ts). */
export type Class = { key: ClassKey; name: string; say: string; gain: string; health: number; ac: number; aim: number; damage: number; arms: ArmKey[]; hats: string[]; armors: string[] };
export const CLASSES: Class[] = [
  { key: 'fighter', name: 'Fighter', say: 'Stands where others fall', gain: '+40% health, +2 armor class, +5% damage', health: 1.4, ac: 2, aim: 0, damage: 1.05, arms: ['sword', 'axe', 'hammer'],
    hats: ['Kettle Hat', 'Ironhorn Helm', 'Lionplume Helm', 'Sovereign Crown', 'Dawnfire Halo'], armors: ["Tanner's Jerkin", 'Linkguard Mail', 'Bastion Plate', 'Wyrmscale Aegis', 'Sunforged Plate'] },
  { key: 'ranger', name: 'Ranger', say: 'Misses less often', gain: '+1 to hit', health: 1, ac: 0, aim: 1, damage: 1, arms: ['short', 'long', 'cross'],
    hats: ['Crimson Scout Cap', 'Greenwood Hood', 'Hawkfeather Hat', 'Antler Hood', 'Moonleaf Crown'], armors: ['Patchwork Vest', 'Trailworn Leather', 'Hawkwing Cloak', 'Frostfur Coat', 'Starfall Cloak'] },
  { key: 'mage', name: 'Mage', say: 'Hits the hardest', gain: '+15% damage, 20% less health', health: 0.8, ac: 0, aim: 0, damage: 1.15, arms: ['wand', 'staff', 'sphere'],
    hats: ['Novice Cap', 'Starweaver Hat', 'Crooked Witch Hat', 'Rime Circlet', 'Third Eye Halo'], armors: ['Novice Robe', 'Astral Robe', 'Runebound Robe', 'Emberweave Robe', 'Nebula Mantle'] }];
export const classOf = (key: string | undefined): Class | undefined => CLASSES.find((c) => c.key === key);

/** The weapons, each with a name for every tier. Those of a class are equally strong: which one is a matter of taste. */
export const ARMS: Record<ArmKey, { kind: string; how: string; names: string[] }> = {
  sword: { kind: 'Sword and shield', how: 'It runs in, cuts and steps back.', names: ['Splinterfang', 'Moonsteel Edge', 'Lionheart', 'Rimecutter', 'Phoenix Brand', 'Soulreaver'] },
  axe: { kind: 'Great axe', how: 'It leaps and splits the monster from above.', names: ['Flint Chopper', 'Stonesplitter', 'Kingmaker', 'Glacier Maw', 'Cinderwing', 'Widowmoon'] },
  hammer: { kind: 'War hammer', how: 'It whirls to the monster and slams it down.', names: ['Oak Mallet', 'Stackbreaker', 'Bellringer', 'Avalanche', 'Magma Heart', 'Gravecaller'] },
  short: { kind: 'Short bow', how: 'Two quick arrows, one after the other.', names: ['Twigsnap', 'Quickthorn', 'Goldfinch', 'Sleetsting', 'Emberkiss', 'Bonewhistle'] },
  long: { kind: 'Long bow', how: 'A slow draw and one far shot.', names: ['Hazelbough', 'Farwhisper', 'Sunstrider', 'Northwind', 'Dragonsinew', 'Last Lament'] },
  cross: { kind: 'Crossbow', how: 'A hard bolt that kicks back.', names: ['Rattlebox', 'Ironlatch', 'Twinvault', 'Icebreaker', 'Drake Jaw', 'Silent Verdict'] },
  wand: { kind: 'Wand', how: 'Three sparks that find their way.', names: ['Sprout Twig', 'Sparkwillow', 'Moonsliver', 'Snowquill', 'Matchless', 'Gazer'] },
  staff: { kind: 'Staff', how: 'It calls lightning from the sky.', names: ['Shepherd Root', 'Stormroot', 'Sunwheel', 'Rimewhisper', 'Phoenix Perch', 'Soul Harvester'] },
  sphere: { kind: 'Sphere', how: 'A beam from the orb that floats beside it.', names: ['Mossy Pebble', 'Eye of Tides', 'Clockwork Heaven', 'Everfrost Prism', 'Captive Sun', 'Hungry Void'] } };

/** What the pieces of one row are called for a ghost. */
export const namesOf = (c: Class, arm: ArmKey, slot: Slot): string[] => (slot === 'w' ? ARMS[arm].names : slot === 'h' ? c.hats : c.armors);
/** The weapon a ghost has in hand: the one it chose, or the first of its class. */
export const armOf = (c: Class, arm?: string): ArmKey => (c.arms.includes(arm as ArmKey) ? (arm as ArmKey) : c.arms[0]!);
