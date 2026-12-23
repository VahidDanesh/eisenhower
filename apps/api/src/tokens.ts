import { createHash, randomBytes } from 'node:crypto';
import { FieldValue } from 'firebase-admin/firestore';
import { getAdminServices } from './firebase';

export const TOKEN_PREFIX_LABEL = 'eh_';

export function hashApiToken(rawToken: string): string {
  return createHash('sha256').update(rawToken).digest('hex');
}

export function generateApiToken(): { raw: string; hash: string; prefix: string } {
  const raw = `${TOKEN_PREFIX_LABEL}${randomBytes(32).toString('base64url')}`;
  return { raw, hash: hashApiToken(raw), prefix: raw.slice(0, 10) };
}

export function extractBearerToken(header: string | undefined | null): string | null {
  if (!header) return null;
  const match = /^Bearer\s+(\S+)$/i.exec(header.trim());
  return match ? match[1] : null;
}

export async function isPresidentUser(uid: string): Promise<boolean> {
  const { db } = getAdminServices();
  const snap = await db.doc(`entitlements/${uid}`).get();
  return snap.exists && snap.data()?.plan === 'president';
}

export async function verifyBearerApiToken(
  authHeader: string | undefined | null,
): Promise<{ ok: true; uid: string } | { ok: false; status: 401 | 403; error: string }> {
  const raw = extractBearerToken(authHeader);
  if (!raw || !raw.startsWith(TOKEN_PREFIX_LABEL)) {
    return { ok: false, status: 401, error: 'Missing or invalid API token' };
  }
  const { db } = getAdminServices();
  const hash = hashApiToken(raw);
  const tokenRef = db.doc(`apiTokens/${hash}`);
  const snap = await tokenRef.get();
  if (!snap.exists) {
    return { ok: false, status: 401, error: 'API token not found or revoked' };
  }
  const uid = String(snap.data()?.uid ?? '');
  if (!uid) {
    return { ok: false, status: 401, error: 'Invalid API token record' };
  }
  if (!(await isPresidentUser(uid))) {
    return { ok: false, status: 403, error: 'President plan required for API access' };
  }
  void tokenRef.update({ lastUsedAt: FieldValue.serverTimestamp() }).catch(() => {});
  return { ok: true, uid };
}

export async function verifyFirebaseIdToken(
  authHeader: string | undefined | null,
  { anyPlan = false } = {},
): Promise<{ ok: true; uid: string } | { ok: false; status: 401 | 403; error: string }> {
  const raw = extractBearerToken(authHeader);
  if (!raw) return { ok: false, status: 401, error: 'Missing Firebase ID token' };
  try {
    const { auth } = getAdminServices();
    const decoded = await auth.verifyIdToken(raw);
    if (!anyPlan && !(await isPresidentUser(decoded.uid))) {
      return { ok: false, status: 403, error: 'President plan required' };
    }
    return { ok: true, uid: decoded.uid };
  } catch {
    return { ok: false, status: 401, error: 'Invalid Firebase ID token' };
  }
}

export async function createApiTokenRecord(uid: string, name: string) {
  const { db } = getAdminServices();
  const { raw, hash, prefix } = generateApiToken();
  const listRef = db.collection(`users/${uid}/apiTokenList`).doc();
  const batch = db.batch();
  batch.set(db.doc(`apiTokens/${hash}`), {
    uid,
    tokenId: listRef.id,
    name,
    prefix,
    createdAt: FieldValue.serverTimestamp(),
    lastUsedAt: null,
  });
  batch.set(listRef, {
    name,
    prefix,
    createdAt: FieldValue.serverTimestamp(),
  });
  await batch.commit();
  return { id: listRef.id, name, prefix, token: raw };
}

export async function listApiTokens(uid: string) {
  const { db } = getAdminServices();
  const snap = await db.collection(`users/${uid}/apiTokenList`).orderBy('createdAt', 'desc').get();
  return snap.docs.map((d) => ({
    id: d.id,
    name: String(d.data().name ?? ''),
    prefix: String(d.data().prefix ?? ''),
    createdAt: d.data().createdAt?.toDate?.()?.toISOString?.() ?? null,
  }));
}

export async function revokeApiToken(uid: string, tokenId: string): Promise<boolean> {
  const { db } = getAdminServices();
  const listRef = db.doc(`users/${uid}/apiTokenList/${tokenId}`);
  const listSnap = await listRef.get();
  if (!listSnap.exists) return false;
  const hashSnap = await db
    .collection('apiTokens')
    .where('uid', '==', uid)
    .where('tokenId', '==', tokenId)
    .get();
  const batch = db.batch();
  batch.delete(listRef);
  for (const docSnap of hashSnap.docs) batch.delete(docSnap.ref);
  await batch.commit();
  return true;
}
