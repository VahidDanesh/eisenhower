import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useAuth } from './auth-context';
import { getAuthErrorKey } from './auth-error';
import { resetPasswordSchema, type ResetPasswordValues } from './auth-schemas';

export function ResetPasswordPage() {
  const { t } = useTranslation();
  const { resetPassword } = useAuth();
  const [formError, setFormError] = useState<string | null>(null);
  const [sentTo, setSentTo] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ResetPasswordValues>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { email: '' },
  });

  async function onSubmit(values: ResetPasswordValues) {
    setFormError(null);
    try {
      await resetPassword(values.email);
      setSentTo(values.email);
    } catch (error) {
      setFormError(t(getAuthErrorKey(error)));
    }
  }

  return (
    <section className="mx-auto flex w-full max-w-md flex-col justify-center py-6">
      <Card>
        <CardHeader>
          <CardTitle>
            <h1 className="text-xl font-semibold tracking-tight">
              {sentTo ? t('auth.resetSentTitle') : t('auth.resetTitle')}
            </h1>
          </CardTitle>
          <CardDescription>
            {sentTo
              ? t('auth.resetSentDescription', { email: sentTo })
              : t('auth.resetDescription')}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {sentTo ? (
            <Button asChild variant="outline" className="w-full">
              <Link to="/sign-in">{t('auth.backToSignIn')}</Link>
            </Button>
          ) : (
            <>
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
                  <Label htmlFor="reset-email">{t('auth.emailLabel')}</Label>
                  <Input
                    id="reset-email"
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

                <Button type="submit" className="w-full" disabled={isSubmitting}>
                  {isSubmitting ? t('auth.submitting') : t('auth.resetSubmit')}
                </Button>
              </form>

              <p className="text-muted-foreground text-center text-sm">
                <Link to="/sign-in" className="text-foreground underline-offset-4 hover:underline">
                  {t('auth.backToSignIn')}
                </Link>
              </p>
            </>
          )}
        </CardContent>
      </Card>
    </section>
  );
}

export default ResetPasswordPage;
