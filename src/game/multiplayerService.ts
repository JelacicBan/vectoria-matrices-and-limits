import {
  Timestamp,
  addDoc,
  collection,
  deleteField,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  type Unsubscribe,
} from 'firebase/firestore';
import { OperationType, auth, db, handleFirestoreError } from '../firebase/client';
import type { LaneSide } from './laneEngine';

export type MultiplayerMode = 'pvp_1v1' | 'coop_2v2';

export interface MultiplayerRoom {
  code: string;
  mode: MultiplayerMode;
  status: 'waiting' | 'playing' | 'pending_finish' | 'finished';
  arenaIndex: number;
  hostUid: string;
  hostName: string;
  hostLevel: number;
  guestUid?: string;
  guestName?: string;
  guestLevel?: number;
  createdAt?: unknown;
  startedAt?: unknown;
  finishRequestedBy?: string;
  winnerUid?: string;
  finishedAt?: unknown;
}

export interface RoomActionEvent {
  id?: string;
  senderUid: string;
  kind: 'card' | 'ult';
  cardId: string;
  cardLevel: number;
  lane: LaneSide;
  multiplier: number;
  isSuperCrit: boolean;
  createdAt?: unknown;
}

export interface LeaderboardEntry {
  uid: string;
  displayName: string;
  mpWins: number;
  mpMatches: number;
  lastScoredRoomCode: string;
  lastScoredAt?: unknown;
  updatedAt?: unknown;
}

const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function generateRoomCode(): string {
  let code = '';
  for (let i = 0; i < 6; i += 1) {
    code += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
  }
  return code;
}

