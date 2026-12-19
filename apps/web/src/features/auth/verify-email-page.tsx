import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Navigate, useNavigate } from 'react-router';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { useAuth } from './auth-context';
import { getAuthErrorKey } from './auth-error';

export function VerifyEmailPage() {
  const { t } = useTranslation();
  const { user, loading, sendVerificationEmail, refreshUser, signOut } = useAuth();
  const navigate = useNavigate();
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState<'resend' | 'check' | 'signout' | null>(null);

  if (loading) {
    return (
      <p role="status" className="text-muted-foreground text-sm">
        {t('auth.checkingSession')}
      </p>
    );
  }

  if (!user) {
    return <Navigate to="/sign-in" replace />;
  }

  if (user.isAnonymous || user.emailVerified) {
    return <Navigate to="/" replace />;
  }

  async function handleResend() {
    setFormError(null);
    setBusy('resend');
    try {
      await sendVerificationEmail();
      toast.success(t('auth.verificationSentToast'));
    } catch (error) {
      setFormError(t(getAuthErrorKey(error)));
    } finally {
      setBusy(null);
    }
  }

  async function handleCheck() {
    setFormError(null);
    setBusy('check');
    try {
      const updated = await refreshUser();
      if (updated?.emailVerified) {
        navigate('/', { replace: true });
      } else {
        toast.info(t('auth.stillUnverifiedToast'));
      }
    } catch (error) {
      setFormError(t(getAuthErrorKey(error)));
    } finally {
      setBusy(null);
    }
  }

  async function handleSignOut() {
    setFormError(null);
    setBusy('signout');
    try {
      await signOut();
      navigate('/sign-in', { replace: true });
    } catch (error) {
      setFormError(t(getAuthErrorKey(error)));
    } finally {
      setBusy(null);
    }
  }

  return (
    <section className="mx-auto flex w-full max-w-md flex-col justify-center py-6">
      <Card>
        <CardHeader>
          <CardTitle>
            <h1 className="text-xl font-semibold tracking-tight">{t('auth.verifyTitle')}</h1>
          </CardTitle>
          <CardDescription>
            {t('auth.verifyDescription', {
              email: user.email ?? t('auth.verifyFallbackEmail'),
            })}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {formError ? (
            <p
              role="alert"
              className="text-destructive bg-destructive/10 rounded-md px-3 py-2 text-sm"
            >
              {formError}
            </p>
          ) : null}

          <Button
            type="button"
            className="w-full"
            disabled={busy !== null}
            onClick={() => void handleCheck()}
          >
            {busy === 'check' ? t('auth.submitting') : t('auth.checkVerified')}
          </Button>
          <Button
            type="button"
            variant="outline"
            className="w-full"
            disabled={busy !== null}
            onClick={() => void handleResend()}
          >
            {busy === 'resend' ? t('auth.submitting') : t('auth.resendVerification')}
          </Button>
          <Button
            type="button"
            variant="ghost"
            className="w-full"
            disabled={busy !== null}
            onClick={() => void handleSignOut()}
          >
            {busy === 'signout' ? t('auth.submitting') : t('auth.signOut')}
          </Button>
        </CardContent>
      </Card>
    </section>
  );
}

export default VerifyEmailPage;
