import { useQuery } from '@tanstack/react-query';
import { collection, documentId, getDocs, orderBy, query, where } from 'firebase/firestore';
import { useAuth } from '@/features/auth/auth-context';
import { todayPlainDate } from '@/features/tasks/dates';
import { getFirebaseServices, readFirebaseConfig } from '@/lib/firebase';
import { buildLastNDaysKeys, type DailyStats } from './stats';

export function useStats() {
  const { user } = useAuth();
  const todayIso = todayPlainDate();
  const startKey = buildLastNDaysKeys(30, todayIso)[0];

  return useQuery<Record<string, DailyStats>>({
    queryKey: ['insights', user?.uid ?? '__signed_out__', startKey],
    enabled: Boolean(user && readFirebaseConfig().apiKey),
    queryFn: async () => {
      if (!user) return {};
      const { db } = getFirebaseServices();
      const q = query(
        collection(db, 'users', user.uid, 'stats'),
        where(documentId(), '>=', startKey),
        orderBy(documentId(), 'asc'),
      );
      const snap = await getDocs(q);
      const byDate: Record<string, DailyStats> = {};
      for (const docSnap of snap.docs) {
        byDate[docSnap.id] = docSnap.data() as DailyStats;
      }
      return byDate;
    },
  });
}
