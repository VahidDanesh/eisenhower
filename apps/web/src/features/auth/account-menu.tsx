import { LogOut, Mail, ShieldCheck, UserRound } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate } from 'react-router';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { useAuth } from './auth-context';
import { getAuthErrorKey } from './auth-error';

interface AccountMenuProps {
  onNavigate?: () => void;
}

export function AccountMenu({ onNavigate }: AccountMenuProps) {
  const { user, loading, upgradeGuestWithGoogle, signOut } = useAuth();
  const { t } = useTranslation();
  const navigate = useNavigate();

  if (loading || !user) {
    return null;
  }

  const label = user.isAnonymous ? t('auth.guestLabel') : (user.email ?? t('auth.accountHeading'));

  async function handleUpgradeGoogle() {
    try {
      await upgradeGuestWithGoogle();
      toast.success(t('auth.guestUpgradedToast'));
      onNavigate?.();
    } catch (error) {
      toast.error(t(getAuthErrorKey(error)));
    }
  }

  async function handleSignOut() {
    try {
      await signOut();
      toast.success(t('auth.signedOutToast'));
      onNavigate?.();
      navigate('/sign-in', { replace: true });
    } catch (error) {
      toast.error(t(getAuthErrorKey(error)));
    }
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button type="button" variant="outline" size="sm" aria-label={t('auth.accountMenuLabel')}>
          <UserRound className="size-4" />
          <span className="max-w-36 truncate">{label}</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuLabel className="truncate font-normal">
          <span className="text-muted-foreground block text-xs">{t('auth.accountHeading')}</span>
          <span className="font-medium">{label}</span>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        {user.isAnonymous ? (
          <>
            <DropdownMenuItem onSelect={() => void handleUpgradeGoogle()}>
              <ShieldCheck className="size-4" />
              {t('auth.upgradeWithGoogle')}
            </DropdownMenuItem>
            <DropdownMenuItem asChild onSelect={() => onNavigate?.()}>
              <Link to="/sign-up">
                <Mail className="size-4" />
                {t('auth.upgradeWithEmail')}
              </Link>
            </DropdownMenuItem>
            <DropdownMenuSeparator />
          </>
        ) : null}
        <DropdownMenuItem onSelect={() => void handleSignOut()}>
          <LogOut className="size-4" />
          {t('auth.signOut')}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
