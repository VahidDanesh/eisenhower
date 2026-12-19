import { doc, setDoc } from 'firebase/firestore';
import { ArrowLeft, Download, Monitor, Moon, Smartphone, Sun, Trash2, Upload } from 'lucide-react';
import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { toast } from 'sonner';
import { useTheme, type Theme } from '@/components/theme-context';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useAuth } from '@/features/auth/auth-context';
import { Gate, PlanSelector } from '@/features/billing/gate';
import { useEntitlements } from '@/features/billing/use-entitlements';
import { getFirebaseServices } from '@/lib/firebase';
import { ApiTokensSection } from './api-tokens-section';
import { exportUserData, importUserData } from './backup';
import { RemindersSection } from './reminders-section';
import { TaxonomySection } from './taxonomy-section';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
}

const THEME_OPTIONS: Array<{ value: Theme; labelKey: string; icon: typeof Sun }> = [
  { value: 'light', labelKey: 'settings.themeLight', icon: Sun },
  { value: 'dark', labelKey: 'settings.themeDark', icon: Moon },
  { value: 'system', labelKey: 'settings.themeSystem', icon: Monitor },
];

export function SettingsPage() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const { theme, setTheme } = useTheme();
  const { plan } = useEntitlements();
  const fileRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState<'export' | 'import' | null>(null);
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);

  useEffect(() => {
    const onPrompt = (event: Event) => {
      event.preventDefault();
      setInstallPrompt(event as BeforeInstallPromptEvent);
    };
    window.addEventListener('beforeinstallprompt', onPrompt);
    return () => window.removeEventListener('beforeinstallprompt', onPrompt);
  }, []);

  function handleThemeChange(next: Theme) {
    setTheme(next);
    if (!user) return;
    const { db } = getFirebaseServices();
    setDoc(doc(db, 'users', user.uid), { settings: { theme: next } }, { merge: true }).catch(() => {
      toast.error(t('settings.themeSaveError'));
    });
  }

  async function handleExport() {
    if (!user) return;
    setBusy('export');
    try {
      await exportUserData(user.uid);
      toast.success(t('settings.exportedToast'));
    } catch {
      toast.error(t('settings.exportError'));
    } finally {
      setBusy(null);
    }
  }

  async function handleImportFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file || !user) return;
    setBusy('import');
    try {
      const text = await file.text();
      const count = await importUserData(user.uid, text);
      toast.success(t('settings.importedToast', { count }));
    } catch (error) {
      const isValidation =
        error instanceof SyntaxError ||
        (typeof error === 'object' && error !== null && 'issues' in error);
      toast.error(t(isValidation ? 'settings.importInvalid' : 'settings.importError'));
    } finally {
      setBusy(null);
    }
  }

  return (
    <section className="mx-auto flex w-full max-w-lg flex-col gap-6">
      <div className="flex items-center gap-2">
        <Button asChild variant="ghost" size="sm">
          <Link to="/">
            <ArrowLeft aria-hidden="true" className="size-4" />
            {t('settings.backToMatrix')}
          </Link>
        </Button>
      </div>

      <h1 className="text-xl font-semibold tracking-tight">{t('settings.title')}</h1>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">{t('plans.heading')}</CardTitle>
        </CardHeader>
        <CardContent>
          <PlanSelector currentPlan={plan} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">{t('settings.appearanceHeading')}</CardTitle>
        </CardHeader>
        <CardContent>
          <Gate feature="darkMode">
            <div role="group" aria-label={t('settings.appearanceHeading')} className="flex gap-2">
              {THEME_OPTIONS.map(({ value, labelKey, icon: Icon }) => (
                <Button
                  key={value}
                  type="button"
                  size="sm"
                  variant={theme === value ? 'default' : 'outline'}
                  aria-pressed={theme === value}
                  onClick={() => handleThemeChange(value)}
                >
                  <Icon aria-hidden="true" className="size-4" />
                  {t(labelKey)}
                </Button>
              ))}
            </div>
          </Gate>
        </CardContent>
      </Card>

      <TaxonomySection />
      <RemindersSection />
      <ApiTokensSection />

      <Card>
        <CardHeader>
          <CardTitle className="text-base">{t('settings.dataHeading')}</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-3">
          <Button type="button" onClick={() => void handleExport()} disabled={busy !== null}>
            <Download aria-hidden="true" className="size-4" />
            {t('settings.exportButton')}
          </Button>
          <Button
            type="button"
            variant="outline"
            disabled={busy !== null}
            onClick={() => fileRef.current?.click()}
          >
            <Upload aria-hidden="true" className="size-4" />
            {t('settings.importButton')}
          </Button>
          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            onChange={(event) => void handleImportFile(event)}
            className="hidden"
          />
          {installPrompt ? (
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                void installPrompt.prompt().finally(() => setInstallPrompt(null));
              }}
            >
              <Smartphone aria-hidden="true" className="size-4" />
              {t('settings.installButton')}
            </Button>
          ) : null}
        </CardContent>
      </Card>

      <Card className="border-destructive/40">
        <CardHeader>
          <CardTitle className="text-destructive text-base">
            {t('settings.dangerHeading')}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <Button asChild variant="destructive">
            <Link to="/account/delete">
              <Trash2 aria-hidden="true" className="size-4" />
              {t('settings.deleteAccountLink')}
            </Link>
          </Button>
        </CardContent>
      </Card>
    </section>
  );
}

export default SettingsPage;
