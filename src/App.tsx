import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Coins,
  Gem,
  Gift,
  HelpCircle,
  Link2,
  LogOut,
  Play,
  Settings,
  ShoppingBag,
  Trophy,
  User,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { GameHud } from './components/GameHud';
import { LeaderboardModal } from './components/LeaderboardModal';
import { PauseModal, RunSummaryModal } from './components/RunModals';
import { SettingsModal, TutorialModal } from './components/SettingsAndTutorial';
import { ShopModal } from './components/ShopModal';
import { VaultModal } from './components/VaultModal';
import { COSMETICS, SLEDS, getUpgradeCost } from './config/catalog';
import { PandaRunnerEngine } from './game/PandaRunnerEngine';
import { soundEngine } from './game/audio';
import {
  fetchCloudLeaderboard,
  isFirebaseConfigured,
  loadOrCreateCloudProfile,
  signInWithGooglePopup,
  signOutFirebase,
  subscribeAuth,
  syncEquipToCloud,
  syncRunToCloud,
  syncShopPurchaseToCloud,
  syncVaultOpenToCloud,
} from './services/firebaseClient';
import {
  clearGuestProfile,
  fetchLocalLeaderboard,
  loadGuestProfile,
  loadSettings,
  openMysteryVaultBox,
  saveGuestProfile,
  saveSettings,
  startServerRun,
  verifyRunOnServer,
} from './services/localStore';
import type {
  GamePhase,
  GameSettings,
  HudSnapshot,
  LeaderboardEntry,
  PlayerProfile,
  RunSummary,
  UpgradeDefinition,
  VaultOpenResult,
} from './types/game';

