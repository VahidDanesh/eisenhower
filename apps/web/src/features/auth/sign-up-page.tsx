import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate } from 'react-router';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useAuth } from './auth-context';
import { getAuthErrorKey, isCredentialAlreadyInUse } from './auth-error';
import { signUpSchema, type SignUpValues } from './auth-schemas';

export function SignUpPage() {
  const { t } = useTranslation();
  const { user, signUpWithEmail, signInWithGoogle, upgradeGuestWithGoogle } = useAuth();
  const navigate = useNavigate();
  const [formError, setFormError] = useState<string | null>(null);
  const [showExistingGoogleChoice, setShowExistingGoogleChoice] = useState(false);
  const [busyGoogle, setBusyGoogle] = useState(false);

  const isGuest = Boolean(user?.isAnonymous);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<SignUpValues>({
    resolver: zodResolver(signUpSchema),
    defaultValues: { email: '', password: '', confirmPassword: '' },
  });

  async function onSubmit(values: SignUpValues) {
    setFormError(null);
    try {
      await signUpWithEmail(values.email, values.password);
      toast.success(t('auth.verificationSentToast'));
      navigate('/verify-email', { replace: true });
    } catch (error) {
      setFormError(t(getAuthErrorKey(error)));
    }
  }

  async function handleGoogle() {
    setFormError(null);
    setShowExistingGoogleChoice(false);
    setBusyGoogle(true);
    try {
      if (isGuest) {
        await upgradeGuestWithGoogle();
        toast.success(t('auth.guestUpgradedToast'));
      } else {
        await signInWithGoogle();
      }
      navigate('/', { replace: true });
    } catch (error) {
      if (isGuest && isCredentialAlreadyInUse(error)) {
        setShowExistingGoogleChoice(true);
      } else {
        setFormError(t(getAuthErrorKey(error)));
      }
    } finally {
      setBusyGoogle(false);
    }
  }

  async function handleSignInExistingGoogle() {
    setFormError(null);
    setBusyGoogle(true);
    try {
      await signInWithGoogle();
      navigate('/', { replace: true });
    } catch (error) {
      setFormError(t(getAuthErrorKey(error)));
    } finally {
      setBusyGoogle(false);
    }
  }

  const disabled = isSubmitting || busyGoogle;

  return (
    <section className="mx-auto flex w-full max-w-md flex-col justify-center py-6">
      <Card>
        <CardHeader>
          <CardTitle>
            <h1 className="text-xl font-semibold tracking-tight">
              {isGuest ? t('auth.upgradeGuestTitle') : t('auth.signUpTitle')}
            </h1>
          </CardTitle>
          <CardDescription>
            {isGuest ? t('auth.upgradeGuestNotice') : t('auth.signUpDescription')}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          {showExistingGoogleChoice ? (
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
                onClick={() => void handleSignInExistingGoogle()}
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
              <Label htmlFor="sign-up-email">{t('auth.emailLabel')}</Label>
              <Input
                id="sign-up-email"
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
              <Label htmlFor="sign-up-password">{t('auth.passwordLabel')}</Label>
              <Input
                id="sign-up-password"
                type="password"
                autoComplete="new-password"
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

            <div className="space-y-1.5">
              <Label htmlFor="sign-up-confirm-password">{t('auth.confirmPasswordLabel')}</Label>
              <Input
                id="sign-up-confirm-password"
                type="password"
                autoComplete="new-password"
                placeholder={t('auth.confirmPasswordPlaceholder')}
                aria-invalid={Boolean(errors.confirmPassword)}
                {...register('confirmPassword')}
              />
              {errors.confirmPassword?.message ? (
                <p role="alert" className="text-destructive text-xs">
                  {t(errors.confirmPassword.message)}
                </p>
              ) : null}
            </div>

            <Button type="submit" className="w-full" disabled={disabled}>
              {isSubmitting
                ? t('auth.submitting')
                : isGuest
                  ? t('auth.upgradeEmailSubmit')
                  : t('auth.signUpSubmit')}
            </Button>
          </form>

          <div className="flex items-center gap-3">
            <span className="bg-border h-px flex-1" />
            <span className="text-muted-foreground text-xs uppercase">{t('auth.orDivider')}</span>
            <span className="bg-border h-px flex-1" />
          </div>

          <Button
            type="button"
            variant="outline"
            className="w-full"
            disabled={disabled}
            onClick={() => void handleGoogle()}
          >
            {busyGoogle
              ? t('auth.submitting')
              : isGuest
                ? t('auth.upgradeWithGoogle')
                : t('auth.continueWithGoogle')}
          </Button>

          {!isGuest ? (
            <p className="text-muted-foreground text-center text-sm">
              <Link to="/sign-in" className="text-foreground underline-offset-4 hover:underline">
                {t('auth.goToSignIn')}
              </Link>
            </p>
          ) : null}
        </CardContent>
      </Card>
    </section>
  );
}

export default SignUpPage;
