import { initializeApp } from 'firebase/app';
import {
  GoogleAuthProvider,
  getAuth,
  onAuthStateChanged,
  signInWithCredential,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import { initializeFirestore } from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

export const PUBLIC_WEB_URL = 'https://jelacicban.github.io/vectoria-matrices-and-limits/';

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
// Auto-detect long polling so Android WebViews & mobile networks never stall realtime snapshots!
export const db = initializeFirestore(
  app,
  { experimentalAutoDetectLongPolling: true },
  firebaseConfig.firestoreDatabaseId,
);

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
    providerInfo?: { providerId?: string | null; email?: string | null }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
): never {
  const u = auth.currentUser;
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    operationType,
    path,
    authInfo: {
      userId: u?.uid,
      email: u?.email,
      emailVerified: u?.emailVerified,
      isAnonymous: u?.isAnonymous,
      tenantId: u?.tenantId,
      providerInfo:
        u?.providerData?.map((p) => ({ providerId: p.providerId, email: p.email })) ?? [],
    },
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export function isNativeAndroidApk(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return Boolean(window.VectoriaNative?.isNativeApk?.());
  } catch {
    return false;
  }
}

export function launchApkBrowserLogin(): void {
  const bridgeUrl = `${PUBLIC_WEB_URL}?apk_login=1`;
  if (window.VectoriaNative?.openExternalUrl) {
    window.VectoriaNative.openExternalUrl(bridgeUrl);
  } else {
    window.open(bridgeUrl, '_blank', 'noopener,noreferrer');
  }
}

export async function signInWithGoogle(): Promise<User | null> {
  if (isNativeAndroidApk()) {
    launchApkBrowserLogin();
    return null;
  }
  if (typeof window !== 'undefined' && window.location.hostname === '127.0.0.1') {
    const u = new URL(window.location.href);
    u.hostname = 'localhost';
    window.location.replace(u.toString());
    return null;
  }
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  const res = await signInWithPopup(auth, provider);
  return res.user;
}

export async function signInWithGoogleForApkBridge(): Promise<{
  idToken: string | null;
  accessToken: string | null;
  displayName: string;
}> {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  const res = await signInWithPopup(auth, provider);
  const cred = GoogleAuthProvider.credentialFromResult(res);
  return {
    idToken: cred?.idToken ?? null,
    accessToken: cred?.accessToken ?? null,
    displayName: res.user.displayName || 'Vectoria-Held',
  };
}

export async function signInWithGoogleTokens(
  idToken?: string | null,
  accessToken?: string | null,
): Promise<User | null> {
  if (!idToken && !accessToken) return null;
  const cred = GoogleAuthProvider.credential(idToken || null, accessToken || null);
  const res = await signInWithCredential(auth, cred);
  return res.user;
}

export async function signOutGoogle(): Promise<void> {
  await signOut(auth);
}

export function subscribeAuth(cb: (user: User | null) => void): () => void {
  return onAuthStateChanged(auth, cb);
}