export async function createMultiplayerRoom(
  mode: MultiplayerMode,
  arenaIndex: number,
  hostLevel: number,
): Promise<MultiplayerRoom> {
  const user = auth.currentUser;
  if (!user) throw new Error('Bitte zuerst mit Google anmelden.');

  const code = generateRoomCode();
  const displayName = (user.displayName || 'Held').slice(0, 32);
  const room: MultiplayerRoom = {
    code,
    mode,
    status: 'waiting',
    arenaIndex: Math.max(0, Math.min(5, arenaIndex)),
    hostUid: user.uid,
    hostName: displayName,
    hostLevel: Math.max(1, Math.min(99, hostLevel)),
    createdAt: serverTimestamp(),
  };

  const path = `rooms/${code}`;
  try {
    await setDoc(doc(db, 'rooms', code), room);
    return room;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function joinMultiplayerRoom(
  rawCode: string,
  guestLevel: number,
): Promise<MultiplayerRoom> {
  const user = auth.currentUser;
  if (!user) throw new Error('Bitte zuerst mit Google anmelden.');

  const code = rawCode.trim().toUpperCase();
  if (!/^[A-Z2-9]{6}$/.test(code)) {
    throw new Error('Bitte einen gültigen 6-stelligen Raum-Code eingeben.');
  }

  const path = `rooms/${code}`;
  try {
    const ref = doc(db, 'rooms', code);
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      throw new Error(`Raum ${code} wurde nicht gefunden.`);
    }
    const data = snap.data() as MultiplayerRoom;
    if (data.hostUid === user.uid || data.guestUid === user.uid) {
      return data;
    }
    if (data.status !== 'waiting' || data.guestUid) {
      throw new Error(`Raum ${code} ist bereits voll oder gestartet.`);
    }

    const guestName = (user.displayName || 'Gast').slice(0, 32);
    const clampedLevel = Math.max(1, Math.min(99, guestLevel));
    await updateDoc(ref, {
      guestUid: user.uid,
      guestName,
      guestLevel: clampedLevel,
      startedAt: serverTimestamp(),
      status: 'playing',
    });
    return {
      ...data,
      guestUid: user.uid,
      guestName,
      guestLevel: clampedLevel,
      status: 'playing',
    };
  } catch (err) {
    if (
      err instanceof Error &&
      (err.message.includes('nicht gefunden') ||
        err.message.includes('bereits voll') ||
        err.message.includes('6-stelligen'))
    ) {
      throw err;
    }
    if (err instanceof Error && err.message.toLowerCase().includes('permission')) {
      throw new Error(`Raum ${code} ist bereits voll oder nicht mehr verfügbar.`);
    }
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

/**
 * Rejects a premature or disputed pending_finish proposal from the other participant,
 * reverting the room cleanly back to 'playing' and stripping finishRequestedBy & winnerUid.
 */
export async function rejectPendingRoomFinish(code: string): Promise<void> {
  const user = auth.currentUser;
  if (!user) return;
  const ref = doc(db, 'rooms', code);
  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) return;
    const data = snap.data() as MultiplayerRoom;
    if (data.status === 'pending_finish' && data.finishRequestedBy && data.finishRequestedBy !== user.uid) {
      await updateDoc(ref, {
        status: 'playing',
        finishRequestedBy: deleteField(),
        winnerUid: deleteField(),
      });
    }
  } catch {
    // Ignore benign races if state already transitioned
  }
}

/**
 * Two-party room completion protocol with winner verification:
 * - If room is 'playing', proposes 'pending_finish' with winnerUid (or self-resigns immediately in 1v1 if lost).
 * - If room is already 'pending_finish' by the other participant:
 *   - Confirms 'finished' ONLY when data.winnerUid matches our local expectedWinnerUid!
 *   - Otherwise rejects the disputed proposal back to 'playing'.
 */
export async function finalizeMultiplayerRoom(
  code: string,
  wonLocally: boolean,
): Promise<MultiplayerRoom | null> {
  const user = auth.currentUser;
  if (!user) return null;
  const ref = doc(db, 'rooms', code);
  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) return null;
    const data = snap.data() as MultiplayerRoom;
    if (data.status === 'finished') return data;

    const opponentUid = data.hostUid === user.uid ? data.guestUid : data.hostUid;
    const expectedWinnerUid =
      data.mode === 'coop_2v2'
        ? wonLocally
          ? 'COOP_WIN'
          : 'BOSS_WIN'
        : wonLocally
          ? user.uid
          : opponentUid || '';

    if (data.status === 'pending_finish' && data.finishRequestedBy && data.finishRequestedBy !== user.uid) {
      if (expectedWinnerUid !== '' && data.winnerUid === expectedWinnerUid) {
        await updateDoc(ref, {
          status: 'finished',
          finishedAt: serverTimestamp(),
        });
      } else {
        await updateDoc(ref, {
          status: 'playing',
          finishRequestedBy: deleteField(),
          winnerUid: deleteField(),
        });
      }
      const updated = await getDoc(ref);
      return updated.exists() ? (updated.data() as MultiplayerRoom) : null;
    }

    if (data.status === 'playing') {
      if (data.mode === 'pvp_1v1' && !wonLocally && opponentUid) {
        // Direct self-resignation credits opponent immediately!
        await updateDoc(ref, {
          status: 'finished',
          finishRequestedBy: user.uid,
          winnerUid: opponentUid,
          finishedAt: serverTimestamp(),
        });
      } else if (expectedWinnerUid !== '') {
        await updateDoc(ref, {
          status: 'pending_finish',
          finishRequestedBy: user.uid,
          winnerUid: expectedWinnerUid,
        });
      }
      const updated = await getDoc(ref);
      return updated.exists() ? (updated.data() as MultiplayerRoom) : null;
    }
    return data;
  } catch {
    return null;
  }
}

