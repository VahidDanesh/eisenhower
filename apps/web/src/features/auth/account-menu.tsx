import { BarChart3, History, LogOut, Mail, Settings, ShieldCheck, UserRound } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate } from 'react-router';
import { toast } from 'sonner';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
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
import { getAuthErrorKey, isCredentialAlreadyInUse } from './auth-error';

interface AccountMenuProps {
  onNavigate?: () => void;
}

export function AccountMenu({ onNavigate }: AccountMenuProps) {
  const { user, loading, signInWithGoogle, upgradeGuestWithGoogle, signOut } = useAuth();
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [confirmSignOutOpen, setConfirmSignOutOpen] = useState(false);
  const [googleConflictOpen, setGoogleConflictOpen] = useState(false);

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
      if (isCredentialAlreadyInUse(error)) {
        setGoogleConflictOpen(true);
      } else {
        toast.error(t(getAuthErrorKey(error)));
      }
    }
  }

  async function handleSignInExistingGoogle() {
    try {
      await signInWithGoogle();
      setGoogleConflictOpen(false);
      onNavigate?.();
      navigate('/', { replace: true });
    } catch (error) {
      toast.error(t(getAuthErrorKey(error)));
    }
  }

  async function performSignOut() {
    try {
      await signOut();
      setConfirmSignOutOpen(false);
      onNavigate?.();
      toast.success(t('auth.signedOutToast'));
      navigate('/sign-in', { replace: true });
    } catch (error) {
      toast.error(t(getAuthErrorKey(error)));
    }
  }

  function handleSignOutSelect() {
    if (user?.isAnonymous) {
      setConfirmSignOutOpen(true);
      return;
    }
    void performSignOut();
  }

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label={t('auth.accountMenuLabel')}
            title={label}
          >
            <UserRound className="size-4" />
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
          <DropdownMenuItem asChild onSelect={() => onNavigate?.()}>
            <Link to="/history">
              <History className="size-4" />
              {t('history.title')}
            </Link>
          </DropdownMenuItem>
          <DropdownMenuItem asChild onSelect={() => onNavigate?.()}>
            <Link to="/insights">
              <BarChart3 className="size-4" />
              {t('insights.title')}
            </Link>
          </DropdownMenuItem>
          <DropdownMenuItem asChild onSelect={() => onNavigate?.()}>
            <Link to="/settings">
              <Settings className="size-4" />
              {t('settings.title')}
            </Link>
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={handleSignOutSelect}>
            <LogOut className="size-4" />
            {t('auth.signOut')}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <AlertDialog open={confirmSignOutOpen} onOpenChange={setConfirmSignOutOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t('auth.guestSignOutTitle')}</AlertDialogTitle>
            <AlertDialogDescription>{t('auth.guestSignOutDescription')}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t('auth.guestSignOutCancel')}</AlertDialogCancel>
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setConfirmSignOutOpen(false);
                onNavigate?.();
                navigate('/sign-up');
              }}
            >
              {t('auth.upgradeWithEmail')}
            </Button>
            <AlertDialogAction onClick={() => void performSignOut()}>
              {t('auth.guestSignOutConfirm')}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={googleConflictOpen} onOpenChange={setGoogleConflictOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t('auth.upgradeWithGoogle')}</AlertDialogTitle>
            <AlertDialogDescription>{t('auth.googleAlreadyExistsWarning')}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t('auth.guestSignOutCancel')}</AlertDialogCancel>
            <AlertDialogAction onClick={() => void handleSignInExistingGoogle()}>
              {t('auth.signInToExistingAccount')}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
