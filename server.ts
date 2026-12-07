import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express from 'express';

const PORT = Number(process.env.PORT || 3000);
const DIST_DIR = path.resolve(process.cwd(), 'dist');
const IS_DEV_RUNNER =
  process.env.npm_lifecycle_event === 'dev' ||
  process.argv.some((arg) => arg.includes('tsx'));
const IS_PROD =
  process.env.NODE_ENV === 'production' ||
  (!IS_DEV_RUNNER && fs.existsSync(path.join(DIST_DIR, 'index.html')));
const SIGNING_SECRET = process.env.RUN_SIGNING_SECRET || crypto.randomBytes(32).toString('hex');

interface RunSessionPayload {
  runId: string;
  uid: string;
  startedAt: number;
  multiplierLevel: number;
}

interface GuestLeaderboardRecord {
  uid: string;
  displayName: string;
  highScore: number;
  bestDistance: number;
  equippedSled: string;
  updatedAt: number;
}

const activeSessions = new Map<string, RunSessionPayload>();
const localLeaderboard = new Map<string, GuestLeaderboardRecord>();

const VAULT_ODDS = [
  { id: 'coins_small', label: '250 Gold Coins', category: 'coins', weight: 42, coins: 250, diamonds: 0, itemSlug: null },
  { id: 'coins_jackpot', label: '800 Coin Jackpot', category: 'coins', weight: 22, coins: 800, diamonds: 0, itemSlug: null },
  { id: 'diamonds_cache', label: '6 Rare Diamonds', category: 'diamonds', weight: 18, coins: 0, diamonds: 6, itemSlug: null },
  { id: 'cosmetic_scarf', label: 'Crimson Scarf', category: 'cosmetic', weight: 7, coins: 150, diamonds: 0, itemSlug: 'cosmetic_scarf' },
  { id: 'cosmetic_goggles', label: 'Alpine Goggles', category: 'cosmetic', weight: 6, coins: 150, diamonds: 0, itemSlug: 'cosmetic_goggles' },
  { id: 'sled_aurora', label: 'Aurora Jet Sled', category: 'sled', weight: 5, coins: 200, diamonds: 3, itemSlug: 'sled_aurora' },
] as const;

function signHmac(data: string): string {
  return crypto.createHmac('sha256', SIGNING_SECRET).update(data).digest('hex').slice(0, 48);
}

function safeStr(val: unknown, maxLen: number, fallback: string): string {
  if (typeof val !== 'string') return fallback;
  const trimmed = val.trim().slice(0, maxLen);
  return trimmed.length > 0 ? trimmed : fallback;
}

function safeInt(val: unknown, min: number, max: number, fallback = 0): number {
  if (typeof val !== 'number' || !Number.isFinite(val)) return fallback;
  return Math.max(min, Math.min(max, Math.floor(val)));
}

