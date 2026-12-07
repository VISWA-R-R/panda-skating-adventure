import { initializeApp, type FirebaseApp } from 'firebase/app';
import {
  GoogleAuthProvider,
  getAuth,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type Auth,
  type User,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getFirestore,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
  type Firestore,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import { createDefaultProfile } from '../config/catalog';
import type { LeaderboardEntry, PlayerProfile, RunSummary } from '../types/game';

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

const isConfigValid = Boolean(
  firebaseConfig &&
    firebaseConfig.apiKey &&
    firebaseConfig.projectId &&
    firebaseConfig.projectId !== 'remixed-project-id' &&
    firebaseConfig.firestoreDatabaseId &&
    firebaseConfig.firestoreDatabaseId !== 'remixed-firestore-database-id'
);

let app: FirebaseApp | null = null;
let db: Firestore | null = null;
let auth: Auth | null = null;

if (isConfigValid) {
  try {
    app = initializeApp(firebaseConfig);
    db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
    auth = getAuth(app);
  } catch (err) {
    console.warn('Firebase initialization skipped:', err);
  }
}

export function isFirebaseConfigured(): boolean {
  return Boolean(app && db && auth);
}

export function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth?.currentUser?.uid,
      email: auth?.currentUser?.email,
      emailVerified: auth?.currentUser?.emailVerified,
      isAnonymous: auth?.currentUser?.isAnonymous,
      tenantId: auth?.currentUser?.tenantId,
      providerInfo:
        auth?.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection() {
  if (!db) return;
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration — Firestore appears offline.');
    }
  }
}
void testConnection();

export function subscribeAuth(cb: (user: User | null) => void): () => void {
  if (!auth) {
    cb(null);
    return () => {};
  }
  return onAuthStateChanged(auth, cb);
}

export async function signInWithGooglePopup(): Promise<User> {
  if (!auth) {
    throw new Error('Firebase Authentication is not configured in this environment.');
  }
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  const cred = await signInWithPopup(auth, provider);
  return cred.user;
}

export async function signOutFirebase(): Promise<void> {
  if (!auth) return;
  await signOut(auth);
}

function sanitizeDisplayName(name: string | null | undefined): string {
  const cleaned = (name || 'Panda Rider').trim().slice(0, 32);
  return cleaned.length > 0 ? cleaned : 'Panda Rider';
}