export function subscribeMultiplayerRoom(
  code: string,
  onRoomUpdate: (room: MultiplayerRoom) => void,
  onRemoteAction: (action: RoomActionEvent) => void,
): () => void {
  const seenActions = new Set<string>();
  const roomRef = doc(db, 'rooms', code);
  const actionsRef = collection(db, 'rooms', code, 'actions');

  const unsubRoom: Unsubscribe = onSnapshot(
    roomRef,
    (snap) => {
      if (snap.exists()) {
        onRoomUpdate(snap.data() as MultiplayerRoom);
      }
    },
    (err) => {
      console.warn('Room listener warning:', err.message);
    },
  );

  const unsubActions: Unsubscribe = onSnapshot(
    query(actionsRef, orderBy('createdAt', 'asc')),
    (snap) => {
      snap.docChanges().forEach((change) => {
        if (change.type !== 'added') return;
        if (seenActions.has(change.doc.id)) return;
        seenActions.add(change.doc.id);
        const data = change.doc.data() as RoomActionEvent;
        if (data.senderUid !== auth.currentUser?.uid) {
          onRemoteAction({ ...data, id: change.doc.id });
        }
      });
    },
    (err) => {
      console.warn('Actions listener warning:', err.message);
    },
  );

  return () => {
    unsubRoom();
    unsubActions();
  };
}

export async function broadcastRoomAction(
  code: string,
  action: Omit<RoomActionEvent, 'senderUid' | 'createdAt' | 'id'>,
): Promise<void> {
  const user = auth.currentUser;
  if (!user) return;
  const path = `rooms/${code}/actions`;
  try {
    await addDoc(collection(db, 'rooms', code, 'actions'), {
      ...action,
      cardLevel: Math.max(1, Math.min(99, Math.round(action.cardLevel))),
      senderUid: user.uid,
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

/**
 * Ensures the player has a baseline PII-free leaderboard document (0 wins, 0 matches),
 * and only increments mpMatches / mpWins when backed by a verified mutually finished room!
 */
export async function ensureLeaderboardProfile(): Promise<void> {
  const user = auth.currentUser;
  if (!user) return;
  const path = `leaderboard/${user.uid}`;
  const ref = doc(db, 'leaderboard', user.uid);
  const displayName = (user.displayName || 'Vectoria-Held').slice(0, 32);

  try {
    const existing = await getDoc(ref);
    if (!existing.exists()) {
      await setDoc(ref, {
        uid: user.uid,
        displayName,
        mpWins: 0,
        mpMatches: 0,
        lastScoredRoomCode: '',
        lastScoredAt: Timestamp.fromMillis(0),
        updatedAt: serverTimestamp(),
      });
      return;
    }
    const cur = existing.data() as LeaderboardEntry;
    if (cur.displayName !== displayName) {
      await updateDoc(ref, {
        displayName,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function recordVerifiedRoomScore(finishedRoom: MultiplayerRoom): Promise<void> {
  const user = auth.currentUser;
  if (!user || finishedRoom.status !== 'finished' || !finishedRoom.finishedAt) return;
  const ref = doc(db, 'leaderboard', user.uid);

  try {
    await ensureLeaderboardProfile();
    const existing = await getDoc(ref);
    if (!existing.exists()) return;
    const cur = existing.data() as LeaderboardEntry;
    if (cur.lastScoredRoomCode === finishedRoom.code) return;

    const didWin =
      finishedRoom.winnerUid === user.uid ||
      (finishedRoom.mode === 'coop_2v2' && finishedRoom.winnerUid === 'COOP_WIN');

    await updateDoc(ref, {
      displayName: (user.displayName || 'Vectoria-Held').slice(0, 32),
      mpMatches: Math.min(100000, cur.mpMatches + 1),
      mpWins: Math.min(100000, cur.mpWins + (didWin ? 1 : 0)),
      lastScoredRoomCode: finishedRoom.code,
      lastScoredAt: finishedRoom.finishedAt,
      updatedAt: serverTimestamp(),
    });
  } catch {
    // Ignore if already scored or opponent hasn't confirmed yet
  }
}

export async function fetchGlobalLeaderboard(): Promise<LeaderboardEntry[]> {
  if (!auth.currentUser) return [];
  const path = 'leaderboard';
  try {
    const q = query(collection(db, 'leaderboard'), orderBy('mpWins', 'desc'), limit(20));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as LeaderboardEntry);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}
