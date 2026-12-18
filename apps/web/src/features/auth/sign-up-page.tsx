import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { Button } from '@/components/ui/button';

export function SignUpPage() {
  const { t } = useTranslation();

  return (
    <section className="mx-auto flex w-full max-w-md flex-col gap-4 pt-8">
      <div className="space-y-1.5">
        <h1 className="text-2xl font-semibold tracking-tight">{t('auth.signUpTitle')}</h1>
        <p className="text-muted-foreground text-sm">{t('auth.signUpDescription')}</p>
      </div>
      <Button asChild variant="outline" className="self-start">
        <Link to="/sign-in">{t('auth.goToSignIn')}</Link>
      </Button>
    </section>
  );
}

export default SignUpPage;