const INITIAL_HUD: HudSnapshot = {
  score: 0,
  distance: 0,
  coins: 0,
  diamonds: 0,
  boxes: 0,
  speedKmh: 72,
  worldId: 'icy_city',
  worldName: 'Icy City Canal',
  stageProgressPct: 0,
  stageNumber: 1,
  airTimeCoins: 0,
  airTimeBanner: null,
  powerUps: {
    magnetRemaining: 0,
    magnetTotal: 8,
    shieldActive: false,
    shieldRemaining: 0,
    shieldTotal: 8,
    multiplierRemaining: 0,
    multiplierTotal: 8,
  },
  collisionFlash: false,
};

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<PandaRunnerEngine | null>(null);

  const [profile, setProfile] = useState<PlayerProfile>(() => loadGuestProfile());
  const [phase, setPhase] = useState<GamePhase>('auth');
  const [settings, setSettings] = useState<GameSettings>(() => loadSettings());
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [summary, setSummary] = useState<RunSummary | null>(null);

  const [activeModal, setActiveModal] = useState<null | 'shop' | 'vault' | 'leaderboard' | 'settings' | 'tutorial'>(
    null
  );
  const [authBusy, setAuthBusy] = useState(false);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [webglNotice, setWebglNotice] = useState<string | null>(null);

  const [vaultOpening, setVaultOpening] = useState(false);
  const [lastVaultReward, setLastVaultReward] = useState<VaultOpenResult | null>(null);

  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [lbLoading, setLbLoading] = useState(false);
  const [lbError, setLbError] = useState<string | null>(null);

  const profileRef = useRef(profile);
  profileRef.current = profile;
  const phaseRef = useRef(phase);
  phaseRef.current = phase;
  const activeRunIdRef = useRef<string>('');
  const guestModeChosenRef = useRef(false);

  const firebaseAvailable = isFirebaseConfigured();

  // Keep audio & reduced-motion synced
  useEffect(() => {
    soundEngine.setMuted(settings.muted);
    saveSettings(settings);
    engineRef.current?.setReducedMotion(settings.reducedMotion);
  }, [settings]);

  // Helper to persist profile locally (guest) or update state
  const commitProfile = useCallback((next: PlayerProfile) => {
    setProfile(next);
    if (next.isGuest) {
      saveGuestProfile(next);
    }
  }, []);

  // Subscribe to Firebase Auth state when configured
  useEffect(() => {
    if (!firebaseAvailable) return;
    const unsub = subscribeAuth(async (user) => {
      if (!user) return;
      try {
        const guestCandidate = profileRef.current.isGuest ? profileRef.current : null;
        const cloud = await loadOrCreateCloudProfile(user, guestCandidate);
        if (guestCandidate && guestCandidate.totalRuns > 0) {
          clearGuestProfile();
        }
        setProfile(cloud);
        setPhase((cur) => (cur === 'auth' ? 'menu' : cur));
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Unable to sync Google profile.';
        setStatusNotice(msg.includes('permission') ? 'Cloud sync denied by security rules.' : msg);
      }
    });
    return unsub;
  }, [firebaseAvailable]);

  // Mount Three.js Engine once
  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount) return;

    const engine = new PandaRunnerEngine(mount, profileRef.current, {
      onHudUpdate: (snapshot) => setHud(snapshot),
      onPauseRequest: () => {
        setPhase((prev) => {
          if (prev === 'playing') {
            engine.setPhase('paused');
            return 'paused';
          }
          if (prev === 'paused') {
            engine.setPhase('playing');
            return 'playing';
          }
          return prev;
        });
      },
      onWebGLContextIssue: (msg) => setWebglNotice(msg),
      onRunEnd: async (raw) => {
        const curProfile = profileRef.current;
        const prevHigh = curProfile.highScore;
        const runId = activeRunIdRef.current || `run_${Date.now()}`;

        const verified = await verifyRunOnServer({
          runId,
          uid: curProfile.uid,
          displayName: curProfile.displayName,
          equippedSled: curProfile.equippedSled,
          worldReached: raw.worldReached,
          score: raw.score,
          distance: raw.distance,
          coinsCollected: raw.coinsCollected,
          diamondsCollected: raw.diamondsCollected,
          boxesCollected: raw.boxesCollected,
          durationSec: raw.durationSec,
        });

        const isNewHighScore = verified.score > prevHigh;
        const runSummary: RunSummary = {
          runId: verified.runId,
          score: verified.score,
          distance: verified.distance,
          coinsCollected: verified.coinsCollected,
          diamondsCollected: verified.diamondsCollected,
          boxesCollected: verified.boxesCollected,
          worldReached: raw.worldReached,
          durationSec: raw.durationSec,
          isNewHighScore,
          previousHighScore: prevHigh,
          verified: verified.verified,
        };

        const updated: PlayerProfile = {
          ...curProfile,
          highScore: Math.max(curProfile.highScore, verified.score),
          bestDistance: Math.max(curProfile.bestDistance, verified.distance),
          totalRuns: curProfile.totalRuns + 1,
          coins: curProfile.coins + verified.coinsCollected,
          diamonds: curProfile.diamonds + verified.diamondsCollected,
          mysteryBoxes: curProfile.mysteryBoxes + verified.boxesCollected,
        };

        commitProfile(updated);
        setSummary(runSummary);
        setPhase('summary');

        if (!updated.isGuest && firebaseAvailable) {
          syncRunToCloud(updated, runSummary, verified.receiptSig).catch((err) => {
            console.warn('Cloud run sync failed, saved locally:', err);
            setStatusNotice('Offline or cloud error — run saved on this device.');
          });
        }
      },
    });

    engine.setReducedMotion(settings.reducedMotion);
    engine.setPhase(phaseRef.current);
    engineRef.current = engine;

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, [commitProfile, firebaseAvailable]);

  // Sync profile & phase to Three.js engine
  useEffect(() => {
    engineRef.current?.syncProfile(profile);
  }, [profile]);

  useEffect(() => {
    engineRef.current?.setPhase(phase);
  }, [phase]);

  const handlePlayAsGuest = () => {
    guestModeChosenRef.current = true;
    const guest = loadGuestProfile();
    commitProfile(guest);
    setPhase('menu');
    if (!settings.tutorialSeen) {
      setActiveModal('tutorial');
    }
  };

  const handleGoogleSignIn = async () => {
    if (!firebaseAvailable) {
      setStatusNotice('Firebase is not configured yet. Play as Guest to enjoy offline mode.');
      return;
    }
    setAuthBusy(true);
    setStatusNotice(null);
    try {
      const user = await signInWithGooglePopup();
      const guestCandidate = profile.isGuest ? profile : null;
      const cloud = await loadOrCreateCloudProfile(user, guestCandidate);
      if (guestCandidate && guestCandidate.totalRuns > 0) {
        clearGuestProfile();
        setStatusNotice('Google account linked! Your guest coins, upgrades, and high score were preserved.');
      }
      setProfile(cloud);
      setPhase('menu');
      if (!settings.tutorialSeen) {
        setActiveModal('tutorial');
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Google Sign-In cancelled.';
      setStatusNotice(msg);
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSignOut = async () => {
    await signOutFirebase();
    const guest = loadGuestProfile();
    setProfile(guest);
    setPhase('auth');
    setActiveModal(null);
  };

  const startRun = async () => {
    setSummary(null);
    setActiveModal(null);
    setPhase('playing');
    engineRef.current?.startNewRun();
    activeRunIdRef.current = await startServerRun(profile.uid, profile.multiplierLevel);
  };

  const handlePauseToggle = () => {
    if (phase === 'playing') {
      setPhase('paused');
    } else if (phase === 'paused') {
      setPhase('playing');
    }
  };

  const handleReturnMenu = () => {
    setSummary(null);
    setActiveModal(null);
    setPhase('menu');
  };

  const handleUpgrade = async (up: UpgradeDefinition) => {
    const curLevel = profile[up.key];
    if (curLevel >= up.maxLevel) return;
    const cost = getUpgradeCost(up, curLevel);
    if (profile.coins < cost) return;

    const updated: PlayerProfile = {
      ...profile,
      coins: profile.coins - cost,
      [up.key]: curLevel + 1,
    };
    commitProfile(updated);
    soundEngine.playPowerUp();
    if (!updated.isGuest && firebaseAvailable) {
      syncShopPurchaseToCloud(updated).catch(() => setStatusNotice('Could not sync upgrade to cloud right now.'));
    }
  };

  const handleBuyOrEquipSled = async (sledId: string) => {
    const def = SLEDS.find((s) => s.id === sledId);
    if (!def) return;
    const owned = profile.unlockedItems.includes(sledId);
    if (owned) {
      const updated = { ...profile, equippedSled: sledId };
      commitProfile(updated);
      soundEngine.playCoin();
      if (!updated.isGuest && firebaseAvailable) {
        syncEquipToCloud(updated).catch(() => {});
      }
      return;
    }
    if (profile.coins < def.costCoins || profile.diamonds < def.costDiamonds) return;
    const updated: PlayerProfile = {
      ...profile,
      coins: profile.coins - def.costCoins,
      diamonds: profile.diamonds - def.costDiamonds,
      unlockedItems: [...profile.unlockedItems, sledId],
      equippedSled: sledId,
    };
    commitProfile(updated);
    soundEngine.playPowerUp();
    if (!updated.isGuest && firebaseAvailable) {
      syncShopPurchaseToCloud(updated).catch(() => {});
    }
  };

  const handleBuyOrEquipCosmetic = async (cosmeticId: string) => {
    const def = COSMETICS.find((c) => c.id === cosmeticId);
    if (!def) return;
    const owned = profile.unlockedItems.includes(cosmeticId);
    if (owned) {
      const updated = { ...profile, equippedCosmetic: cosmeticId };
      commitProfile(updated);
      soundEngine.playCoin();
      if (!updated.isGuest && firebaseAvailable) {
        syncEquipToCloud(updated).catch(() => {});
      }
      return;
    }
    if (profile.coins < def.costCoins || profile.diamonds < def.costDiamonds) return;
    const updated: PlayerProfile = {
      ...profile,
      coins: profile.coins - def.costCoins,
      diamonds: profile.diamonds - def.costDiamonds,
      unlockedItems: [...profile.unlockedItems, cosmeticId],
      equippedCosmetic: cosmeticId,
    };
    commitProfile(updated);
    soundEngine.playPowerUp();
    if (!updated.isGuest && firebaseAvailable) {
      syncShopPurchaseToCloud(updated).catch(() => {});
    }
  };

  const handleOpenBox = async () => {
    if (profile.mysteryBoxes <= 0 || vaultOpening) return;
    setVaultOpening(true);
    try {
      const reward = await openMysteryVaultBox(profile.unlockedItems);
      setLastVaultReward(reward);
      const nextUnlocked =
        reward.unlockedItem && !profile.unlockedItems.includes(reward.unlockedItem)
          ? [...profile.unlockedItems, reward.unlockedItem]
          : profile.unlockedItems;

      const updated: PlayerProfile = {
        ...profile,
        mysteryBoxes: Math.max(0, profile.mysteryBoxes - 1),
        coins: profile.coins + reward.coins,
        diamonds: profile.diamonds + reward.diamonds,
        unlockedItems: nextUnlocked,
      };
      commitProfile(updated);
      soundEngine.playStageClear();
      if (!updated.isGuest && firebaseAvailable) {
        syncVaultOpenToCloud(updated).catch(() => {});
      }
    } finally {
      setVaultOpening(false);
    }
  };

  const openLeaderboard = async () => {
    setActiveModal('leaderboard');
    setLbLoading(true);
    setLbError(null);
    try {
      const localEntries = await fetchLocalLeaderboard();
      let cloudEntries: LeaderboardEntry[] = [];
      if (!profile.isGuest && firebaseAvailable) {
        cloudEntries = await fetchCloudLeaderboard();
      }
      const mergedMap = new Map<string, LeaderboardEntry>();
      for (const item of [...localEntries, ...cloudEntries]) {
        const existing = mergedMap.get(item.uid);
        if (!existing || item.highScore > existing.highScore) {
          mergedMap.set(item.uid, item);
        }
      }
      // Always include current player's own best if > 0
      if (profile.highScore > 0) {
        const existingSelf = mergedMap.get(profile.uid);
        if (!existingSelf || profile.highScore > existingSelf.highScore) {
          mergedMap.set(profile.uid, {
            uid: profile.uid,
            displayName: profile.displayName,
            highScore: profile.highScore,
            bestDistance: profile.bestDistance,
            equippedSled: profile.equippedSled,
          });
        }
      }
      const sorted = Array.from(mergedMap.values()).sort((a, b) => b.highScore - a.highScore);
      setLeaderboard(sorted);
    } catch (err) {
      setLbError(err instanceof Error ? err.message : 'Unable to load leaderboard.');
    } finally {
      setLbLoading(false);
    }
  };

  return (
    <div className="relative w-full h-full overflow-hidden bg-slate-950">
      {/* Dedicated Isolated WebGL Viewport Container */}
      <div ref={canvasMountRef} className="fixed inset-0 z-0" />

      {/* Notice / WebGL Toast */}
      {(statusNotice || webglNotice) && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-50 max-w-md w-[92%] bg-slate-900/95 border border-sky-400/40 rounded-xl px-4 py-2.5 text-xs text-slate-100 flex items-center justify-between gap-3 shadow-xl">
          <span>{webglNotice || statusNotice}</span>
          <button
            type="button"
            onClick={() => {
              setStatusNotice(null);
              setWebglNotice(null);
            }}
            className="text-sky-300 font-semibold shrink-0"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* PHASE: AUTH SCREEN (keeps 3D Panda orbiting in center-top) */}
      {phase === 'auth' && (
        <div className="fixed inset-0 z-20 flex flex-col justify-between p-4 sm:p-8 pointer-events-none">
          <div className="max-w-lg">
            <h1 className="font-display text-4xl sm:text-5xl font-extrabold text-white drop-shadow-md tracking-tight">
              Panda Glide
            </h1>
            <p className="text-sm sm:text-base text-slate-100 mt-1.5 drop-shadow">
              Carve icy city canals, water chutes, snowy villages, and frost canyons on your custom panda sled.
            </p>
          </div>

          <div className="max-w-sm w-full bg-slate-950/88 border border-white/15 rounded-2xl p-5 space-y-3 shadow-2xl pointer-events-auto">
            {firebaseAvailable ? (
              <button
                type="button"
                disabled={authBusy}
                onClick={handleGoogleSignIn}
                className="w-full py-3 px-4 rounded-xl bg-sky-500 hover:bg-sky-400 disabled:opacity-60 text-slate-950 font-semibold text-sm flex items-center justify-center gap-2 transition-colors"
              >
                <User className="w-4 h-4" />
                <span>{authBusy ? 'Signing in...' : 'Sign in with Google'}</span>
              </button>
            ) : (
              <div className="text-xs text-amber-200 bg-amber-950/60 border border-amber-500/30 rounded-xl px-3 py-2">
                Firebase credentials not configured — guest & offline play enabled.
              </div>
            )}

            <button
              type="button"
              onClick={handlePlayAsGuest}
              className="w-full py-3 px-4 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-semibold text-sm transition-colors"
            >
              Play as Guest
            </button>
            <p className="text-xs text-slate-400 text-center">
              Guest progress saves on this device and can link to Google anytime.
            </p>
          </div>
        </div>
      )}

      {/* PHASE: MAIN MENU */}
      {phase === 'menu' && (
        <div className="fixed inset-0 z-20 flex flex-col justify-between p-3 sm:p-6 pointer-events-none">
          {/* Top Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 pointer-events-auto">
            <div className="bg-slate-950/85 border border-white/15 rounded-2xl px-4 py-2.5 flex items-center gap-3 shadow-lg">
              <div className="min-w-0">
                <div className="text-sm font-bold text-white truncate max-w-[160px]">{profile.displayName}</div>
                <div className="text-xs text-slate-300 font-mono-num">
                  Best {profile.highScore.toLocaleString()} · Runs {profile.totalRuns}
                </div>
              </div>
              {profile.isGuest && firebaseAvailable ? (
                <button
                  type="button"
                  disabled={authBusy}
                  onClick={handleGoogleSignIn}
                  className="px-3 py-1.5 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0"
                >
                  <Link2 className="w-3.5 h-3.5" />
                  <span>Link Google</span>
                </button>
              ) : !profile.isGuest ? (
                <button
                  type="button"
                  onClick={handleSignOut}
                  aria-label="Sign out"
                  className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              ) : null}
            </div>

            <div className="flex items-center gap-2">
              <div className="bg-slate-950/85 border border-white/15 rounded-2xl px-3.5 py-2 flex items-center gap-4 text-sm font-mono-num shadow-lg">
                <span className="flex items-center gap-1.5 text-amber-300 font-semibold">
                  <Coins className="w-4 h-4" />
                  {profile.coins.toLocaleString()}
                </span>
                <span className="flex items-center gap-1.5 text-sky-300 font-semibold">
                  <Gem className="w-4 h-4" />
                  {profile.diamonds.toLocaleString()}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setSettings((s) => ({ ...s, muted: !s.muted }))}
                aria-label={settings.muted ? 'Unmute audio' : 'Mute audio'}
                className="w-11 h-11 rounded-xl bg-slate-950/85 hover:bg-slate-900 border border-white/15 text-white flex items-center justify-center"
              >
                {settings.muted ? <VolumeX className="w-5 h-5" /> : <Volume2 className="w-5 h-5" />}
              </button>
              <button
                type="button"
                onClick={() => setActiveModal('settings')}
                aria-label="Open settings"
                className="w-11 h-11 rounded-xl bg-slate-950/85 hover:bg-slate-900 border border-white/15 text-white flex items-center justify-center"
              >
                <Settings className="w-5 h-5" />
              </button>
              <button
                type="button"
                onClick={() => setActiveModal('tutorial')}
                aria-label="How to play"
                className="w-11 h-11 rounded-xl bg-slate-950/85 hover:bg-slate-900 border border-white/15 text-white flex items-center justify-center"
              >
                <HelpCircle className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Bottom Unified Dock (keeps 3D Panda center unobstructed!) */}
          <div className="mx-auto w-full max-w-2xl bg-slate-950/88 border border-white/15 rounded-2xl p-3 shadow-2xl pointer-events-auto">
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
              <button
                type="button"
                onClick={startRun}
                className="col-span-2 sm:col-span-2 py-3 px-4 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-display font-bold text-base flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
              >
                <Play className="w-5 h-5 fill-current" />
                <span>Play Run</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveModal('shop')}
                className="py-3 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
              >
                <ShoppingBag className="w-4 h-4 text-amber-300" />
                <span>Shop</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveModal('vault')}
                className="py-3 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
              >
                <Gift className="w-4 h-4 text-violet-300" />
                <span>Vault ({profile.mysteryBoxes})</span>
              </button>
              <button
                type="button"
                onClick={openLeaderboard}
                className="col-span-2 sm:col-span-1 py-3 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
              >
                <Trophy className="w-4 h-4 text-sky-300" />
                <span>Ranks</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* PHASE: PLAYING HUD */}
      {phase === 'playing' && (
        <GameHud
          hud={hud}
          muted={settings.muted}
          onToggleMute={() => setSettings((s) => ({ ...s, muted: !s.muted }))}
          onPause={handlePauseToggle}
          onRestart={startRun}
          onOpenSettings={() => {
            setPhase('paused');
            setActiveModal('settings');
          }}
          onAction={(act) => engineRef.current?.triggerAction(act)}
        />
      )}

      {/* PHASE: PAUSED */}
      {phase === 'paused' && !activeModal && (
        <PauseModal
          onResume={() => setPhase('playing')}
          onRestart={startRun}
          onOpenSettings={() => setActiveModal('settings')}
          onReturnMenu={handleReturnMenu}
        />
      )}

      {/* PHASE: SUMMARY */}
      {phase === 'summary' && summary && (
        <RunSummaryModal summary={summary} onRetry={startRun} onReturnMenu={handleReturnMenu} />
      )}

      {/* MODALS */}
      {activeModal === 'shop' && (
        <ShopModal
          profile={profile}
          onClose={() => setActiveModal(null)}
          onUpgrade={handleUpgrade}
          onBuyOrEquipSled={handleBuyOrEquipSled}
          onBuyOrEquipCosmetic={handleBuyOrEquipCosmetic}
        />
      )}

      {activeModal === 'vault' && (
        <VaultModal
          profile={profile}
          opening={vaultOpening}
          lastReward={lastVaultReward}
          onOpenBox={handleOpenBox}
          onClose={() => setActiveModal(null)}
        />
      )}

      {activeModal === 'leaderboard' && (
        <LeaderboardModal
          entries={leaderboard}
          loading={lbLoading}
          error={lbError}
          currentUid={profile.uid}
          isGuest={profile.isGuest}
          onClose={() => setActiveModal(null)}
        />
      )}

      {activeModal === 'settings' && (
        <SettingsModal
          settings={settings}
          onUpdate={(next) => setSettings(next)}
          onClose={() => setActiveModal(null)}
        />
      )}

      {activeModal === 'tutorial' && (
        <TutorialModal
          onDismiss={() => {
            setSettings((s) => ({ ...s, tutorialSeen: true }));
            setActiveModal(null);
          }}
        />
      )}
    </div>
  );
}
