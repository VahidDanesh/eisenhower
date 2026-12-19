import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Link, useLocation, useNavigate } from 'react-router';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useAuth } from './auth-context';
import { getAuthErrorKey } from './auth-error';
import { signInSchema, type SignInValues } from './auth-schemas';

export function SignInPage() {
  const { t } = useTranslation();
  const { user, signInWithEmail, signInWithGoogle, continueAsGuest } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [formError, setFormError] = useState<string | null>(null);
  const [busyAction, setBusyAction] = useState<'google' | 'guest' | null>(null);

  const from = (location.state as { from?: { pathname?: string } } | null)?.from?.pathname ?? '/';
  const isGuest = Boolean(user?.isAnonymous);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<SignInValues>({
    resolver: zodResolver(signInSchema),
    defaultValues: { email: '', password: '' },
  });

  async function onSubmit(values: SignInValues) {
    setFormError(null);
    try {
      const user = await signInWithEmail(values.email, values.password);
      navigate(user.emailVerified ? from : '/verify-email', { replace: true });
    } catch (error) {
      setFormError(t(getAuthErrorKey(error)));
    }
  }

  async function handleGoogle() {
    setFormError(null);
    setBusyAction('google');
    try {
      await signInWithGoogle();
      navigate(from, { replace: true });
    } catch (error) {
      setFormError(t(getAuthErrorKey(error)));
    } finally {
      setBusyAction(null);
    }
  }

  async function handleGuest() {
    setFormError(null);
    setBusyAction('guest');
    try {
      await continueAsGuest();
      navigate(from, { replace: true });
    } catch (error) {
      setFormError(t(getAuthErrorKey(error)));
    } finally {
      setBusyAction(null);
    }
  }

  const disabled = isSubmitting || busyAction !== null;

  return (
    <section className="mx-auto flex w-full max-w-md flex-col justify-center py-6">
      <Card>
        <CardHeader>
          <CardTitle>
            <h1 className="text-xl font-semibold tracking-tight">{t('auth.signInTitle')}</h1>
          </CardTitle>
          <CardDescription>{t('auth.signInDescription')}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          {isGuest ? (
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
              <Label htmlFor="sign-in-email">{t('auth.emailLabel')}</Label>
              <Input
                id="sign-in-email"
                type="email"
                autoComplete="email"
                placeholder={t('auth.emailPlaceholder')}
                aria-invalid={Boolean(errors.email)}
                {...register('email')}
              />
              {errors.email?.message ? (
                <p role="alert" className="text-destructive text-xs">
                  {t(errors.email.message)}
                </p>
              ) : null}
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <Label htmlFor="sign-in-password">{t('auth.passwordLabel')}</Label>
                <Link
                  to="/reset-password"
                  className="text-muted-foreground hover:text-foreground text-xs underline-offset-4 hover:underline"
                >
                  {t('auth.forgotPassword')}
                </Link>
              </div>
              <Input
                id="sign-in-password"
                type="password"
                autoComplete="current-password"
                placeholder={t('auth.passwordPlaceholder')}
                aria-invalid={Boolean(errors.password)}
                {...register('password')}
              />
              {errors.password?.message ? (
                <p role="alert" className="text-destructive text-xs">
                  {t(errors.password.message)}
                </p>
              ) : null}
            </div>

            <Button type="submit" className="w-full" disabled={disabled}>
              {isSubmitting ? t('auth.submitting') : t('auth.signInSubmit')}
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
              onClick={() => void handleGoogle()}
            >
              {busyAction === 'google' ? t('auth.submitting') : t('auth.continueWithGoogle')}
            </Button>
            <Button
              type="button"
              variant="secondary"
              className="w-full"
              disabled={disabled}
              onClick={() => void handleGuest()}
            >
              {busyAction === 'guest' ? t('auth.submitting') : t('auth.continueAsGuest')}
            </Button>
          </div>

          <p className="text-muted-foreground text-center text-sm">
            <Link to="/sign-up" className="text-foreground underline-offset-4 hover:underline">
              {t('auth.goToSignUp')}
            </Link>
          </p>
        </CardContent>
      </Card>
    </section>
  );
}

export default SignInPage;
