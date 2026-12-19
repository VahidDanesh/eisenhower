import { timingSafeEqual } from 'node:crypto';
import { FieldValue, Timestamp } from 'firebase-admin/firestore';
import { getAdminServices } from './firebase';

const STALE_TOKEN_CODES = new Set([
  'messaging/registration-token-not-registered',
  'messaging/invalid-registration-token',
]);

export function verifyCronSecret(
  provided: string | undefined,
  expected: string | undefined,
): boolean {
  if (!provided || !expected) return false;
  const a = Buffer.from(provided, 'utf8');
  const b = Buffer.from(expected, 'utf8');
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

export async function sendDueReminders(): Promise<{ processed: number; sent: number }> {
  const { db, messaging } = getAdminServices();
  const snap = await db
    .collectionGroup('tasks')
    .where('completedAt', '==', null)
    .where('remindedAt', '==', null)
    .where('remindAt', '<=', Timestamp.now())
    .get();

  let sent = 0;
  for (const taskDoc of snap.docs) {
    const uid = taskDoc.ref.parent.parent?.id;
    if (!uid) continue;
    const title = String(taskDoc.data().title ?? 'Task reminder');
    const tokensSnap = await db.collection(`users/${uid}/pushTokens`).get();
    const tokens = tokensSnap.docs.map((d) => d.id);

    if (tokens.length > 0) {
      const url = `/now?task=${encodeURIComponent(taskDoc.id)}`;
      const res = await messaging.sendEachForMulticast({
        tokens,
        notification: { title: 'Waymark', body: title },
        data: { taskId: taskDoc.id, url },
        webpush: { fcmOptions: { link: url } },
      });
      sent += res.successCount;
      await Promise.all(
        res.responses.map((r, i) => {
          const code = r.error?.code;
          if (!r.success && code && STALE_TOKEN_CODES.has(code)) {
            return db.doc(`users/${uid}/pushTokens/${tokens[i]}`).delete();
          }
          return Promise.resolve();
        }),
      );
    }

    await taskDoc.ref.update({ remindedAt: FieldValue.serverTimestamp() });
  }

  return { processed: snap.size, sent };
}
