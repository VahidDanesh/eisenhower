import { cert, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth, type Auth } from 'firebase-admin/auth';
import { getFirestore, type Firestore } from 'firebase-admin/firestore';
import { getMessaging, type Messaging } from 'firebase-admin/messaging';

let cached: { db: Firestore; auth: Auth; messaging: Messaging } | null = null;

/** Initializes firebase-admin lazily from FIREBASE_SERVICE_ACCOUNT_JSON env var. */
export function getAdminServices(): { db: Firestore; auth: Auth; messaging: Messaging } {
  if (cached) return cached;
  if (getApps().length === 0) {
    const raw = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
    if (!raw) {
      throw new Error('FIREBASE_SERVICE_ACCOUNT_JSON is not configured');
    }
    const credential = cert(JSON.parse(raw) as Record<string, string>);
    initializeApp({ credential });
  }
  cached = { db: getFirestore(), auth: getAuth(), messaging: getMessaging() };
  return cached;
}
