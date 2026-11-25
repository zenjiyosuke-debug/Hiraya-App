import { getApp, getApps, initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';
import { getDatabase, type Database } from 'firebase/database';
import {
  doc,
  enableNetwork,
  getDocFromServer,
  getFirestore,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  type Firestore,
} from 'firebase/firestore';
import { getStorage, type FirebaseStorage } from 'firebase/storage';
import rawAppletConfig from '../firebase-applet-config.json';

interface AppletConfigShape {
  projectId?: string;
  appId?: string;
  apiKey?: string;
  authDomain?: string;
  firestoreDatabaseId?: string;
  storageBucket?: string;
  messagingSenderId?: string;
  measurementId?: string;
  databaseURL?: string;
}

const fileCfg = rawAppletConfig as AppletConfigShape;

const envApiKey = (import.meta.env.VITE_FIREBASE_API_KEY as string | undefined)?.trim();
const envAuthDomain = (import.meta.env.VITE_FIREBASE_AUTH_DOMAIN as string | undefined)?.trim();
const envProjectId = (import.meta.env.VITE_FIREBASE_PROJECT_ID as string | undefined)?.trim();
const envStorageBucket = (import.meta.env.VITE_FIREBASE_STORAGE_BUCKET as string | undefined)?.trim();
const envMessagingSenderId = (import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID as string | undefined)?.trim();
const envAppId = (import.meta.env.VITE_FIREBASE_APP_ID as string | undefined)?.trim();
const envDatabaseUrl = (import.meta.env.VITE_FIREBASE_DATABASE_URL as string | undefined)?.trim();
const envFirestoreDbId = (import.meta.env.VITE_FIREBASE_FIRESTORE_DATABASE_ID as string | undefined)?.trim();

const resolvedDatabaseUrl = (envDatabaseUrl || fileCfg.databaseURL || '').trim();
const resolvedFirestoreDbId =
  (envFirestoreDbId || fileCfg.firestoreDatabaseId || '(default)').trim() ||
  '(default)';

export const firebaseConfig = {
  apiKey: envApiKey || fileCfg.apiKey || '',
  authDomain: envAuthDomain || fileCfg.authDomain || '',
  projectId: envProjectId || fileCfg.projectId || '',
  storageBucket: envStorageBucket || fileCfg.storageBucket || '',
  messagingSenderId: envMessagingSenderId || fileCfg.messagingSenderId || '',
  appId: envAppId || fileCfg.appId || '',
  ...(resolvedDatabaseUrl ? { databaseURL: resolvedDatabaseUrl } : {}),
  ...(fileCfg.measurementId ? { measurementId: fileCfg.measurementId } : {}),
  firestoreDatabaseId: resolvedFirestoreDbId,
};

export function isFirebaseClientConfigured(): boolean {
  return Boolean(
    firebaseConfig.apiKey &&
      firebaseConfig.projectId &&
      firebaseConfig.appId
  );
}

export const app = getApps().length
  ? getApp()
  : initializeApp(firebaseConfig);

function createFirestoreInstance(): Firestore {
  const dbId = firebaseConfig.firestoreDatabaseId;
  if (typeof window === 'undefined') {
    return getFirestore(app, dbId);
  }
  try {
    return initializeFirestore(
      app,
      {
        experimentalForceLongPolling: true,
        localCache: persistentLocalCache({
          tabManager: persistentMultipleTabManager(),
        }),
      },
      dbId
    );
  } catch {
    try {
      return initializeFirestore(
        app,
        { experimentalForceLongPolling: true },
        dbId
      );
    } catch {
      return getFirestore(app, dbId);
    }
  }
}

export const db = createFirestoreInstance();
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

let cachedStorage: FirebaseStorage | null = null;
export function getFirebaseStorageInstance(): FirebaseStorage | null {
  if (!firebaseConfig.storageBucket) return null;
  if (cachedStorage) return cachedStorage;
  try {
    cachedStorage = getStorage(app);
    return cachedStorage;
  } catch {
    return null;
  }
}

let cachedRtdb: Database | null = null;
export function getRtdbInstance(): Database | null {
  if (!resolvedDatabaseUrl || !resolvedDatabaseUrl.startsWith('https://')) {
    return null;
  }
  if (cachedRtdb) return cachedRtdb;
  try {
    cachedRtdb = getDatabase(app, resolvedDatabaseUrl);
    return cachedRtdb;
  } catch {
    return null;
  }
}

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
    userId: string | undefined;
    email: string | null | undefined;
    emailVerified: boolean | undefined;
    isAnonymous: boolean | undefined;
    tenantId: string | null | undefined;
    providerInfo: {
      providerId: string;
      displayName: string | null;
      email: string | null;
      photoUrl: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData.map((provider) => ({
          providerId: provider.providerId,
          displayName: provider.displayName,
          email: provider.email,
          photoUrl: provider.photoURL,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export async function testConnection(): Promise<void> {
  if (!isFirebaseClientConfigured()) return;
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (
      error instanceof Error &&
      error.message.includes('the client is offline')
    ) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

void testConnection();

if (typeof window !== 'undefined') {
  window.addEventListener('online', () => {
    void enableNetwork(db).catch(() => {});
  });
}
