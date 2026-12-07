import type {
  CosmeticDefinition,
  MysteryOddsEntry,
  PlayerProfile,
  SledDefinition,
  UpgradeDefinition,
  WorldId,
} from '../types/game';

export const STAGE_LENGTH_METERS = 450;

export interface WorldTheme {
  id: WorldId;
  name: string;
  skyHex: number;
  fogHex: number;
  groundHex: number;
  accentHex: number;
}

export const WORLDS: WorldTheme[] = [
  {
    id: 'icy_city',
    name: 'Icy City Canal',
    skyHex: 0x7dd3fc,
    fogHex: 0xbae6fd,
    groundHex: 0xe0f2fe,
    accentHex: 0x0284c7,
  },
  {
    id: 'water_chute',
    name: 'Aqua Slide Chute',
    skyHex: 0x60a5fa,
    fogHex: 0x93c5fd,
    groundHex: 0xdbeafe,
    accentHex: 0x0ea5e9,
  },
  {
    id: 'snowy_town',
    name: 'Snowy Windmill Town',
    skyHex: 0x7dd3fc,
    fogHex: 0xe0f2fe,
    groundHex: 0xf1f5f9,
    accentHex: 0xf97316,
  },
  {
    id: 'sandstone_canyon',
    name: 'Frost Canyon',
    skyHex: 0x93c5fd,
    fogHex: 0xfde68a,
    groundHex: 0xfef3c7,
    accentHex: 0xd97706,
  },
  {
    id: 'elevated_skyline',
    name: 'Elevated Skyline',
    skyHex: 0x38bdf8,
    fogHex: 0xcffafe,
    groundHex: 0xe2e8f0,
    accentHex: 0x2563eb,
  },
];

export const SLEDS: SledDefinition[] = [
  {
    id: 'sled_glacier',
    name: 'Glacier Disc',
    description: 'Nimble cobalt ice saucer built for crisp turns.',
    primaryColor: 0x0ea5e9,
    accentColor: 0xe0f2fe,
    style: 'disc',
    costCoins: 0,
    costDiamonds: 0,
  },
  {
    id: 'sled_ruby',
    name: 'Coral Surf Disc',
    description: 'Vibrant magenta-coral sled that pops on bright snow.',
    primaryColor: 0xf43f5e,
    accentColor: 0xfecdd3,
    style: 'disc',
    costCoins: 350,
    costDiamonds: 0,
  },
  {
    id: 'sled_emerald',
    name: 'Emerald Carver',
    description: 'Streamlined lime-mint surf board for water chutes.',
    primaryColor: 0x10b981,
    accentColor: 0xd1fae5,
    style: 'surf',
    costCoins: 750,
    costDiamonds: 0,
  },
  {
    id: 'sled_propeller',
    name: 'Alpine Prop-Craft',
    description: 'Winged glide craft with spinning rear bronze propeller.',
    primaryColor: 0x14b8a6,
    accentColor: 0xf59e0b,
    style: 'propeller',
    costCoins: 1400,
    costDiamonds: 6,
  },
  {
    id: 'sled_aurora',
    name: 'Aurora Jet Sled',
    description: 'Twin-thruster icy jet craft unlocked in shop or Mystery Vault.',
    primaryColor: 0x3b82f6,
    accentColor: 0xfbbf24,
    style: 'twin_jet',
    costCoins: 2200,
    costDiamonds: 14,
  },
];

export const COSMETICS: CosmeticDefinition[] = [
  {
    id: 'cosmetic_none',
    name: 'Classic Panda',
    description: 'Pure fluffy black-and-white panda look.',
    costCoins: 0,
    costDiamonds: 0,
  },
  {
    id: 'cosmetic_scarf',
    name: 'Crimson Scarf',
    description: 'Cozy knitted winter scarf streaming in the wind.',
    costCoins: 450,
    costDiamonds: 0,
  },
  {
    id: 'cosmetic_goggles',
    name: 'Alpine Goggles',
    description: 'Amber snow goggles perched over the panda forehead.',
    costCoins: 900,
    costDiamonds: 4,
  },
  {
    id: 'cosmetic_crown',
    name: 'Glacier Crown',
    description: 'Golden alpine crown for top-tier slope champions.',
    costCoins: 1800,
    costDiamonds: 12,
  },
];

export const UPGRADES: UpgradeDefinition[] = [
  {
    key: 'magnetLevel',
    powerUp: 'magnet',
    name: 'Coin Magnet',
    description: 'Pulls nearby coins and gems toward your panda sled.',
    maxLevel: 5,
    baseCostCoins: 250,
    baseDurationSec: 7,
    durationPerLevelSec: 2.5,
  },
  {
    key: 'shieldLevel',
    powerUp: 'shield',
    name: 'Bubble Shield',
    description: 'Absorbs one obstacle collision without ending your run.',
    maxLevel: 5,
    baseCostCoins: 300,
    baseDurationSec: 8,
    durationPerLevelSec: 2.5,
  },
  {
    key: 'multiplierLevel',
    powerUp: 'multiplier',
    name: '2x Score Boost',
    description: 'Doubles distance and coin score while active.',
    maxLevel: 5,
    baseCostCoins: 350,
    baseDurationSec: 7,
    durationPerLevelSec: 2.5,
  },
];

export const DEFAULT_VAULT_ODDS: MysteryOddsEntry[] = [
  { id: 'coins_small', label: '250 Gold Coins', category: 'coins', probabilityPct: 42, coins: 250, diamonds: 0, itemSlug: null },
  { id: 'coins_jackpot', label: '800 Coin Jackpot', category: 'coins', probabilityPct: 22, coins: 800, diamonds: 0, itemSlug: null },
  { id: 'diamonds_cache', label: '6 Rare Diamonds', category: 'diamonds', probabilityPct: 18, coins: 0, diamonds: 6, itemSlug: null },
  { id: 'cosmetic_scarf', label: 'Crimson Scarf', category: 'cosmetic', probabilityPct: 7, coins: 150, diamonds: 0, itemSlug: 'cosmetic_scarf' },
  { id: 'cosmetic_goggles', label: 'Alpine Goggles', category: 'cosmetic', probabilityPct: 6, coins: 150, diamonds: 0, itemSlug: 'cosmetic_goggles' },
  { id: 'sled_aurora', label: 'Aurora Jet Sled', category: 'sled', probabilityPct: 5, coins: 200, diamonds: 3, itemSlug: 'sled_aurora' },
];

export function getUpgradeCost(upgrade: UpgradeDefinition, currentLevel: number): number {
  return upgrade.baseCostCoins * (currentLevel + 1);
}

export function getPowerUpDuration(upgrade: UpgradeDefinition, level: number): number {
  return upgrade.baseDurationSec + level * upgrade.durationPerLevelSec;
}

export function createDefaultProfile(uid: string, displayName: string, isGuest: boolean): PlayerProfile {
  return {
    uid,
    displayName,
    isGuest,
    highScore: 0,
    bestDistance: 0,
    totalRuns: 0,
    coins: 150,
    diamonds: 2,
    mysteryBoxes: 1,
    magnetLevel: 0,
    shieldLevel: 0,
    multiplierLevel: 0,
    equippedSled: 'sled_glacier',
    equippedCosmetic: 'cosmetic_none',
    unlockedItems: ['sled_glacier', 'cosmetic_none'],
    }
}
