import { todayDateKey } from '@app/shared';
import { collection, doc, increment, setDoc, Timestamp } from 'firebase/firestore';
import { getFirebaseServices } from '@/lib/firebase';

export interface RecordFocusInput {
  uid: string;
  taskId: string;
  startedAt: Date;
  plannedSec: number;
  actualSec: number;
  finished: boolean;
}

/**
 * Writes a focusSessions record and increments today's stats.focusSec.
 * Fire-and-forget so offline focus sessions finish immediately via local cache.
 */
export function recordFocusSession(input: RecordFocusInput, onError?: (err: unknown) => void) {
  const { db } = getFirebaseServices();
  const safePlanned = Math.max(1, Math.min(14_400, Math.round(input.plannedSec)));
  const safeActual = Math.max(0, Math.min(14_400, Math.round(input.actualSec)));

  const sessionRef = doc(collection(db, 'users', input.uid, 'focusSessions'));
  void setDoc(sessionRef, {
    taskId: input.taskId,
    startedAt: Timestamp.fromDate(input.startedAt),
    plannedSec: safePlanned,
    actualSec: safeActual,
    finished: input.finished,
  }).catch((err) => onError?.(err));

  if (safeActual > 0) {
    const statsRef = doc(db, 'users', input.uid, 'stats', todayDateKey(new Date()));
    void setDoc(statsRef, { focusSec: increment(safeActual) }, { merge: true }).catch((err) =>
      onError?.(err),
    );
  }
}
