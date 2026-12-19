import { requiredPlanFor, type FeatureId } from '@app/shared';
import { Sparkles } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { useEntitlement } from './use-entitlements';

interface UpgradeDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  feature: FeatureId;
}

export function UpgradeDialog({ open, onOpenChange, feature }: UpgradeDialogProps) {
  const { t } = useTranslation();
  const tier = requiredPlanFor(feature);
  const tierLabel = t(`plans.tier.${tier}`);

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
        <p className="text-muted-foreground text-xs">{t('plans.upgradePreviewNote')}</p>
        <DialogFooter>
          <Button type="button" onClick={() => onOpenChange(false)}>
            {t('matrix.close')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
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
