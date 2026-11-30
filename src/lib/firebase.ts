import { initializeApp } from "firebase/app";
import { getAuth, GoogleAuthProvider } from "firebase/auth";
import {
  doc,
  Firestore,
  getDocFromServer,
  getFirestore,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
} from "firebase/firestore";
import firebaseConfig from "../../firebase-applet-config.json";

const app = initializeApp(firebaseConfig);

function createFirestoreInstance(): Firestore {
  try {
    return initializeFirestore(
      app,
      {
        localCache: persistentLocalCache({
          tabManager: persistentMultipleTabManager(),
        }),
      },
      firebaseConfig.firestoreDatabaseId
    );
  } catch {
    return getFirestore(app, firebaseConfig.firestoreDatabaseId);
  }
}

export const db = createFirestoreInstance();
export const auth = getAuth(app);
export const googleAuthProvider = new GoogleAuthProvider();

export enum OperationType {
  CREATE = "create",
  UPDATE = "update",
  DELETE = "delete",
  LIST = "list",
  GET = "get",
  WRITE = "write",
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
      userId: auth.currentUser?.uid ?? null,
      email: auth.currentUser?.email ?? null,
      emailVerified: auth.currentUser?.emailVerified ?? null,
      isAnonymous: auth.currentUser?.isAnonymous ?? null,
      tenantId: auth.currentUser?.tenantId ?? null,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error("Firestore Error: ", JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

const CONN_CHECKED_KEY = "natal_2026_fb_conn_ok";
const RSVP_LOCAL_SESSION_KEY = "natal_bersama_2026_rsvp_session";

async function testConnection() {
  if (typeof window !== "undefined") {
    try {
      if (window.sessionStorage.getItem(CONN_CHECKED_KEY) === "1") {
        return;
      }
      // Jika tamu sudah memiliki Undangan Digital tersimpan di localStorage dan bukan mode panitia,
      // tidak perlu melakukan read ekstra ke Firestore saat membuka halaman.
      const isPanitia =
        new URLSearchParams(window.location.search).get("panitia") === "1";
      const localRaw = window.localStorage.getItem(RSVP_LOCAL_SESSION_KEY);
      if (!isPanitia && localRaw) {
        const parsed = JSON.parse(localRaw);
        if (parsed?.unlocked === true && parsed?.namaLengkap) {
          return;
        }
      }
    } catch {
      // Lanjutkan pengecekan koneksi standar jika storage diblokir
    }
  }

  try {
    await getDocFromServer(doc(db, "test", "connection"));
    if (typeof window !== "undefined") {
      try {
        window.sessionStorage.setItem(CONN_CHECKED_KEY, "1");
      } catch {
        // Abaikan
      }
    }
  } catch (error) {
    if (
      error instanceof Error &&
      error.message.includes("the client is offline")
    ) {
      console.error(
        "Please check your Firebase configuration. Firestore client is offline."
      );
    }
  }
}

void testConnection();
