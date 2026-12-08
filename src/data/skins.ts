import {
  CAMPAIGN_LEVEL_IDS,
  CLASSIC_WORLD_COUNT,
  isChristmas,
  isHalloween,
  parseLevelId,
  type LevelId,
} from '../config';
import { isClassicMode } from './edition';

export interface HeroPalette {
  ink: number;
  body: number;
  shade: number;
  gloss: number;
  boot: number;
  bootSole: number;
}

export type Accessory =
  | 'none'
  | 'cap'
  | 'visor'
  | 'cape'
  | 'crown'
  | 'horns'
  | 'scarf'
  | 'antenna'
  | 'halo'
  | 'bandana';

export type HeldItem =
  | 'none'
  | 'oak-sprig'
  | 'icicle'
  | 'ankh'
  | 'trident'
  | 'keep-blade'
  | 'liana-crook'
  | 'conch'
  | 'candy-cane';

export type SkinMotif = 'jack-o-lantern' | 'santa-hat';

export interface SkinUnlockState {
  cleared: LevelId[];
  purchasedSkins: string[];
}

export interface SkinDef {
  id: string;
  name: string;
  /** Level that unlocks this skin, or undefined for the always-available default. */
  level?: LevelId;
  /** Coin price for stage 1–3 skins. Stage 4 and the default have no cost. */
  cost?: number;
  palette: HeroPalette;
  accessory: Accessory;
  heldItem: HeldItem;
  motif?: SkinMotif;
}

export const DEFAULT_SKIN_ID = 'classic';
export const PUMPKIN_SKIN_ID = 'pumpkin';
export const HOLLY_SKIN_ID = 'holly';

/** Skins granted on the next launch, then announced once. */
export const GIFT_SKIN_IDS = [PUMPKIN_SKIN_ID, HOLLY_SKIN_ID] as const;

export const CLASSIC_PALETTE: HeroPalette = {
  ink: 0x1a0808,
  body: 0xff3d42,
  shade: 0xc41c28,
  gloss: 0xff9aa0,
  boot: 0x2a1814,
  bootSole: 0x140808,
};

const PUMPKIN_PALETTE: HeroPalette = {
  ink: 0x3a1608,
  body: 0xe86810,
  shade: 0xb04008,
  gloss: 0xffc56a,
  boot: 0x2a140c,
  bootSole: 0x140808,
};

const HOLLY_PALETTE: HeroPalette = {
  ink: 0x3a1014,
  body: 0xc42832,
  shade: 0x8e1820,
  gloss: 0xffd0d4,
  boot: 0x1a120c,
  bootSole: 0x0c0806,
};

interface SkinSeed {
  name: string;
  body: number;
  shade: number;
  gloss: number;
  ink: number;
  boot: number;
  accessory: Accessory;
  cost?: number;
  heldItem?: HeldItem;
}