export async function loadOrCreateCloudProfile(
  user: User,
  guestToMerge?: PlayerProfile | null
): Promise<PlayerProfile> {
  if (!db) {
    throw new Error('Firestore is not configured.');
  }
  const uid = user.uid;
  const profileRef = doc(db, 'profiles', uid);
  const leaderboardRef = doc(db, 'leaderboard', uid);

  let snap;
  try {
    snap = await getDoc(profileRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `profiles/${uid}`);
  }

  if (!snap.exists()) {
    const base = createDefaultProfile(uid, sanitizeDisplayName(user.displayName), false);
    const merged: PlayerProfile = guestToMerge
      ? {
          ...base,
          displayName: sanitizeDisplayName(
            guestToMerge.displayName !== 'Panda Guest' ? guestToMerge.displayName : user.displayName
          ),
          highScore: guestToMerge.highScore,
          bestDistance: guestToMerge.bestDistance,
          totalRuns: guestToMerge.totalRuns,
          coins: Math.min(50000, Math.max(base.coins, guestToMerge.coins)),
          diamonds: Math.min(500, Math.max(base.diamonds, guestToMerge.diamonds)),
          mysteryBoxes: Math.min(20, guestToMerge.mysteryBoxes),
          magnetLevel: guestToMerge.magnetLevel,
          shieldLevel: guestToMerge.shieldLevel,
          multiplierLevel: guestToMerge.multiplierLevel,
          equippedSled: guestToMerge.equippedSled,
          equippedCosmetic: guestToMerge.equippedCosmetic,
          unlockedItems: Array.from(new Set([...base.unlockedItems, ...guestToMerge.unlockedItems])).slice(0, 24),
        }
      : base;

    try {
      const batch = writeBatch(db);
      batch.set(profileRef, {
        uid: merged.uid,
        displayName: merged.displayName,
        highScore: merged.highScore,
        bestDistance: merged.bestDistance,
        totalRuns: merged.totalRuns,
        coins: merged.coins,
        diamonds: merged.diamonds,
        mysteryBoxes: merged.mysteryBoxes,
        magnetLevel: merged.magnetLevel,
        shieldLevel: merged.shieldLevel,
        multiplierLevel: merged.multiplierLevel,
        equippedSled: merged.equippedSled,
        equippedCosmetic: merged.equippedCosmetic,
        unlockedItems: merged.unlockedItems,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      batch.set(leaderboardRef, {
        uid: merged.uid,
        displayName: merged.displayName,
        highScore: merged.highScore,
        bestDistance: merged.bestDistance,
        equippedSled: merged.equippedSled,
        updatedAt: serverTimestamp(),
      });
      await batch.commit();
      return merged;
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `profiles/${uid}`);
    }
  }

  const data = snap.data();
  const cloudProfile: PlayerProfile = {
    uid,
    displayName: String(data.displayName || sanitizeDisplayName(user.displayName)),
    isGuest: false,
    highScore: Number(data.highScore || 0),
    bestDistance: Number(data.bestDistance || 0),
    totalRuns: Number(data.totalRuns || 0),
    coins: Number(data.coins || 0),
    diamonds: Number(data.diamonds || 0),
    mysteryBoxes: Number(data.mysteryBoxes || 0),
    magnetLevel: Number(data.magnetLevel || 0),
    shieldLevel: Number(data.shieldLevel || 0),
    multiplierLevel: Number(data.multiplierLevel || 0),
    equippedSled: String(data.equippedSled || 'sled_glacier'),
    equippedCosmetic: String(data.equippedCosmetic || 'cosmetic_none'),
    unlockedItems: Array.isArray(data.unlockedItems) ? data.unlockedItems.map(String) : ['sled_glacier', 'cosmetic_none'],
  };

  // If guest had runs/progress and cloud profile has 0 runs, merge into cloud once
  if (guestToMerge && guestToMerge.totalRuns > 0 && cloudProfile.totalRuns === 0) {
    const merged: PlayerProfile = {
      ...cloudProfile,
      highScore: Math.max(cloudProfile.highScore, guestToMerge.highScore),
      bestDistance: Math.max(cloudProfile.bestDistance, guestToMerge.bestDistance),
      totalRuns: guestToMerge.totalRuns,
      coins: Math.min(cloudProfile.coins + guestToMerge.coins, cloudProfile.coins + 50000),
      diamonds: Math.min(cloudProfile.diamonds + guestToMerge.diamonds, cloudProfile.diamonds + 250),
      mysteryBoxes: Math.min(cloudProfile.mysteryBoxes + guestToMerge.mysteryBoxes, cloudProfile.mysteryBoxes + 20),
      magnetLevel: Math.max(cloudProfile.magnetLevel, guestToMerge.magnetLevel),
      shieldLevel: Math.max(cloudProfile.shieldLevel, guestToMerge.shieldLevel),
      multiplierLevel: Math.max(cloudProfile.multiplierLevel, guestToMerge.multiplierLevel),
      equippedSled: guestToMerge.equippedSled,
      equippedCosmetic: guestToMerge.equippedCosmetic,
      unlockedItems: Array.from(new Set([...cloudProfile.unlockedItems, ...guestToMerge.unlockedItems])).slice(0, 24),
    };
    try {
      const batch = writeBatch(db);
      batch.update(profileRef, {
        displayName: merged.displayName,
        highScore: merged.highScore,
        bestDistance: merged.bestDistance,
        totalRuns: merged.totalRuns,
        coins: merged.coins,
        diamonds: merged.diamonds,
        mysteryBoxes: merged.mysteryBoxes,
        unlockedItems: merged.unlockedItems,
        magnetLevel: merged.magnetLevel,
        shieldLevel: merged.shieldLevel,
        multiplierLevel: merged.multiplierLevel,
        equippedSled: merged.equippedSled,
        equippedCosmetic: merged.equippedCosmetic,
        updatedAt: serverTimestamp(),
      });
      batch.set(leaderboardRef, {
        uid: merged.uid,
        displayName: merged.displayName,
        highScore: merged.highScore,
        bestDistance: merged.bestDistance,
        equippedSled: merged.equippedSled,
        updatedAt: serverTimestamp(),
      });
      await batch.commit();
      return merged;
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `profiles/${uid}`);
    }
  }

  return cloudProfile;
}

