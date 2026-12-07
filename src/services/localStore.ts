import { DEFAULT_VAULT_ODDS, createDefaultProfile } from '../config/catalog';
import type { GameSettings, LeaderboardEntry, MysteryOddsEntry, PlayerProfile, VaultOpenResult } from '../types/game';

const GUEST_PROFILE_KEY = 'panda_glide_guest_profile_v1';
const SETTINGS_KEY = 'panda_glide_settings_v1';

export function loadGuestProfile(): PlayerProfile {
  try {
    const raw = localStorage.getItem(GUEST_PROFILE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PlayerProfile>;
      if (parsed && typeof parsed.uid === 'string') {
        return {
          ...createDefaultProfile(parsed.uid, parsed.displayName || 'Panda Guest', true),
          ...parsed,
          isGuest: true,
        };
      }
    }
  } catch {
    // ignore storage errors
  }
  const fresh = createDefaultProfile(`guest_${Math.random().toString(36).slice(2, 10)}`, 'Panda Guest', true);
  saveGuestProfile(fresh);
  return fresh;
}

export function saveGuestProfile(profile: PlayerProfile): void {
  try {
    localStorage.setItem(GUEST_PROFILE_KEY, JSON.stringify({ ...profile, isGuest: true }));
  } catch {
    // ignore quota errors
  }
}

export function clearGuestProfile(): void {
  try {
    localStorage.removeItem(GUEST_PROFILE_KEY);
  } catch {
    // ignore
  }
}

export function loadSettings(): GameSettings {
  const prefersReduced =
    typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<GameSettings>;
      return {
        muted: Boolean(parsed.muted),
        reducedMotion: typeof parsed.reducedMotion === 'boolean' ? parsed.reducedMotion : prefersReduced,
        tutorialSeen: Boolean(parsed.tutorialSeen),
      };
    }
  } catch {
    // ignore
  }
  return {
    muted: false,
    reducedMotion: prefersReduced,
    tutorialSeen: false,
  };
}

export function saveSettings(settings: GameSettings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // ignore
  }
}

export async function startServerRun(uid: string, multiplierLevel: number): Promise<string> {
  try {
    const res = await fetch('/api/run/start', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ uid, multiplierLevel }),
    });
    if (!res.ok) throw new Error('Run start error');
    const data = (await res.json()) as { runId: string };
    return data.runId;
  } catch {
    return `offline_run_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  }
}

export async function verifyRunOnServer(payload: {
  runId: string;
  uid: string;
  displayName: string;
  equippedSled: string;
  worldReached: string;
  score: number;
  distance: number;
  coinsCollected: number;
  diamondsCollected: number;
  boxesCollected: number;
  durationSec: number;
}): Promise<{
  verified: boolean;
  runId: string;
  score: number;
  distance: number;
  coinsCollected: number;
  diamondsCollected: number;
  boxesCollected: number;
  receiptSig: string;
}> {
  try {
    const res = await fetch('/api/run/complete', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (!res.ok) throw new Error('Run verify failed');
    return await res.json();
  } catch {
    return {
      verified: false,
      runId: payload.runId,
      score: payload.score,
      distance: payload.distance,
      coinsCollected: payload.coinsCollected,
      diamondsCollected: payload.diamondsCollected,
      boxesCollected: payload.boxesCollected,
      receiptSig: 'offline_local_receipt',
    };
  }
}

export async function fetchVaultOdds(): Promise<MysteryOddsEntry[]> {
  try {
    const res = await fetch('/api/vault/odds');
    if (!res.ok) throw new Error('Failed to load odds');
    const data = (await res.json()) as { odds: MysteryOddsEntry[] };
    return data.odds;
  } catch {
    return DEFAULT_VAULT_ODDS;
  }
}

export async function openMysteryVaultBox(unlockedItems: string[]): Promise<VaultOpenResult> {
  try {
    const res = await fetch('/api/vault/open', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ unlockedItems }),
    });
    if (!res.ok) throw new Error('Vault open failed');
    return await res.json();
  } catch {
    // Deterministic-safe client fallback when completely offline
    const total = DEFAULT_VAULT_ODDS.reduce((s, o) => s + o.probabilityPct, 0);
    let r = Math.floor(Math.random() * total);
    let chosen = DEFAULT_VAULT_ODDS[0];
    for (const o of DEFAULT_VAULT_ODDS) {
      if (r < o.probabilityPct) {
        chosen = o;
        break;
      }
      r -= o.probabilityPct;
    }
    const alreadyOwned = chosen.itemSlug !== null && unlockedItems.includes(chosen.itemSlug);
    return {
      rewardId: chosen.id,
      label: alreadyOwned ? `${chosen.label} (Duplicate -> +400 Coins & +2 Diamonds)` : chosen.label,
      category: chosen.category,
      coins: alreadyOwned ? 400 : chosen.coins,
      diamonds: alreadyOwned ? 2 : chosen.diamonds,
      unlockedItem: alreadyOwned ? null : chosen.itemSlug,
      duplicateConverted: alreadyOwned,
    };
  }
}

export async function fetchLocalLeaderboard(): Promise<LeaderboardEntry[]> {
  try {
    const res = await fetch('/api/leaderboard/local');
    if (!res.ok) throw new Error('Local leaderboard unavailable');
    const data = (await res.json()) as { entries: LeaderboardEntry[] };
    return (data.entries || []).map((e) => ({ ...e, source: 'local' as const }));
  } catch {
    return [];
  }
}