/** One seed per campaign level, ordered to match CAMPAIGN_LEVEL_IDS, tinted after each world's biome. */
const LEVEL_SKINS: SkinSeed[] = [
  { name: 'Meadow Sprout', body: 0x54c04a, shade: 0x2f7a2c, gloss: 0xa9e79f, ink: 0x102a0e, boot: 0x2a3a18, accessory: 'cap', cost: 10 },
  { name: 'Acorn Scout', body: 0xc8863c, shade: 0x8a5220, gloss: 0xf0c68a, ink: 0x2a1a08, boot: 0x3a2a14, accessory: 'bandana', cost: 10 },
  { name: 'Beetle Shell', body: 0xd94b4b, shade: 0x8e2626, gloss: 0xf4a0a0, ink: 0x2a0c0c, boot: 0x1c1414, accessory: 'antenna', cost: 14 },
  { name: 'Bramble King', body: 0x3f8f5a, shade: 0x225736, gloss: 0x9fdcb4, ink: 0x0e2416, boot: 0x24361f, accessory: 'crown', heldItem: 'oak-sprig' },
  { name: 'Powder Hare', body: 0xeaf2ff, shade: 0xa8bcd8, gloss: 0xffffff, ink: 0x1c2634, boot: 0x33415a, accessory: 'scarf', cost: 12 },
  { name: 'Finch Flurry', body: 0x8fd0f0, shade: 0x4b8fb4, gloss: 0xd6f1ff, ink: 0x102838, boot: 0x1e3c50, accessory: 'cap', cost: 10 },
  { name: 'Frost Mole', body: 0x6f7fa8, shade: 0x424e70, gloss: 0xb6c4e4, ink: 0x131a2c, boot: 0x232a44, accessory: 'visor', cost: 14 },
  { name: 'Glacier Crown', body: 0x9fe4e8, shade: 0x4f9aa4, gloss: 0xe0fbff, ink: 0x0f2a30, boot: 0x1d4048, accessory: 'crown', heldItem: 'icicle' },
  { name: 'Dune Runner', body: 0xf0c264, shade: 0xb0842c, gloss: 0xffe8ac, ink: 0x3a2608, boot: 0x4a3212, accessory: 'bandana', cost: 10 },
  { name: 'Cactus Imp', body: 0x77b04a, shade: 0x476e26, gloss: 0xc0e79a, ink: 0x1c2c0c, boot: 0x2c3a16, accessory: 'horns', cost: 16 },
  { name: 'Sandwyrm Hide', body: 0xd08a5a, shade: 0x8e5630, gloss: 0xf4c49c, ink: 0x2e1a0c, boot: 0x3c2614, accessory: 'scarf', cost: 12 },
  { name: 'Sunken Pharaoh', body: 0xe8d060, shade: 0xa8912c, gloss: 0xfff2a8, ink: 0x322a06, boot: 0x443814, accessory: 'crown', heldItem: 'ankh' },
  { name: 'Reef Crab', body: 0xf0714f, shade: 0xa8402a, gloss: 0xffb49c, ink: 0x2e0e08, boot: 0x3c1a12, accessory: 'antenna', cost: 14 },
  { name: 'Archerfish', body: 0x3fa8d8, shade: 0x216d94, gloss: 0x9fdff6, ink: 0x08222e, boot: 0x123844, accessory: 'visor', cost: 14 },
  { name: 'Angler Glow', body: 0x8a5ad0, shade: 0x543492, gloss: 0xc8a8f4, ink: 0x1c0e34, boot: 0x281848, accessory: 'antenna', cost: 18 },
  { name: 'Tide Sovereign', body: 0x2f7fa0, shade: 0x1a5068, gloss: 0x9ad4e8, ink: 0x081e28, boot: 0x123240, accessory: 'cape', heldItem: 'trident' },
  { name: 'Clockwork Hound', body: 0xb08040, shade: 0x74501e, gloss: 0xe8c488, ink: 0x281a08, boot: 0x342414, accessory: 'visor', cost: 14 },
  { name: 'Gargoyle Page', body: 0x707888, shade: 0x434a58, gloss: 0xb4bcc8, ink: 0x14181e, boot: 0x22262e, accessory: 'horns', cost: 16 },
  { name: 'Wall Mimic', body: 0x8a6a4a, shade: 0x584028, gloss: 0xc8a882, ink: 0x201408, boot: 0x2c1e10, accessory: 'cap', cost: 10 },
  { name: 'Dread Champion', body: 0x2a2230, shade: 0x14101c, gloss: 0x7a6a90, ink: 0x000000, boot: 0x1c1626, accessory: 'halo', heldItem: 'keep-blade' },
  { name: 'Howler Ape', body: 0x6a4a28, shade: 0x3e2a14, gloss: 0xc4a070, ink: 0x1a1008, boot: 0x2a1c10, accessory: 'bandana', cost: 10 },
  { name: 'Dart Mosquito', body: 0x8ab03a, shade: 0x4a6a1c, gloss: 0xd4e878, ink: 0x1c2808, boot: 0x2c3a14, accessory: 'antenna', cost: 14 },
  { name: 'Coil Serpent', body: 0x2a6a48, shade: 0x164830, gloss: 0x7ac4a0, ink: 0x0c1c14, boot: 0x1a2c20, accessory: 'scarf', cost: 12 },
  { name: 'Canopy Crown', body: 0x1e4a28, shade: 0x0e2a18, gloss: 0x6ad08a, ink: 0x08140c, boot: 0x142418, accessory: 'crown', heldItem: 'liana-crook' },
  { name: 'Beachcomber', body: 0x58c9e8, shade: 0x2784a8, gloss: 0xb8f2ff, ink: 0x0b3040, boot: 0xc48a42, accessory: 'visor', cost: 12 },
  { name: 'Starfish Scout', body: 0xff9b72, shade: 0xc85848, gloss: 0xffd0b8, ink: 0x4a1818, boot: 0x5a3828, accessory: 'bandana', cost: 14 },
  { name: 'Hermit Hero', body: 0xe8b45e, shade: 0xa86c2c, gloss: 0xffdfa0, ink: 0x402408, boot: 0x704020, accessory: 'cap', cost: 16 },
  { name: 'Crab Crown', body: 0xe85042, shade: 0x982820, gloss: 0xffa090, ink: 0x3a0c08, boot: 0x4a2018, accessory: 'crown', heldItem: 'conch' },
  { name: 'Alley Stray', body: 0x59647f, shade: 0x30394f, gloss: 0xaeb9d8, ink: 0x101522, boot: 0x242b3c, accessory: 'scarf', cost: 14 },
  { name: 'Neon Flyer', body: 0x36b9d4, shade: 0x17677f, gloss: 0x9df1ff, ink: 0x071f2a, boot: 0x182f48, accessory: 'visor', cost: 16 },
  { name: 'Storm Rider', body: 0xb850d8, shade: 0x682a88, gloss: 0xeda8ff, ink: 0x260b38, boot: 0x30204c, accessory: 'bandana', cost: 18 },
  { name: 'Underpass Crown', body: 0x3e8a66, shade: 0x194936, gloss: 0x8bd8b1, ink: 0x071b13, boot: 0x132b22, accessory: 'crown', heldItem: 'trident' },
];