export async function syncRunToCloud(
  updatedProfile: PlayerProfile,
  summary: RunSummary,
  receiptSig: string
): Promise<void> {
  if (!db || !auth?.currentUser) return;
  const uid = auth.currentUser.uid;
  const profileRef = doc(db, 'profiles', uid);
  const leaderboardRef = doc(db, 'leaderboard', uid);
  const runRef = doc(db, 'runs', summary.runId);

  try {
    const batch = writeBatch(db);
    batch.update(profileRef, {
      displayName: updatedProfile.displayName,
      highScore: updatedProfile.highScore,
      bestDistance: updatedProfile.bestDistance,
      totalRuns: updatedProfile.totalRuns,
      coins: updatedProfile.coins,
      diamonds: updatedProfile.diamonds,
      mysteryBoxes: updatedProfile.mysteryBoxes,
      updatedAt: serverTimestamp(),
    });
    batch.set(leaderboardRef, {
      uid,
      displayName: updatedProfile.displayName,
      highScore: updatedProfile.highScore,
      bestDistance: updatedProfile.bestDistance,
      equippedSled: updatedProfile.equippedSled,
      updatedAt: serverTimestamp(),
    });
    batch.set(runRef, {
      runId: summary.runId,
      uid,
      score: summary.score,
      distance: summary.distance,
      coinsCollected: summary.coinsCollected,
      diamondsCollected: summary.diamondsCollected,
      boxesCollected: summary.boxesCollected,
      worldReached: summary.worldReached,
      durationSec: summary.durationSec,
      receiptSig,
      createdAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `profiles/${uid}`);
  }
}

export async function syncShopPurchaseToCloud(updated: PlayerProfile): Promise<void> {
  if (!db || !auth?.currentUser) return;
  const uid = auth.currentUser.uid;
  try {
    await updateDoc(doc(db, 'profiles', uid), {
      coins: updated.coins,
      diamonds: updated.diamonds,
      magnetLevel: updated.magnetLevel,
      shieldLevel: updated.shieldLevel,
      multiplierLevel: updated.multiplierLevel,
      unlockedItems: updated.unlockedItems,
      equippedSled: updated.equippedSled,
      equippedCosmetic: updated.equippedCosmetic,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `profiles/${uid}`);
  }
}

export async function syncEquipToCloud(updated: PlayerProfile): Promise<void> {
  if (!db || !auth?.currentUser) return;
  const uid = auth.currentUser.uid;
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'profiles', uid), {
      displayName: updated.displayName,
      equippedSled: updated.equippedSled,
      equippedCosmetic: updated.equippedCosmetic,
      updatedAt: serverTimestamp(),
    });
    batch.set(
      doc(db, 'leaderboard', uid),
      {
        uid,
        displayName: updated.displayName,
        highScore: updated.highScore,
        bestDistance: updated.bestDistance,
        equippedSled: updated.equippedSled,
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `profiles/${uid}`);
  }
}

export async function syncVaultOpenToCloud(updated: PlayerProfile): Promise<void> {
  if (!db || !auth?.currentUser) return;
  const uid = auth.currentUser.uid;
  try {
    await updateDoc(doc(db, 'profiles', uid), {
      mysteryBoxes: updated.mysteryBoxes,
      coins: updated.coins,
      diamonds: updated.diamonds,
      unlockedItems: updated.unlockedItems,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `profiles/${uid}`);
  }
}

export async function fetchCloudLeaderboard(): Promise<LeaderboardEntry[]> {
  if (!db || !auth?.currentUser) return [];
  const path = 'leaderboard';
  try {
    const q = query(collection(db, path), orderBy('highScore', 'desc'), limit(20));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        uid: String(data.uid || d.id),
        displayName: String(data.displayName || 'Panda Rider'),
        highScore: Number(data.highScore || 0),
        bestDistance: Number(data.bestDistance || 0),
        equippedSled: String(data.equippedSled || 'sled_glacier'),
        source: 'cloud' as const,
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}
