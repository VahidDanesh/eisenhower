import { timingSafeEqual } from 'node:crypto';
import { FieldValue, Timestamp, type QueryDocumentSnapshot } from 'firebase-admin/firestore';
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
  const { db } = getAdminServices();
  const snap = await db
    .collectionGroup('tasks')
    .where('completedAt', '==', null)
    .where('remindedAt', '==', null)
    .where('remindAt', '<=', Timestamp.now())
    .get();

  let sent = 0;
  for (const taskDoc of snap.docs) {
    try {
      sent += await sendReminder(taskDoc);
    } catch (error) {
      // One bad task must not hold back everyone else's reminders.
      console.error(`Reminder for task ${taskDoc.id} failed`, error);
    }
  }

  return { processed: snap.size, sent };
}

async function sendReminder(taskDoc: QueryDocumentSnapshot): Promise<number> {
  const { db, messaging } = getAdminServices();
  const uid = taskDoc.ref.parent.parent?.id;
  if (!uid) return 0;

  // Marked first, and only if nothing changed since the query, so it is never sent twice.
  await taskDoc.ref.update(
    { remindedAt: FieldValue.serverTimestamp() },
    { lastUpdateTime: taskDoc.updateTime },
  );
  try {
    const title = String(taskDoc.data().title ?? 'Task reminder');
    const tokensSnap = await db.collection(`users/${uid}/pushTokens`).get();
    const tokens = tokensSnap.docs.map((d) => d.id);
    if (tokens.length === 0) return 0;

    const url = `/now?task=${encodeURIComponent(taskDoc.id)}`;
    const res = await messaging.sendEachForMulticast({
      tokens,
      notification: { title: 'Eisenhower', body: title },
      data: { taskId: taskDoc.id, url },
    });
    // allSettled: the message is out, so a failed cleanup must not cause a second one.
    await Promise.allSettled(
      res.responses.map((r, i) => {
        const code = r.error?.code;
        if (!r.success && code && STALE_TOKEN_CODES.has(code)) {
          return db.doc(`users/${uid}/pushTokens/${tokens[i]}`).delete();
        }
        return Promise.resolve();
      }),
    );
    return res.successCount;
  } catch (error) {
    // Nothing was sent, so the next run tries again.
    await taskDoc.ref.update({ remindedAt: null });
    throw error;
  }
}
