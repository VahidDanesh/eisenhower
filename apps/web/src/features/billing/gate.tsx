import { PLAN_IDS, requiredPlanFor, type FeatureId, type PlanId } from '@app/shared';
import { Sparkles } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { useAuth } from '@/features/auth/auth-context';
import { canSwitchPlan, switchUserPlan, useEntitlement } from './use-entitlements';

interface UpgradeDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  feature: FeatureId;
}

export function PlanRestrictionNotice() {
  const { t } = useTranslation();
  const { user } = useAuth();
  if (user?.isAnonymous) {
    return (
      <p className="text-muted-foreground text-xs">
        <Link to="/sign-up" className="text-foreground underline underline-offset-4">
          {t('plans.guestSwitchHint')}
        </Link>
      </p>
    );
  }
  return <p className="text-muted-foreground text-xs">{t('plans.verifySwitchHint')}</p>;
}

export function UpgradeDialog({ open, onOpenChange, feature }: UpgradeDialogProps) {
  const { t } = useTranslation();
  const { user } = useAuth();
  const [busy, setBusy] = useState(false);
  const tier = requiredPlanFor(feature);
  const tierLabel = t(`plans.tier.${tier}`);
  const allowed = canSwitchPlan(user);

  async function handleUpgrade() {
    if (!user || busy) return;
    setBusy(true);
    try {
      await switchUserPlan(user, tier);
      toast.success(t('plans.switchedToast', { tier: tierLabel }));
      onOpenChange(false);
    } catch {
      toast.error(t('plans.switchError'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Sparkles aria-hidden="true" className="text-primary size-4" />
            {t('plans.upgradeTitle', { tier: tierLabel })}
          </DialogTitle>
          <DialogDescription>
            {t('plans.upgradeDescription', {
              feature: t(`plans.features.${feature}`),
              tier: tierLabel,
            })}
          </DialogDescription>
        </DialogHeader>
        {!allowed ? <PlanRestrictionNotice /> : null}
        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            {t('matrix.close')}
          </Button>
          {allowed ? (
            <Button type="button" disabled={busy} onClick={() => void handleUpgrade()}>
              {t('plans.switchButton', { tier: tierLabel })}
            </Button>
          ) : null}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function PlanSelector({ currentPlan }: { currentPlan: PlanId }) {
  const { t } = useTranslation();
  const { user } = useAuth();
  const [busyPlan, setBusyPlan] = useState<PlanId | null>(null);
  const allowed = canSwitchPlan(user);

  async function handleSelect(plan: PlanId) {
    if (!user || !allowed || plan === currentPlan || busyPlan) return;
    setBusyPlan(plan);
    try {
      await switchUserPlan(user, plan);
      toast.success(t('plans.switchedToast', { tier: t(`plans.tier.${plan}`) }));
    } catch {
      toast.error(t('plans.switchError'));
    } finally {
      setBusyPlan(null);
    }
  }

  return (
    <div className="space-y-2">
      <div role="group" aria-label={t('plans.heading')} className="flex flex-wrap gap-2">
        {PLAN_IDS.map((plan) => (
          <Button
            key={plan}
            type="button"
            size="sm"
            variant={currentPlan === plan ? 'default' : 'outline'}
            aria-pressed={currentPlan === plan}
            disabled={!allowed || busyPlan !== null}
            onClick={() => void handleSelect(plan)}
          >
            {t(`plans.tier.${plan}`)}
          </Button>
        ))}
      </div>
      {!allowed ? <PlanRestrictionNotice /> : null}
    </div>
  );
}

interface UpgradeTeaserProps {
  feature: FeatureId;
  compact?: boolean;
}

export function UpgradeTeaser({ feature, compact = false }: UpgradeTeaserProps) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const tierLabel = t(`plans.tier.${requiredPlanFor(feature)}`);

  return (
    <>
      {compact ? (
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => setOpen(true)}
          className="gap-1.5 text-xs"
        >
          <Sparkles aria-hidden="true" className="text-primary size-3.5" />
          {t('plans.unlockBadge', { tier: tierLabel })}
        </Button>
      ) : (
        <div className="bg-muted/50 border-border flex items-center justify-between gap-3 rounded-lg border px-3 py-2">
          <div className="min-w-0">
            <p className="text-xs font-medium">{t(`plans.features.${feature}`)}</p>
            <p className="text-muted-foreground text-[11px]">
              {t('plans.teaserHint', { tier: tierLabel })}
            </p>
          </div>
          <Button type="button" size="sm" variant="secondary" onClick={() => setOpen(true)}>
            {t('plans.upgradeAction')}
          </Button>
        </div>
      )}
      <UpgradeDialog open={open} onOpenChange={setOpen} feature={feature} />
    </>
  );
}

interface GateProps {
  feature: FeatureId;
  fallback?: ReactNode;
  children: ReactNode;
}

export function Gate({ feature, fallback, children }: GateProps) {
  const allowed = useEntitlement(feature);
  if (allowed) return children;
  return fallback !== undefined ? fallback : <UpgradeTeaser feature={feature} />;
}
