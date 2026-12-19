import { hasFeature, planIdSchema, type FeatureId, type PlanId } from '@app/shared';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import type { User } from 'firebase/auth';
import { doc, onSnapshot, setDoc } from 'firebase/firestore';
import { useEffect } from 'react';
import { useAuth } from '@/features/auth/auth-context';
import { getFirebaseServices, readFirebaseConfig } from '@/lib/firebase';

const activeListeners = new Map<string, { refs: number; unsub: () => void }>();

export function canSwitchPlan(user: User | null): boolean {
  return Boolean(user && !user.isAnonymous && user.emailVerified);
}

export async function switchUserPlan(user: User, plan: PlanId): Promise<void> {
  // Refresh token so a just-verified email claim is present in Firestore rules.
  await user.getIdToken(true);
  const { db } = getFirebaseServices();
  await setDoc(doc(db, 'entitlements', user.uid), { plan });
}

/** Shares a single entitlements/{uid} onSnapshot listener across all mounted callers. */
export function useEntitlements(): { plan: PlanId; isLoading: boolean } {
  const { user, loading: authLoading } = useAuth();
  const qc = useQueryClient();
  const uid = user?.uid ?? null;
  const enabled = Boolean(uid && readFirebaseConfig().apiKey);
  const key = ['entitlements', uid ?? '__signed_out__'] as const;

  useEffect(() => {
    if (!uid || !readFirebaseConfig().apiKey) return;
    const existing = activeListeners.get(uid);
    if (existing) {
      existing.refs += 1;
    } else {
      const { db } = getFirebaseServices();
      const unsub = onSnapshot(
        doc(db, 'entitlements', uid),
        (snap) => {
          const parsed = planIdSchema.safeParse(snap.exists() ? snap.data()?.plan : 'free');
          qc.setQueryData(['entitlements', uid], parsed.success ? parsed.data : 'free');
        },
        () => qc.setQueryData(['entitlements', uid], 'free'),
      );
      activeListeners.set(uid, { refs: 1, unsub });
    }
    return () => {
      const entry = activeListeners.get(uid);
      if (!entry) return;
      entry.refs -= 1;
      if (entry.refs <= 0) {
        entry.unsub();
        activeListeners.delete(uid);
      }
    };
  }, [uid, qc]);

  const query = useQuery<PlanId>({
    queryKey: key,
    queryFn: () => 'free',
    enabled,
    staleTime: Infinity,
  });

  if (authLoading) return { plan: 'free', isLoading: true };
  if (!uid) return { plan: 'free', isLoading: false };
  return { plan: query.data ?? 'free', isLoading: query.data === undefined };
}

export function useEntitlement(feature: FeatureId): boolean {
  const { plan } = useEntitlements();
  return hasFeature(plan, feature);
}
