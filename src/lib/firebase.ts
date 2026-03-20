"use client";

import type { Firestore } from "firebase/firestore";
import type { Auth } from "firebase/auth";
import type { FirebaseApp } from "firebase/app";

let _app: FirebaseApp | null = null;
let _db: Firestore | null = null;
let _auth: Auth | null = null;

function getApp(): FirebaseApp {
  if (_app) return _app;
  const { initializeApp, getApps, getApp: _getApp } = require("firebase/app");
  if (getApps().length > 0) {
    _app = _getApp();
    return _app!;
  }
  _app = initializeApp({
    apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
    authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
    projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
    appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
  });
  return _app!;
}

export function getDb(): Firestore {
  if (!_db) {
    const { getFirestore } = require("firebase/firestore");
    _db = getFirestore(getApp()) as Firestore;
  }
  return _db!;
}

export function getClientAuth(): Auth {
  if (!_auth) {
    const { getAuth } = require("firebase/auth");
    _auth = getAuth(getApp()) as Auth;
  }
  return _auth!;
}

// Lazy proxies so importing this module doesn't trigger Firebase initialization
export const db = new Proxy({} as Firestore, {
  get(_target, prop) {
    return (getDb() as unknown as Record<string | symbol, unknown>)[prop];
  },
});

export const auth = new Proxy({} as Auth, {
  get(_target, prop) {
    return (getClientAuth() as unknown as Record<string | symbol, unknown>)[prop];
  },
});
