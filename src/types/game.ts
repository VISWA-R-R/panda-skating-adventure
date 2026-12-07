export type WorldId =
  | 'icy_city'
  | 'water_chute'
  | 'snowy_town'
  | 'sandstone_canyon'
  | 'elevated_skyline';

export type PowerUpType = 'magnet' | 'shield' | 'multiplier';

export type GamePhase =
  | 'auth'
  | 'menu'
  | 'playing'
  | 'paused'
  | 'summary';

export interface PlayerProfile {
  uid: string;
  displayName: string;
  isGuest: boolean;
  highScore: number;
  bestDistance: number;
  totalRuns: number;
  coins: number;
  diamonds: number;
  mysteryBoxes: number;
  magnetLevel: number;
  shieldLevel: number;
  multiplierLevel: number;
  equippedSled: string;
  equippedCosmetic: string;
  unlockedItems: string[];
}

export interface SledDefinition {
  id: string;
  name: string;
  description: string;
  primaryColor: number;
  accentColor: number;
  style: 'disc' | 'surf' | 'propeller' | 'twin_jet';
  costCoins: number;
  costDiamonds: number;
  vaultOnly?: boolean;
}

export interface CosmeticDefinition {
  id: string;
  name: string;
  description: string;
  costCoins: number;
  costDiamonds: number;
  vaultOnly?: boolean;
}

export interface UpgradeDefinition {
  key: 'magnetLevel' | 'shieldLevel' | 'multiplierLevel';
  powerUp: PowerUpType;
  name: string;
  description: string;
  maxLevel: number;
  baseCostCoins: number;
  baseDurationSec: number;
  durationPerLevelSec: number;
}

export interface MysteryOddsEntry {
  id: string;
  label: string;
  category: 'coins' | 'diamonds' | 'cosmetic' | 'sled';
  probabilityPct: number;
  coins: number;
  diamonds: number;
  itemSlug: string | null;
}

export interface VaultOpenResult {
  rewardId: string;
  label: string;
  category: string;
  coins: number;
  diamonds: number;
  unlockedItem: string | null;
  duplicateConverted: boolean;
}

export interface LeaderboardEntry {
  uid: string;
  displayName: string;
  highScore: number;
  bestDistance: number;
  equippedSled: string;
  source?: 'cloud' | 'local';
}

export interface ActivePowerUps {
  magnetRemaining: number;
  magnetTotal: number;
  shieldActive: boolean;
  shieldRemaining: number;
  shieldTotal: number;
  multiplierRemaining: number;
  multiplierTotal: number;
}

export interface HudSnapshot {
  score: number;
  distance: number;
  coins: number;
  diamonds: number;
  boxes: number;
  speedKmh: number;
  worldId: WorldId;
  worldName: string;
  stageProgressPct: number;
  stageNumber: number;
  airTimeCoins: number;
  airTimeBanner: string | null;
  powerUps: ActivePowerUps;
  collisionFlash: boolean;
}

export interface RunSummary {
  runId: string;
  score: number;
  distance: number;
  coinsCollected: number;
  diamondsCollected: number;
  boxesCollected: number;
  worldReached: string;
  durationSec: number;
  isNewHighScore: boolean;
  previousHighScore: number;
  verified: boolean;
}

export interface GameSettings {
  muted: boolean;
  reducedMotion: boolean;
  tutorialSeen: boolean;
}
