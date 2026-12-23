import { doc, setDoc } from 'firebase/firestore';
import {
  Download,
  Lock,
  LogOut,
  Moon,
  Smartphone,
  Trash2,
  Upload,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate } from 'react-router';
import { toast } from 'sonner';
import { isDarkEffective, useTheme } from '@/components/theme-context';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/features/auth/auth-context';
import { PlanSelector, UpgradeDialog } from '@/features/billing/gate';
import { useEntitlement, useEntitlements } from '@/features/billing/use-entitlements';
import { getFirebaseServices } from '@/lib/firebase';
import { toggleSoundMuted, useSoundMuted } from '@/lib/sound';
import { cn } from '@/lib/utils';
import { ApiTokensSection } from './api-tokens-section';
import { exportUserData, importUserData } from './backup';
import { CalendarConnectionsSection } from './calendar-connections-section';
import { RemindersSection } from './reminders-section';
import { TaxonomySection } from './taxonomy-section';

type SettingsTab = 'preferences' | 'features' | 'advanced' | 'account';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
}

const TABS: Array<{ id: SettingsTab; labelKey: string }> = [
  { id: 'preferences', labelKey: 'settingsTabs.preferences' },
  { id: 'features', labelKey: 'settingsTabs.features' },
  { id: 'advanced', labelKey: 'settingsTabs.advanced' },
  { id: 'account', labelKey: 'settingsTabs.account' },
];

function ToggleSwitch({
  checked,
  label,
  onClick,
}: {
  checked: boolean;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={onClick}
      className={cn(
        'inline-flex h-6 w-11 shrink-0 items-center rounded-full p-0.5 transition-colors',
        checked ? 'bg-primary' : 'bg-input',
      )}
    >
      <span
        className={cn(
          'size-5 rounded-full bg-white shadow-xs transition-transform',
          checked && 'translate-x-5',
        )}
      />
    </button>
  );
}

