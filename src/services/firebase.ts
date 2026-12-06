import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import {
  doc,
  enableNetwork,
  Firestore,
  getDocFromServer,
  getFirestore,
  initializeFirestore,
} from 'firebase/firestore';
import { getStorage } from 'firebase/storage';

interface LocalFirebaseConfig {
  apiKey: string;
  authDomain: string;
  projectId: string;
  storageBucket: string;
  messagingSenderId: string;
  appId: string;
  firestoreDatabaseId?: string;
}

const envApiKey = (import.meta.env.VITE_FIREBASE_API_KEY as string | undefined) || '';
const envProjectId = (import.meta.env.VITE_FIREBASE_PROJECT_ID as string | undefined) || '';

const localConfigs = import.meta.glob<{ default: LocalFirebaseConfig }>(
  '../../firebase-applet-config.json',
  { eager: true }
);
const localFallback = Object.values(localConfigs)[0]?.default;

const hasValidLocal = Boolean(
  localFallback?.apiKey &&
    localFallback?.projectId &&
    localFallback.projectId !== 'remixed-project-id'
);

const useEnvConfig =
  Boolean(envApiKey && envProjectId) &&
  (!hasValidLocal || envProjectId !== localFallback?.projectId);

const firebaseConfig: LocalFirebaseConfig = useEnvConfig
  ? {
      apiKey: envApiKey,
      authDomain: (import.meta.env.VITE_FIREBASE_AUTH_DOMAIN as string) || '',
      projectId: envProjectId,
      storageBucket: (import.meta.env.VITE_FIREBASE_STORAGE_BUCKET as string) || '',
      messagingSenderId: (import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID as string) || '',
      appId: (import.meta.env.VITE_FIREBASE_APP_ID as string) || '',
      firestoreDatabaseId:
        (import.meta.env.VITE_FIREBASE_DATABASE_ID as string) || '(default)',
    }
  : hasValidLocal && localFallback
  ? localFallback
  : envApiKey
  ? {
      apiKey: envApiKey,
      authDomain: (import.meta.env.VITE_FIREBASE_AUTH_DOMAIN as string) || '',
      projectId: envProjectId,
      storageBucket: (import.meta.env.VITE_FIREBASE_STORAGE_BUCKET as string) || '',
      messagingSenderId: (import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID as string) || '',
      appId: (import.meta.env.VITE_FIREBASE_APP_ID as string) || '',
      firestoreDatabaseId:
        (import.meta.env.VITE_FIREBASE_DATABASE_ID as string) || '(default)',
    }
  : {
      apiKey: '',
      authDomain: '',
      projectId: '',
      storageBucket: '',
      messagingSenderId: '',
      appId: '',
      firestoreDatabaseId: '(default)',
    };

if (!firebaseConfig.apiKey || !firebaseConfig.projectId) {
  throw new Error(
    'Firebase configuration is missing. Add VITE_FIREBASE_* environment variables (see .env.example).'
  );
}

const app = initializeApp(firebaseConfig);
const databaseId = firebaseConfig.firestoreDatabaseId || '(default)';

function createFirestoreInstance(): Firestore {
  try {
    return initializeFirestore(
      app,
      {
        experimentalForceLongPolling: true,
        ignoreUndefinedProperties: true,
      },
      databaseId
    );
  } catch {
    return getFirestore(app, databaseId);
  }
}

export const db: Firestore = createFirestoreInstance();
export const auth = getAuth(app);
export const storage = getStorage(app);

export function isOfflineFirestoreError(error: unknown): boolean {
  const code = (error as { code?: string })?.code || '';
  const message = error instanceof Error ? error.message : String(error);
  return (
    code === 'unavailable' ||
    message.includes('the client is offline') ||
    message.includes('client is offline')
  );
}

export async function reconnectFirestore(): Promise<void> {
  try {
    await enableNetwork(db);
  } catch {
    // Ignore if already online or offline in browser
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
        auth.currentUser?.providerData?.map((provider) => ({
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

export async function testConnection(): Promise<void> {
  if (!auth.currentUser) return;
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (isOfflineFirestoreError(error)) {
      await reconnectFirestore();
      await new Promise((r) => setTimeout(r, 700));
      try {
        await getDocFromServer(doc(db, 'test', 'connection'));
      } catch (retryErr) {
        if (isOfflineFirestoreError(retryErr)) {
          console.error('Please check your Firebase configuration: the client is offline.');
        }
      }
    }
  }
}
