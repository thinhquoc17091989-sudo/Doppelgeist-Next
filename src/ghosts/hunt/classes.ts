/**
 * The eight classes a tool's ghost can have, chosen by the person. A class decides what its gear looks like and is
 * called, and gives one strength; the tiers and their prices are the same for all. No drawing here.
 */
import type { Mods, Slot } from './rules';

export type ClassKey = 'fighter' | 'ranger' | 'mage' | 'rogue' | 'cleric' | 'bard' | 'monk' | 'paladin';
export type NewArm = 'daggers' | 'wakizashi' | 'shuriken' | 'mace' | 'book' | 'censer' | 'lute' | 'drum' | 'flute' | 'fists' | 'pole' | 'nunchaku' | 'great' | 'spear' | 'glaive';
export type ArmKey = 'sword' | 'axe' | 'hammer' | 'short' | 'long' | 'cross' | 'wand' | 'staff' | 'sphere' | NewArm;
/**
 * What a class does in the fight besides hitting. `luck`: one more number of the die is a critical. `heal`: a hit heals
 * the weakest ghost. `cheer`: the next ghost aims better. `again`: some hits are followed by another. `smite`: after it
 * was hit, its next hit does more. Alone, a ghost does all of that for itself.
 */
export type Power = 'luck' | 'heal' | 'cheer' | 'again' | 'smite';
/** The part of its health a ghost gets from a healer's hit; what a cheer adds to the roll; how often a hit is followed by another and how much of it that does; what a smite adds, as a part of the hit. */
export const HEAL = 0.03, CHEER = 2, AGAIN_ODDS = 0.25, AGAIN = 0.6, SMITE = 0.75;
/** How many of its hits are a smite, about: the monster strikes back every few rounds and does not always hit. */
export const SMITES = 0.34;
/** `health`, `ac` and `damage` change the ghost itself, `aim` its rolls. They are worth the same (test/classes.test.ts). */
export type Class = { key: ClassKey; name: string; say: string; gain: string; health: number; ac: number; aim: number; damage: number; power?: Power; arms: ArmKey[]; hats: string[]; armors: string[] };
export const CLASSES: Class[] = [
  { key: 'fighter', name: 'Fighter', say: 'Stands where others fall', gain: '+40% health, +2 armor class, +6% damage', health: 1.4, ac: 2, aim: 0, damage: 1.06, arms: ['sword', 'axe', 'hammer'],
    hats: ['Kettle Hat', 'Ironhorn Helm', 'Lionplume Helm', 'Sovereign Crown', 'Dawnfire Halo'], armors: ["Tanner's Jerkin", 'Linkguard Mail', 'Bastion Plate', 'Wyrmscale Aegis', 'Sunforged Plate'] },
  { key: 'ranger', name: 'Ranger', say: 'Misses less often', gain: '+1 to hit', health: 1, ac: 0, aim: 1, damage: 1, arms: ['short', 'long', 'cross'],
    hats: ['Crimson Scout Cap', 'Greenwood Hood', 'Hawkfeather Hat', 'Antler Hood', 'Moonleaf Crown'], armors: ['Patchwork Vest', 'Trailworn Leather', 'Hawkwing Cloak', 'Frostfur Coat', 'Starfall Cloak'] },
  { key: 'mage', name: 'Mage', say: 'Hits the hardest', gain: '+12% damage, 20% less health', health: 0.8, ac: 0, aim: 0, damage: 1.12, arms: ['wand', 'staff', 'sphere'],
    hats: ['Novice Cap', 'Starweaver Hat', 'Crooked Witch Hat', 'Rime Circlet', 'Third Eye Halo'], armors: ['Novice Robe', 'Astral Robe', 'Runebound Robe', 'Emberweave Robe', 'Nebula Mantle'] },
  { key: 'rogue', name: 'Rogue', say: 'Fast, sly and often lucky', gain: 'Critical on a 19 too, +5% damage, 10% less health', health: 0.9, ac: 0, aim: 0, damage: 1.05, power: 'luck', arms: ['daggers', 'wakizashi', 'shuriken'],
    hats: ['Alley Bandana', 'Cutpurse Hood', 'Masquerade Tricorn', 'Frostfang Cowl', 'Gloamlord Horns'], armors: ['Threadbare Vest', 'Cutpurse Leathers', 'Gilded Doublet', 'Snowshade Cloak', 'Nightfall Mantle'] },
  { key: 'cleric', name: 'Cleric', say: 'Keeps the others standing', gain: 'Every hit heals the weakest ghost; +6% damage', health: 1, ac: 0, aim: 0, damage: 1.06, power: 'heal', arms: ['mace', 'book', 'censer'],
    hats: ['Acolyte Cap', 'Pilgrim Hood', "Bishop's Mitre", 'Winterbell Veil', 'Halo of Mercy'], armors: ['Acolyte Frock', 'Pilgrim Vestment', 'Golden Chasuble', 'Winterlight Robe', 'Seraph Wings'] },
  { key: 'bard', name: 'Bard', say: 'Makes everybody better', gain: 'The next ghost gets +2 to hit; 9% less damage', health: 1, ac: 0, aim: 0, damage: 0.91, power: 'cheer', arms: ['lute', 'drum', 'flute'],
    hats: ['Busker Beret', 'Minstrel Hat', 'Virtuoso Plume', 'Snowsong Crown', 'Encore Halo'], armors: ['Patched Jacket', 'Minstrel Motley', 'Velvet Tailcoat', 'Snowsong Coat', 'Starstage Mantle'] },
  { key: 'monk', name: 'Monk', say: 'Small hits, and many of them', gain: 'One hit in four is followed by a free punch; 5% less damage', health: 1, ac: 0, aim: 0, damage: 0.95, power: 'again', arms: ['fists', 'pole', 'nunchaku'],
    hats: ['Novice Headband', 'Straw Hat', 'Monkey King Circlet', 'Snowpeak Hat', 'Thousandfold Lotus'], armors: ['Novice Wrap', 'Saffron Robe', "Abbot's Sash", 'Snow Crane Robe', 'Dragon Kasaya'] },
  { key: 'paladin', name: 'Paladin', say: 'Hit it, and it hits back harder', gain: 'After it is hit, its next hit is a smite (+75%); 13% less damage', health: 1, ac: 0, aim: 0, damage: 0.87, power: 'smite', arms: ['great', 'spear', 'glaive'],
    hats: ["Squire's Coif", 'Crusader Helm', 'Winged Helm', 'Frostguard Helm', 'Dawn Crown'], armors: ["Squire's Tabard", 'Oathkeeper Mail', 'Dawnplate', 'Glacier Plate', 'Radiant Aegis'] }];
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
  sphere: { kind: 'Sphere', how: 'A beam from the orb that floats beside it.', names: ['Mossy Pebble', 'Eye of Tides', 'Clockwork Heaven', 'Everfrost Prism', 'Captive Sun', 'Hungry Void'] },
  daggers: { kind: 'Twin daggers', how: 'Two quick cuts, left and right.', names: ['Whittle and Splint', 'Red Sisters', 'Gilded Vipers', 'Frostbite Twins', 'Spark and Cinder', 'Whisper and Hush'] },
  wakizashi: { kind: 'Wakizashi', how: 'One clean cut, drawn and gone.', names: ['Bokken', 'Autumn Rain', 'Golden Carp', 'Winter Moon', 'Red Lotus', 'Thousand Regrets'] },
  shuriken: { kind: 'Shuriken', how: 'Three spinning stars in a fan.', names: ['Tack Stars', 'Steel Petals', 'Sun Coins', 'Snowflakes', 'Pinwheels of Fire', 'Falling Ghosts'] },
  mace: { kind: 'Mace', how: 'A step, a swing and a flash of light.', names: ['Knotted Club', 'Iron Sermon', 'Morning Bell', 'Winter Vigil', 'Burning Censure', 'Last Rites'] },
  book: { kind: 'Holy book', how: 'It opens, and a word of light flies out.', names: ['Worn Hymnal', 'Blue Psalter', 'Gilded Gospel', 'Frozen Verses', 'Book of Embers', 'Book of the Departed'] },
  censer: { kind: 'Censer', how: 'It swings its lamp, and burning smoke rolls out.', names: ['Clay Smoker', "Pilgrim's Lantern", 'Golden Thurible', 'Frostbell', 'Ember Cradle', 'Soulsmoke'] },
  lute: { kind: 'Lute', how: 'A strum that hurts.', names: ['Cigar Box', "Wanderer's Lute", 'Royal Mandolin', 'Icicle Strings', 'Firebird', 'Danse Macabre'] },
  drum: { kind: 'War drum', how: 'Each beat rolls over the ground.', names: ['Barrel Drum', 'Marching Red', "King's Herald", 'Avalanche Call', 'Volcano Heart', 'Dirge of Bones'] },
  flute: { kind: 'Flute', how: 'Notes that dance to the monster and bite.', names: ['Reed Pipe', 'Silverbird', 'Festival Flute', 'Icewind Whistle', "Dragon's Breath", 'Bonepiper'] },
  fists: { kind: 'Fists', how: 'Four punches before you can count them.', names: ['Linen Wraps', 'Iron Knuckles', 'Golden Palms', 'Glacier Claws', 'Blazing Fists', 'Spirit Hands'] },
  pole: { kind: 'Bo staff', how: 'A whirl, then one end after the other.', names: ['Green Bamboo', 'Ironcap Bo', 'Sky Pillar', 'Icicle Bo', 'Torch of Heaven', 'Ringed Bonestaff'] },
  nunchaku: { kind: 'Nunchaku', how: 'A blur of wood and chain.', names: ['Rice Flail', 'Red Dragon Links', 'Golden Tiger', 'Frozen Links', 'Fire Whirl', 'Rattlebones'] },
  great: { kind: 'Greatsword', how: 'Heavy and slow, and it lands like a gate.', names: ['Oak Training Blade', 'Vowkeeper', 'Royal Judgement', 'Icefall', 'Sunflare', 'Grave Oath'] },
  spear: { kind: 'Spear', how: 'Two straight thrusts, from further away.', names: ['Flint Spear', 'Banner of Faith', 'Lionguard Partisan', 'Frozen Trident', 'Dawnpiercer', 'Spirit Lance'] },
  glaive: { kind: 'Crescent glaive', how: 'One great sweep of the crescent, and one back.', names: ['Village Guandao', 'Iron Crescent', 'Green Dragon Blade', 'Frost Dragon Blade', 'Red Dragon Blade', 'Ghost Dragon Blade'] } };

/** The rolls of a ghost, with what its class changes about them. */
export const aims = (c: Class | undefined, m: Mods = {}): Mods => ({ ...m, aim: (m.aim ?? 0) + (c?.aim ?? 0), critFrom: (m.critFrom ?? 20) - (c?.power === 'luck' ? 1 : 0) });
/** What the pieces of one row are called for a ghost. */
export const namesOf = (c: Class, arm: ArmKey, slot: Slot): string[] => (slot === 'w' ? ARMS[arm].names : slot === 'h' ? c.hats : c.armors);
/** The weapon a ghost has in hand: the one it chose, or the first of its class. */
export const armOf = (c: Class, arm?: string): ArmKey => (c.arms.includes(arm as ArmKey) ? (arm as ArmKey) : c.arms[0]!);