function skinIdForLevel(level: LevelId): string {
  return `level-${level}`;
}

export const SKINS: SkinDef[] = [
  {
    id: DEFAULT_SKIN_ID,
    name: 'Red Square',
    palette: CLASSIC_PALETTE,
    accessory: 'none',
    heldItem: 'none',
  },
  {
    id: PUMPKIN_SKIN_ID,
    name: "Jack-o'-Lantern",
    palette: PUMPKIN_PALETTE,
    accessory: 'none',
    heldItem: 'none',
    motif: 'jack-o-lantern',
  },
  {
    id: HOLLY_SKIN_ID,
    name: 'Holly Hat',
    palette: HOLLY_PALETTE,
    accessory: 'none',
    heldItem: 'candy-cane',
    motif: 'santa-hat',
  },
  ...CAMPAIGN_LEVEL_IDS.map((level, index) => {
    const seed = LEVEL_SKINS[index];
    if (!seed) {
      throw new Error(`Missing skin seed for ${level}`);
    }
    return {
      id: skinIdForLevel(level),
      name: seed.name,
      level,
      cost: seed.cost,
      palette: {
        ink: seed.ink,
        body: seed.body,
        shade: seed.shade,
        gloss: seed.gloss,
        boot: seed.boot,
        bootSole: seed.ink,
      },
      accessory: seed.accessory,
      heldItem: seed.heldItem ?? 'none',
    } satisfies SkinDef;
  }),
];

export function skinById(id: string): SkinDef | undefined {
  return SKINS.find((skin) => skin.id === id);
}

export interface SeasonalSkinSave {
  seenGifts?: readonly string[];
  equippedSkin?: string;
}

function seasonalSkinVisible(skin: SkinDef, seen: readonly string[], equipped: string | undefined): boolean {
  const kept = seen.includes(skin.id) || equipped === skin.id;
  const motif = skin.motif;
  switch (motif) {
    case 'jack-o-lantern':
      return isHalloween() || kept;
    case 'santa-hat':
      return isChristmas() || kept;
    case undefined:
      return true;
    default: {
      const neverMotif: never = motif;
      return neverMotif;
    }
  }
}

/** Shop list for the active edition. A shelved gift stays listed once the save has received it. */
export function shopSkins(owned: SeasonalSkinSave = {}): SkinDef[] {
  const seen = owned.seenGifts ?? [];
  const equipped = owned.equippedSkin;
  if (isClassicMode()) {
    return SKINS.filter((skin) => {
      if (skin.motif) {
        return false;
      }
      if (!skin.level) {
        return true;
      }
      return parseLevelId(skin.level).world <= CLASSIC_WORLD_COUNT;
    });
  }
  return SKINS.filter((skin) => seasonalSkinVisible(skin, seen, equipped));
}

export function skinForLevel(level: LevelId): SkinDef | undefined {
  return skinById(skinIdForLevel(level));
}

export function isBossRewardSkin(skin: SkinDef): boolean {
  return !!skin.level && parseLevelId(skin.level).stage === 4;
}

export function isSkinUnlocked(skin: SkinDef, save: SkinUnlockState): boolean {
  if (!skin.level) {
    return true;
  }
  if (!save.cleared.includes(skin.level)) {
    return false;
  }
  if (isBossRewardSkin(skin)) {
    return true;
  }
  return save.purchasedSkins.includes(skin.id);
}

export function unlockedSkinIds(save: SkinUnlockState): string[] {
  return SKINS.filter((skin) => isSkinUnlocked(skin, save)).map((skin) => skin.id);
}

/** The gift the active season announces. Undefined in classic mode and between seasons. */
export function activeGiftSkinId(): string | undefined {
  if (isChristmas()) {
    return HOLLY_SKIN_ID;
  }
  if (isHalloween()) {
    return PUMPKIN_SKIN_ID;
  }
  return undefined;
}

export function pendingGiftSkinId(seen: readonly string[]): string | undefined {
  const id = activeGiftSkinId();
  if (!id || seen.includes(id)) {
    return undefined;
  }
  return id;
}

/** Stage 1–3 skins that old saves already earned by clearing, before the coin shop existed. */
export function legacyPurchasedSkinIds(cleared: LevelId[]): string[] {
  return SKINS.filter((skin) => {
    if (!skin.level || isBossRewardSkin(skin)) {
      return false;
    }
    return cleared.includes(skin.level);
  }).map((skin) => skin.id);
}

export type SkinShopStatus = 'owned' | 'for-sale' | 'locked-course' | 'locked-boss';

export function skinShopStatus(skin: SkinDef, save: SkinUnlockState): SkinShopStatus {
  if (isSkinUnlocked(skin, save)) {
    return 'owned';
  }
  if (!skin.level) {
    return 'owned';
  }
  if (isBossRewardSkin(skin)) {
    return 'locked-boss';
  }
  if (save.cleared.includes(skin.level)) {
    return 'for-sale';
  }
  return 'locked-course';
}
