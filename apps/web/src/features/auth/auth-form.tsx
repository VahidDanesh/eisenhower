import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm, type FieldError } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Link, useLocation, useNavigate } from 'react-router';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useAuth } from './auth-context';
import { getAuthErrorKey, isCredentialAlreadyInUse } from './auth-error';
import { signInSchema, signUpSchema, type SignUpValues } from './auth-schemas';

function FieldErr({ err }: { err?: FieldError }) {
  const { t } = useTranslation();
  return err?.message ? (
    <p role="alert" className="text-destructive text-xs">
      {t(err.message)}
    </p>
  ) : null;
}

export function AuthForm({ mode }: { mode: 'signIn' | 'signUp' }) {
  const { t } = useTranslation();
  const auth = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [formError, setFormError] = useState<string | null>(null);
  const [googleConflict, setGoogleConflict] = useState(false);
  const [busy, setBusy] = useState<'google' | 'guest' | null>(null);

  const isSignUp = mode === 'signUp';
  const isGuest = Boolean(auth.user?.isAnonymous);
  const from = (location.state as { from?: { pathname?: string } } | null)?.from?.pathname ?? '/';

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<SignUpValues>({
    resolver: zodResolver(isSignUp ? signUpSchema : signInSchema) as never,
    defaultValues: { email: '', password: '', confirmPassword: '' },
  });
  const disabled = isSubmitting || busy !== null;

  async function run(
    action: 'google' | 'guest',
    fn: () => Promise<unknown>,
    onErr?: (e: unknown) => boolean,
  ) {
    setFormError(null);
    setGoogleConflict(false);
    setBusy(action);
    try {
      await fn();
    } catch (e) {
      if (!onErr?.(e)) setFormError(t(getAuthErrorKey(e)));
    } finally {
      setBusy(null);
    }
  }

  async function onSubmit(values: SignUpValues) {
    setFormError(null);
    try {
      if (isSignUp) {
        await auth.signUpWithEmail(values.email, values.password);
        toast.success(t('auth.verificationSentToast'));
        navigate('/verify-email', { replace: true });
      } else {
        const u = await auth.signInWithEmail(values.email, values.password);
        navigate(u.emailVerified ? from : '/verify-email', { replace: true });
      }
    } catch (e) {
      setFormError(t(getAuthErrorKey(e)));
    }
  }

  const titleKey = isSignUp
    ? isGuest
      ? 'auth.upgradeGuestTitle'
      : 'auth.signUpTitle'
    : 'auth.signInTitle';
  const descKey = isSignUp
    ? isGuest
      ? 'auth.upgradeGuestNotice'
      : 'auth.signUpDescription'
    : 'auth.signInDescription';
  const submitKey = isSignUp
    ? isGuest
      ? 'auth.upgradeEmailSubmit'
      : 'auth.signUpSubmit'
    : 'auth.signInSubmit';
  const googleKey = isSignUp && isGuest ? 'auth.upgradeWithGoogle' : 'auth.continueWithGoogle';

  return (
    <section className="mx-auto flex w-full max-w-md flex-col justify-center py-6">
      <Card>
        <CardHeader>
          <CardTitle>
            <h1 className="text-xl font-semibold tracking-tight">{t(titleKey)}</h1>
          </CardTitle>
          <CardDescription>{t(descKey)}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          {!isSignUp && isGuest ? (
            <div
              role="status"
              className="border-quadrant-delegate/40 bg-quadrant-delegate-soft text-foreground rounded-md border px-3 py-2 text-sm"
            >
              <p>{t('auth.guestSignInWarning')}</p>
              <Link
                to="/sign-up"
                className="mt-1 inline-block font-medium underline underline-offset-4"
              >
                {t('auth.guestSignInUpgradeLink')}
              </Link>
            </div>
          ) : null}
          {googleConflict ? (
            <div
              role="alert"
              className="border-destructive/40 bg-destructive/10 space-y-2 rounded-md border px-3 py-2 text-sm"
            >
              <p className="text-foreground">{t('auth.googleAlreadyExistsWarning')}</p>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={disabled}
                onClick={() =>
                  void run('google', async () => {
                    await auth.signInWithGoogle();
                    navigate('/', { replace: true });
                  })
                }
              >
                {t('auth.signInToExistingAccount')}
              </Button>
            </div>
          ) : null}
          {formError ? (
            <p
              role="alert"
              className="text-destructive bg-destructive/10 rounded-md px-3 py-2 text-sm"
            >
              {formError}
            </p>
          ) : null}

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
            <div className="space-y-1.5">
              <Label htmlFor="auth-email">{t('auth.emailLabel')}</Label>
              <Input
                id="auth-email"
                type="email"
                autoComplete="email"
                placeholder={t('auth.emailPlaceholder')}
                aria-invalid={Boolean(errors.email)}
                {...register('email')}
              />
              <FieldErr err={errors.email} />
            </div>
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <Label htmlFor="auth-password">{t('auth.passwordLabel')}</Label>
                {!isSignUp ? (
                  <Link
                    to="/reset-password"
                    className="text-muted-foreground hover:text-foreground text-xs underline-offset-4 hover:underline"
                  >
                    {t('auth.forgotPassword')}
                  </Link>
                ) : null}
              </div>
              <Input
                id="auth-password"
                type="password"
                autoComplete={isSignUp ? 'new-password' : 'current-password'}
                placeholder={t('auth.passwordPlaceholder')}
                aria-invalid={Boolean(errors.password)}
                {...register('password')}
              />
              <FieldErr err={errors.password} />
            </div>
            {isSignUp ? (
              <div className="space-y-1.5">
                <Label htmlFor="auth-confirm">{t('auth.confirmPasswordLabel')}</Label>
                <Input
                  id="auth-confirm"
                  type="password"
                  autoComplete="new-password"
                  placeholder={t('auth.confirmPasswordPlaceholder')}
                  aria-invalid={Boolean(errors.confirmPassword)}
                  {...register('confirmPassword')}
                />
                <FieldErr err={errors.confirmPassword} />
              </div>
            ) : null}
            <Button type="submit" className="w-full" disabled={disabled}>
              {t(isSubmitting ? 'auth.submitting' : submitKey)}
            </Button>
          </form>

          <div className="flex items-center gap-3">
            <span className="bg-border h-px flex-1" />
            <span className="text-muted-foreground text-xs uppercase">{t('auth.orDivider')}</span>
            <span className="bg-border h-px flex-1" />
          </div>

          <div className="space-y-2.5">
            <Button
              type="button"
              variant="outline"
              className="w-full"
              disabled={disabled}
              onClick={() =>
                void run(
                  'google',
                  async () => {
                    if (isSignUp && isGuest) {
                      await auth.upgradeGuestWithGoogle();
                      toast.success(t('auth.guestUpgradedToast'));
                      navigate('/', { replace: true });
                    } else {
                      await auth.signInWithGoogle();
                      navigate(isSignUp ? '/' : from, { replace: true });
                    }
                  },
                  (e) => {
                    if (isSignUp && isGuest && isCredentialAlreadyInUse(e)) {
                      setGoogleConflict(true);
                      return true;
                    }
                    return false;
                  },
                )
              }
            >
              {t(busy === 'google' ? 'auth.submitting' : googleKey)}
            </Button>
            {!isSignUp ? (
              <Button
                type="button"
                variant="secondary"
                className="w-full"
                disabled={disabled}
                onClick={() =>
                  void run('guest', async () => {
                    await auth.continueAsGuest();
                    navigate(from, { replace: true });
                  })
                }
              >
                {t(busy === 'guest' ? 'auth.submitting' : 'auth.continueAsGuest')}
              </Button>
            ) : null}
          </div>

          {!(isSignUp && isGuest) ? (
            <p className="text-muted-foreground text-center text-sm">
              <Link
                to={isSignUp ? '/sign-in' : '/sign-up'}
                className="text-foreground underline-offset-4 hover:underline"
              >
                {t(isSignUp ? 'auth.goToSignIn' : 'auth.goToSignUp')}
              </Link>
            </p>
          ) : null}
        </CardContent>
      </Card>
    </section>
  );
}
