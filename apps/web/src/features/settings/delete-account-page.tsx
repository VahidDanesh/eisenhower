import { ArrowLeft } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate } from 'react-router';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useAuth } from '@/features/auth/auth-context';
import { deleteUserAccountData } from './backup';

export function DeleteAccountPage() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [confirmText, setConfirmText] = useState('');
  const [busy, setBusy] = useState(false);

  async function handleDelete(event: FormEvent) {
    event.preventDefault();
    if (!user || confirmText !== 'DELETE' || busy) return;
    setBusy(true);
    try {
      await deleteUserAccountData(user);
      toast.success(t('settings.deletedToast'));
      navigate('/sign-in', { replace: true });
    } catch (error) {
      const code =
        typeof error === 'object' && error !== null && 'code' in error
          ? String((error as { code: unknown }).code)
          : '';
      toast.error(
        t(code === 'auth/requires-recent-login' ? 'settings.deleteReauth' : 'settings.deleteError'),
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="mx-auto flex w-full max-w-md flex-col gap-6">
      <Button asChild variant="ghost" size="sm" className="self-start">
        <Link to="/settings">
          <ArrowLeft aria-hidden="true" className="size-4" />
          {t('settings.title')}
        </Link>
      </Button>

      <Card className="border-destructive/40">
        <CardHeader>
          <CardTitle>
            <h1 className="text-destructive text-xl font-semibold">{t('settings.deleteTitle')}</h1>
          </CardTitle>
          <CardDescription>{t('settings.deleteDescription')}</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={(event) => void handleDelete(event)} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="delete-confirm">{t('settings.deleteConfirmLabel')}</Label>
              <Input
                id="delete-confirm"
                value={confirmText}
                onChange={(event) => setConfirmText(event.target.value)}
                autoComplete="off"
              />
            </div>
            <Button
              type="submit"
              variant="destructive"
              className="w-full"
              disabled={confirmText !== 'DELETE' || busy}
            >
              {t('settings.deleteButton')}
            </Button>
          </form>
        </CardContent>
      </Card>
    </section>
  );
}

export default DeleteAccountPage;
