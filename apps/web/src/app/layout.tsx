import { CloudOff, Lock, Menu, RefreshCw, Volume2, VolumeX } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, NavLink, Outlet, useMatch } from 'react-router';
import { WaymarkLogo } from '@/components/waymark-logo';
import { Button } from '@/components/ui/button';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet';
import { AccountMenu } from '@/features/auth/account-menu';
import { useAuth } from '@/features/auth/auth-context';
import { useTasks } from '@/features/tasks/use-tasks';
import { toggleSoundMuted, useSoundMuted } from '@/lib/sound';
import { cn } from '@/lib/utils';

const LOCKED_VIEWS = ['nav.board', 'nav.goals', 'nav.calendar'] as const;

export function AppLayout() {
  const { t } = useTranslation();
  const { user, loading } = useAuth();
  const { isFromCache, hasPendingWrites } = useTasks();
  const muted = useSoundMuted();
  const [menuOpen, setMenuOpen] = useState(false);
  const isMatrixRoute = Boolean(useMatch('/'));
  const signedIn = !loading && Boolean(user);

  return (
    <div className="bg-background text-foreground flex min-h-svh flex-col">
      <a
        href="#main-content"
        className="bg-primary text-primary-foreground sr-only rounded-md px-3 py-2 text-sm font-medium focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50"
      >
        {t('app.skipToContent')}
      </a>

      <header className="border-border bg-card sticky top-0 z-40 h-12 shrink-0 border-b">
        <div className="flex h-full items-center justify-between gap-2 px-3 sm:px-4 md:grid md:grid-cols-[1fr_auto_1fr]">
          <Link
            to="/"
            className="focus-visible:ring-ring justify-self-start rounded-sm outline-none focus-visible:ring-2"
          >
            <WaymarkLogo />
          </Link>

          <nav
            aria-label={t('nav.viewsLabel')}
            className="hidden items-center gap-0.5 rounded-lg border p-0.5 md:flex"
          >
            {signedIn ? (
              <>
                <NavLink
                  to="/"
                  end
                  className={({ isActive }) =>
                    cn(
                      'focus-visible:ring-ring rounded-md px-2.5 py-1 text-xs font-medium transition-colors outline-none focus-visible:ring-2',
                      isActive
                        ? 'bg-primary text-primary-foreground'
                        : 'text-muted-foreground hover:text-foreground',
                    )
                  }
                >
                  {t('nav.matrix')}
                </NavLink>
                {LOCKED_VIEWS.map((key) => (
                  <span
                    key={key}
                    aria-disabled="true"
                    className="text-muted-foreground/60 inline-flex cursor-not-allowed items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium"
                  >
                    {t(key)}
                    <Lock aria-hidden="true" className="size-2.5" />
                  </span>
                ))}
              </>
            ) : null}
          </nav>

          <div className="flex items-center justify-self-end gap-1">
            {signedIn && isFromCache ? (
              <span
                role="status"
                aria-label={t('matrix.syncOffline')}
                title={t('matrix.syncOffline')}
                className="text-muted-foreground inline-flex size-8 items-center justify-center rounded-md"
              >
                <CloudOff aria-hidden="true" className="size-4" />
              </span>
            ) : signedIn && hasPendingWrites ? (
              <span
                role="status"
                aria-label={t('matrix.syncPending')}
                title={t('matrix.syncPending')}
                className="text-muted-foreground inline-flex size-8 items-center justify-center rounded-md"
              >
                <RefreshCw aria-hidden="true" className="size-3.5 animate-spin" />
              </span>
            ) : null}

            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              onClick={toggleSoundMuted}
              aria-label={muted ? t('matrix.unmuteSounds') : t('matrix.muteSounds')}
              title={muted ? t('matrix.unmuteSounds') : t('matrix.muteSounds')}
              aria-pressed={muted}
            >
              {muted ? (
                <VolumeX aria-hidden="true" className="size-4" />
              ) : (
                <Volume2 aria-hidden="true" className="size-4" />
              )}
            </Button>

            {signedIn ? (
              <div className="hidden md:flex">
                <AccountMenu />
              </div>
            ) : (
              <div className="hidden items-center gap-1 md:flex">
                <Button asChild variant="ghost" size="sm">
                  <Link to="/sign-in">{t('nav.signIn')}</Link>
                </Button>
                <Button asChild size="sm">
                  <Link to="/sign-up">{t('nav.signUp')}</Link>
                </Button>
              </div>
            )}

            <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
              <SheetTrigger asChild>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  className="md:hidden"
                  aria-label={t('nav.openMenu')}
                >
                  <Menu className="size-4" />
                </Button>
              </SheetTrigger>
              <SheetContent side="right" className="w-72">
                <SheetHeader>
                  <SheetTitle>{t('nav.menuTitle')}</SheetTitle>
                  <SheetDescription>{t('nav.menuDescription')}</SheetDescription>
                </SheetHeader>
                <nav aria-label={t('nav.primaryLabel')} className="mt-4 flex flex-col gap-2 px-4">
                  {signedIn ? (
                    <>
                      <NavLink
                        to="/"
                        end
                        onClick={() => setMenuOpen(false)}
                        className="bg-accent text-accent-foreground rounded-md px-3 py-2 text-sm font-medium"
                      >
                        {t('nav.matrix')}
                      </NavLink>
                      {LOCKED_VIEWS.map((key) => (
                        <span
                          key={key}
                          aria-disabled="true"
                          className="text-muted-foreground/60 inline-flex items-center justify-between rounded-md px-3 py-2 text-sm"
                        >
                          {t(key)}
                          <Lock aria-hidden="true" className="size-3.5" />
                        </span>
                      ))}
                      <div className="pt-2">
                        <AccountMenu onNavigate={() => setMenuOpen(false)} />
                      </div>
                    </>
                  ) : (
                    <>
                      <Link
                        to="/sign-in"
                        onClick={() => setMenuOpen(false)}
                        className="hover:bg-muted rounded-md px-3 py-2 text-sm font-medium"
                      >
                        {t('nav.signIn')}
                      </Link>
                      <Link
                        to="/sign-up"
                        onClick={() => setMenuOpen(false)}
                        className="hover:bg-muted rounded-md px-3 py-2 text-sm font-medium"
                      >
                        {t('nav.signUp')}
                      </Link>
                    </>
                  )}
                </nav>
              </SheetContent>
            </Sheet>
          </div>
        </div>
      </header>

      <main
        id="main-content"
        tabIndex={-1}
        className={cn(
          'flex w-full flex-1 flex-col outline-none',
          isMatrixRoute
            ? 'p-2 md:h-[calc(100dvh-3rem)] md:overflow-hidden md:p-3'
            : 'mx-auto max-w-6xl px-4 py-8 sm:px-6',
        )}
      >
        <Outlet />
      </main>
    </div>
  );
}
