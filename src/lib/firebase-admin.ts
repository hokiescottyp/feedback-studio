/* eslint-disable @typescript-eslint/no-require-imports */
import type { App } from "firebase-admin/app";
import type { Firestore } from "firebase-admin/firestore";
import type { Auth } from "firebase-admin/auth";

let _adminDb: Firestore | null = null;
let _adminAuth: Auth | null = null;

function getAdminApp(): App {
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const { initializeApp, getApps, cert } = require("firebase-admin/app");
  if (getApps().length > 0) return getApps()[0];

  return initializeApp({
    credential: cert({
      projectId: process.env.FIREBASE_ADMIN_PROJECT_ID,
      clientEmail: process.env.FIREBASE_ADMIN_CLIENT_EMAIL,
      // Next.js env vars escape \n — unescape for PEM format
      privateKey: process.env.FIREBASE_ADMIN_PRIVATE_KEY?.replace(/\\n/g, "\n"),
    }),
  });
}

export function getAdminDb(): Firestore {
  if (!_adminDb) {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const { getFirestore } = require("firebase-admin/firestore");
    _adminDb = getFirestore(getAdminApp()) as Firestore;
  }
  return _adminDb!;
}

export function getAdminAuth(): Auth {
  if (!_adminAuth) {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const { getAuth } = require("firebase-admin/auth");
    _adminAuth = getAuth(getAdminApp()) as Auth;
  }
  return _adminAuth!;
}

// Lazy proxy so importing this module at build time doesn't trigger initialization
export const adminDb = new Proxy({} as Firestore, {
  get(_target, prop) {
    return (getAdminDb() as unknown as Record<string | symbol, unknown>)[prop];
  },
});

export const adminAuth = new Proxy({} as Auth, {
  get(_target, prop) {
    return (getAdminAuth() as unknown as Record<string | symbol, unknown>)[prop];
  },
});