function createApp() {
  const app = express();
  app.use(express.json({ limit: '64kb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.post('/api/run/start', (req, res) => {
    const uid = safeStr(req.body?.uid, 128, 'guest_local').replace(/[^a-zA-Z0-9_\-]/g, '_');
    const multiplierLevel = safeInt(req.body?.multiplierLevel, 0, 5, 0);
    const runId = `run_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
    const startedAt = Date.now();
    activeSessions.set(runId, { runId, uid, startedAt, multiplierLevel });

    // Prune stale sessions older than 2 hours
    if (activeSessions.size > 500) {
      const cutoff = startedAt - 2 * 60 * 60 * 1000;
      for (const [key, sess] of activeSessions.entries()) {
        if (sess.startedAt < cutoff) activeSessions.delete(key);
      }
    }

    const tokenSig = signHmac(`${runId}:${uid}:${startedAt}`);
    res.json({ runId, startedAt, tokenSig });
  });

  app.post('/api/run/complete', (req, res) => {
    const runId = safeStr(req.body?.runId, 128, '');
    const uid = safeStr(req.body?.uid, 128, 'guest_local').replace(/[^a-zA-Z0-9_\-]/g, '_');
    const displayName = safeStr(req.body?.displayName, 32, 'Panda Rider');
    const equippedSled = safeStr(req.body?.equippedSled, 40, 'sled_glacier').replace(/[^a-z0-9_\-]/g, '');
    const worldReached = safeStr(req.body?.worldReached, 40, 'Icy City');

    const rawDistance = safeInt(req.body?.distance, 0, 5000000, 0);
    const rawScore = safeInt(req.body?.score, 0, 50000000, 0);
    const rawCoins = safeInt(req.body?.coinsCollected, 0, 25000, 0);
    const rawDiamonds = safeInt(req.body?.diamondsCollected, 0, 100, 0);
    const rawBoxes = safeInt(req.body?.boxesCollected, 0, 20, 0);
    const clientDurationSec = safeInt(req.body?.durationSec, 1, 86400, 1);

    const session = activeSessions.get(runId);
    let verifiedDurationSec = clientDurationSec;
    let multBonus = 1;
    if (session && session.uid === uid) {
      verifiedDurationSec = Math.max(1, Math.round((Date.now() - session.startedAt) / 1000));
      multBonus = 1 + session.multiplierLevel * 0.25;
      activeSessions.delete(runId);
    }

    // Plausibility ceilings based on elapsed time (max ~95 m/s sustained + air bonuses)
    const maxPlausibleDistance = Math.max(120, verifiedDurationSec * 110 + 150);
    const distance = Math.min(rawDistance, maxPlausibleDistance);
    const maxPlausibleCoins = Math.max(30, Math.ceil(distance * 0.85 * multBonus) + 120);
    const coinsCollected = Math.min(rawCoins, maxPlausibleCoins);
    const maxPlausibleDiamonds = Math.max(2, Math.ceil(distance / 250) + 4);
    const diamondsCollected = Math.min(rawDiamonds, maxPlausibleDiamonds);
    const maxPlausibleBoxes = Math.max(1, Math.ceil(distance / 600) + 2);
    const boxesCollected = Math.min(rawBoxes, maxPlausibleBoxes);
    const maxPlausibleScore = Math.max(500, Math.ceil((distance * 15 + coinsCollected * 40) * (multBonus + 1.5)) + 2000);
    const score = Math.min(rawScore, maxPlausibleScore);

    const effectiveRunId = runId || `run_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
    const receiptSig = signHmac(
      `${effectiveRunId}:${uid}:${score}:${distance}:${coinsCollected}:${diamondsCollected}:${boxesCollected}`
    );

    const existing = localLeaderboard.get(uid);
    if (!existing || score > existing.highScore) {
      localLeaderboard.set(uid, {
        uid,
        displayName,
        highScore: score,
        bestDistance: Math.max(existing?.bestDistance ?? 0, distance),
        equippedSled: equippedSled || 'sled_glacier',
        updatedAt: Date.now(),
      });
    }

    res.json({
      verified: true,
      runId: effectiveRunId,
      score,
      distance,
      coinsCollected,
      diamondsCollected,
      boxesCollected,
      worldReached,
      durationSec: verifiedDurationSec,
      receiptSig,
    });
  });

  app.get('/api/vault/odds', (_req, res) => {
    const totalWeight = VAULT_ODDS.reduce((sum, item) => sum + item.weight, 0);
    res.json({
      odds: VAULT_ODDS.map((entry) => ({
        id: entry.id,
        label: entry.label,
        category: entry.category,
        probabilityPct: Math.round((entry.weight / totalWeight) * 100),
        coins: entry.coins,
        diamonds: entry.diamonds,
        itemSlug: entry.itemSlug,
      })),
    });
  });

  app.post('/api/vault/open', (req, res) => {
    const unlockedItems = Array.isArray(req.body?.unlockedItems)
      ? req.body.unlockedItems.filter((x: unknown): x is string => typeof x === 'string').slice(0, 24)
      : [];

    const totalWeight = VAULT_ODDS.reduce((sum, item) => sum + item.weight, 0);
    let roll = crypto.randomInt(0, totalWeight);
    let chosen: (typeof VAULT_ODDS)[number] = VAULT_ODDS[0];
    for (const entry of VAULT_ODDS) {
      if (roll < entry.weight) {
        chosen = entry;
        break;
      }
      roll -= entry.weight;
    }

    const alreadyOwned = chosen.itemSlug !== null && unlockedItems.includes(chosen.itemSlug);
    const bonusCoins = alreadyOwned ? 400 : chosen.coins;
    const bonusDiamonds = alreadyOwned ? 2 : chosen.diamonds;

    res.json({
      rewardId: chosen.id,
      label: alreadyOwned ? `${chosen.label} (Duplicate -> +400 Coins & +2 Diamonds)` : chosen.label,
      category: chosen.category,
      coins: bonusCoins,
      diamonds: bonusDiamonds,
      unlockedItem: alreadyOwned ? null : chosen.itemSlug,
      duplicateConverted: alreadyOwned,
    });
  });

  app.get('/api/leaderboard/local', (_req, res) => {
    const entries = Array.from(localLeaderboard.values())
      .sort((a, b) => b.highScore - a.highScore)
      .slice(0, 20);
    res.json({ entries });
  });

  return app;
}

async function startServer() {
  const app = createApp();

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Panda Glide server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
