import { hasFeature, planIdSchema, type FeatureId, type PlanId } from '@app/shared';
import { doc, onSnapshot } from 'firebase/firestore';
import { useEffect, useState } from 'react';
import { useAuth } from '@/features/auth/auth-context';
import { getFirebaseServices } from '@/lib/firebase';

export function useEntitlements(): { plan: PlanId; isLoading: boolean } {
  const { user, loading: authLoading } = useAuth();
  const [state, setState] = useState<{ uid: string | null; plan: PlanId }>({
    uid: null,
    plan: 'free',
  });

  useEffect(() => {
    if (!user) return;
    const { db } = getFirebaseServices();
    const ref = doc(db, 'entitlements', user.uid);
    return onSnapshot(
      ref,
      (snap) => {
        const raw = snap.exists() ? snap.data()?.plan : 'free';
        const parsed = planIdSchema.safeParse(raw);
        setState({ uid: user.uid, plan: parsed.success ? parsed.data : 'free' });
      },
      () => {
        setState({ uid: user.uid, plan: 'free' });
      },
    );
  }, [user]);

  if (authLoading) return { plan: 'free', isLoading: true };
  if (!user) return { plan: 'free', isLoading: false };
  return {
    plan: state.uid === user.uid ? state.plan : 'free',
    isLoading: state.uid !== user.uid,
  };
}

export function useEntitlement(feature: FeatureId): boolean {
  const { plan } = useEntitlements();
  return hasFeature(plan, feature);
}
