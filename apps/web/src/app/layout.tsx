import {
  Calendar,
  CloudOff,
  Columns3,
  LayoutGrid,
  Lock,
  RefreshCw,
  Target,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link, NavLink, Outlet, useMatch } from 'react-router';
import { WaymarkLogo } from '@/components/waymark-logo';
import { Button } from '@/components/ui/button';
import { AccountMenu } from '@/features/auth/account-menu';
import { useAuth } from '@/features/auth/auth-context';
import { useEntitlement } from '@/features/billing/use-entitlements';
import { useTasks } from '@/features/tasks/use-tasks';
import { toggleSoundMuted, useSoundMuted } from '@/lib/sound';
import { cn } from '@/lib/utils';

const VIEW_ITEMS = [
  { key: 'nav.board', to: '/board', icon: Columns3, feature: 'board' as const },
  { key: 'nav.goals', to: '/goals', icon: Target, feature: 'goalsView' as const },
  { key: 'nav.calendar', to: null, icon: Calendar, feature: 'calendarView' as const },
] as const;

export function AppLayout() {
  const { t } = useTranslation();
  const { user, loading } = useAuth();
  const { isFromCache, hasPendingWrites } = useTasks();
  const hasBoard = useEntitlement('board');
  const hasGoals = useEntitlement('goalsView');
  const muted = useSoundMuted();
  const isMatrixRoute = Boolean(useMatch('/'));
  const isBoardRoute = Boolean(useMatch('/board'));
  const isGoalsRoute = Boolean(useMatch('/goals'));
  const showMobileSwitcher = isMatrixRoute || isBoardRoute || isGoalsRoute;
  const signedIn = !loading && Boolean(user);

  const unlocked: Record<string, boolean> = {
    board: hasBoard,
    goalsView: hasGoals,
    calendarView: false,
  };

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
                  className={cn(
                    'focus-visible:ring-ring rounded-md px-2.5 py-1 text-xs font-medium transition-colors outline-none focus-visible:ring-2',
                    isMatrixRoute
                      ? 'bg-primary text-primary-foreground'
                      : 'text-muted-foreground hover:text-foreground',
                  )}
                >
                  {t('nav.matrix')}
                </NavLink>
                {VIEW_ITEMS.map(({ key, to, feature }) =>
                  to && unlocked[feature] ? (
                    <NavLink
                      key={key}
                      to={to}
                      className={({ isActive }) =>
                        cn(
                          'focus-visible:ring-ring rounded-md px-2.5 py-1 text-xs font-medium transition-colors outline-none focus-visible:ring-2',
                          isActive
                            ? 'bg-primary text-primary-foreground'
                            : 'text-muted-foreground hover:text-foreground',
                        )
                      }
                    >
                      {t(key)}
                    </NavLink>
                  ) : (
                    <span
                      key={key}
                      aria-disabled="true"
                      className="text-muted-foreground/60 inline-flex cursor-not-allowed items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium"
                    >
                      {t(key)}
                      <Lock aria-hidden="true" className="size-2.5" />
                    </span>
                  ),
                )}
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
              <AccountMenu />
            ) : (
              <div className="flex items-center gap-1">
                <Button asChild variant="ghost" size="sm">
                  <Link to="/sign-in">{t('nav.signIn')}</Link>
                </Button>
                <Button asChild size="sm">
                  <Link to="/sign-up">{t('nav.signUp')}</Link>
                </Button>
              </div>
            )}
          </div>
        </div>
      </header>

      {signedIn && showMobileSwitcher ? (
        <nav
          aria-label={t('nav.viewsLabel')}
          className="border-border bg-card flex h-9 shrink-0 items-center justify-center border-b md:hidden"
        >
          <div className="flex items-center gap-1 rounded-lg border p-0.5">
            <NavLink
              to="/"
              end
              aria-label={t('nav.matrix')}
              title={t('nav.matrix')}
              className={cn(
                'focus-visible:ring-ring inline-flex size-7 items-center justify-center rounded-md transition-colors outline-none focus-visible:ring-2',
                isMatrixRoute
                  ? 'bg-primary text-primary-foreground'
                  : 'text-muted-foreground hover:text-foreground',
              )}
            >
              <LayoutGrid aria-hidden="true" className="size-3.5" />
            </NavLink>
            {VIEW_ITEMS.map(({ key, to, icon: Icon, feature }) =>
              to && unlocked[feature] ? (
                <NavLink
                  key={key}
                  to={to}
                  aria-label={t(key)}
                  title={t(key)}
                  className={({ isActive }) =>
                    cn(
                      'focus-visible:ring-ring inline-flex size-7 items-center justify-center rounded-md transition-colors outline-none focus-visible:ring-2',
                      isActive
                        ? 'bg-primary text-primary-foreground'
                        : 'text-muted-foreground hover:text-foreground',
                    )
                  }
                >
                  <Icon aria-hidden="true" className="size-3.5" />
                </NavLink>
              ) : (
                <span
                  key={key}
                  aria-disabled="true"
                  aria-label={t(key)}
                  title={t(key)}
                  className="text-muted-foreground/50 relative inline-flex size-7 cursor-not-allowed items-center justify-center rounded-md"
                >
                  <Icon aria-hidden="true" className="size-3.5" />
                  <Lock
                    aria-hidden="true"
                    className="bg-card absolute right-0.5 bottom-0.5 size-2 rounded-full"
                  />
                </span>
              ),
            )}
          </div>
        </nav>
      ) : null}

      <main
        id="main-content"
        tabIndex={-1}
        className={cn(
          'flex w-full flex-1 flex-col outline-none',
          isMatrixRoute || isBoardRoute
            ? signedIn
              ? 'h-[calc(100dvh-5.25rem)] overflow-hidden p-2 md:h-[calc(100dvh-3rem)] md:p-3'
              : 'p-2 md:h-[calc(100dvh-3rem)] md:overflow-hidden md:p-3'
            : 'mx-auto max-w-6xl px-4 py-8 sm:px-6',
        )}
      >
        <Outlet />
      </main>
    </div>
  );
}
