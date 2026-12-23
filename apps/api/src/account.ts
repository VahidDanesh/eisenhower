import { getAdminServices } from './firebase';

/** Deletes a user with everything stored for them. The login goes last, so a retry is possible. */
export async function deleteAccount(uid: string) {
  const { db, auth } = getAdminServices();
  const [tokens, feeds] = await Promise.all(
    ['apiTokens', 'calendarFeeds'].map((name) => db.collection(name).where('uid', '==', uid).get()),
  );
  await Promise.all([...tokens.docs, ...feeds.docs].map((d) => d.ref.delete()));
  await db.recursiveDelete(db.doc(`users/${uid}`));
  await db.doc(`entitlements/${uid}`).delete();
  await auth.deleteUser(uid);
}