export function SettingsPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { user, signOut } = useAuth();
  const { theme, setTheme } = useTheme();
  const { plan } = useEntitlements();
  const canDarkMode = useEntitlement('darkMode');
  const darkActive =
    canDarkMode &&
    isDarkEffective(
      theme,
      typeof window !== 'undefined' && window.matchMedia('(prefers-color-scheme: dark)').matches,
    );
  const muted = useSoundMuted();
  const fileRef = useRef<HTMLInputElement>(null);
  const [tab, setTab] = useState<SettingsTab>('preferences');
  const [busy, setBusy] = useState<'export' | 'import' | null>(null);
  const [upgradeOpen, setUpgradeOpen] = useState(false);
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);

  useEffect(() => {
    const onPrompt = (event: Event) => {
      event.preventDefault();
      setInstallPrompt(event as BeforeInstallPromptEvent);
    };
    const onKey = (event: KeyboardEvent) => {
      // A dialog on top handles Escape itself.
      if (event.key === 'Escape' && !event.defaultPrevented) navigate('/');
    };
    window.addEventListener('beforeinstallprompt', onPrompt);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt);
      window.removeEventListener('keydown', onKey);
    };
  }, [navigate]);

  function handleDarkToggle() {
    const next = darkActive ? 'light' : 'dark';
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
      const count = await importUserData(user.uid, text, plan);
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

  async function handleSignOut() {
    await signOut();
    toast.success(t('auth.signedOutToast'));
    navigate('/sign-in', { replace: true });
  }

  const activeTab = TABS.find((item) => item.id === tab)!;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/25 p-2 backdrop-blur-[1px] sm:p-6"
    >
      <div className="bg-card border-border flex h-[min(92dvh,740px)] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border shadow-2xl">
        <div className="border-border relative flex h-14 shrink-0 items-center justify-center border-b px-4">
          <h1 id="settings-modal-title" className="font-heading text-lg font-bold">
            {t('settings.title')}
          </h1>
          <Link
            to="/"
            aria-label={t('matrix.close')}
            className="border-border text-muted-foreground hover:bg-accent hover:text-foreground absolute right-3 inline-flex size-9 items-center justify-center rounded-lg border transition-colors"
          >
            <X aria-hidden="true" className="size-4" />
          </Link>
        </div>

        <div className="flex min-h-0 flex-1 flex-col sm:flex-row">
          <nav
            aria-label={t('settings.title')}
            className="bg-sidebar border-border grid shrink-0 grid-cols-4 gap-1 border-b p-1.5 sm:flex sm:w-52 sm:flex-col sm:border-r sm:border-b-0 sm:p-3"
          >
            {TABS.map((item) => {
              const active = item.id === tab;
              return (
                <button
                  key={item.id}
                  type="button"
                  aria-current={active ? 'page' : undefined}
                  onClick={() => setTab(item.id)}
                  className={cn(
                    'flex items-center justify-center rounded-lg px-2 py-1.5 text-center text-xs font-medium transition-colors sm:justify-start sm:px-3 sm:py-2 sm:text-left sm:text-sm',
                    active
                      ? 'bg-card border-b-primary sm:border-l-primary text-foreground border-b-2 shadow-xs sm:border-b-0 sm:border-l-2'
                      : 'text-muted-foreground hover:text-foreground',
                  )}
                >
                  {t(item.labelKey)}
                </button>
              );
            })}
          </nav>

          <div className="flex-1 overflow-y-auto p-5 sm:p-7">
            <h2 className="text-primary mb-2 font-sans text-xs font-semibold tracking-wider uppercase">
              {t(activeTab.labelKey)}
            </h2>

            {tab === 'preferences' ? (
              <div className="divide-border divide-y">
                <div className="flex items-center justify-between gap-4 py-4">
                  <div className="flex items-center gap-3">
                    <Moon aria-hidden="true" className="text-muted-foreground size-4 shrink-0" />
                    <div>
                      <p className="text-sm font-medium">{t('settings.themeDark')}</p>
                      <p className="text-muted-foreground text-xs">{t('settings.darkModeDesc')}</p>
                    </div>
                  </div>
                  {canDarkMode ? (
                    <ToggleSwitch
                      checked={darkActive}
                      label={t('settings.themeDark')}
                      onClick={handleDarkToggle}
                    />
                  ) : (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setUpgradeOpen(true)}
                    >
                      <Lock aria-hidden="true" className="size-3.5" />
                      {t('plans.tier.general')}
                    </Button>
                  )}
                </div>

                <div className="flex items-center justify-between gap-4 py-4">
                  <div className="flex items-center gap-3">
                    {muted ? (
                      <VolumeX
                        aria-hidden="true"
                        className="text-muted-foreground size-4 shrink-0"
                      />
                    ) : (
                      <Volume2
                        aria-hidden="true"
                        className="text-muted-foreground size-4 shrink-0"
                      />
                    )}
                    <div>
                      <p className="text-sm font-medium">{t('matrix.muteSounds')}</p>
                      <p className="text-muted-foreground text-xs">
                        {t('settings.muteSoundsDesc')}
                      </p>
                    </div>
                  </div>
                  <ToggleSwitch
                    checked={muted}
                    label={t('matrix.muteSounds')}
                    onClick={toggleSoundMuted}
                  />
                </div>

                <RemindersSection />

                {installPrompt ? (
                  <div className="flex items-center justify-between gap-4 py-4">
                    <div className="flex items-center gap-3">
                      <Smartphone
                        aria-hidden="true"
                        className="text-muted-foreground size-4 shrink-0"
                      />
                      <div>
                        <p className="text-sm font-medium">{t('settings.installButton')}</p>
                        <p className="text-muted-foreground text-xs">{t('settings.installDesc')}</p>
                      </div>
                    </div>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        void installPrompt.prompt().finally(() => setInstallPrompt(null));
                      }}
                    >
                      {t('settings.installButton')}
                    </Button>
                  </div>
                ) : null}
              </div>
            ) : null}

            {tab === 'features' ? (
              <div className="space-y-6 pt-2">
                <div className="space-y-2">
                  <h3 className="font-sans text-sm font-semibold">{t('plans.heading')}</h3>
                  <PlanSelector currentPlan={plan} />
                </div>
                <TaxonomySection />
              </div>
            ) : null}

            {tab === 'advanced' ? (
              <div className="space-y-6 pt-2">
                <CalendarConnectionsSection />
                <ApiTokensSection />
                <div className="space-y-3">
                  <h3 className="font-sans text-sm font-semibold">{t('settings.dataHeading')}</h3>
                  <div className="flex flex-wrap gap-2">
                    <Button
                      type="button"
                      onClick={() => void handleExport()}
                      disabled={busy !== null}
                    >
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
                  </div>
                </div>
              </div>
            ) : null}

            {tab === 'account' ? (
              <div className="divide-border divide-y">
                <div className="flex items-center justify-between gap-4 py-4">
                  <div>
                    <p className="text-sm font-medium">{t('auth.accountHeading')}</p>
                    <p className="text-muted-foreground text-xs">
                      {user?.isAnonymous ? t('auth.guestLabel') : (user?.email ?? '')}
                    </p>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => void handleSignOut()}
                  >
                    <LogOut aria-hidden="true" className="size-4" />
                    {t('auth.signOut')}
                  </Button>
                </div>
                <div className="py-4">
                  <p className="text-destructive mb-2 text-sm font-medium">
                    {t('settings.dangerHeading')}
                  </p>
                  <Button asChild variant="destructive" size="sm">
                    <Link to="/account/delete">
                      <Trash2 aria-hidden="true" className="size-4" />
                      {t('settings.deleteAccountLink')}
                    </Link>
                  </Button>
                </div>
              </div>
            ) : null}
          </div>
        </div>
      </div>
      <UpgradeDialog open={upgradeOpen} onOpenChange={setUpgradeOpen} feature="darkMode" />
    </div>
  );
}

export default SettingsPage;
