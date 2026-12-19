import {
  Calendar,
  CloudOff,
  Columns3,
  LayoutGrid,
  Lock,
  RefreshCw,
  Sparkles,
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
import { QuickCapture } from '@/features/inbox/quick-capture';
import { useTasks } from '@/features/tasks/use-tasks';
import { toggleSoundMuted, useSoundMuted } from '@/lib/sound';
import { cn } from '@/lib/utils';

const VIEW_ITEMS = [
  { key: 'nav.now', to: '/now', icon: Sparkles },
  { key: 'nav.matrix', to: '/', icon: LayoutGrid, end: true },
  { key: 'nav.board', to: '/board', icon: Columns3, feature: 'board' },
  { key: 'nav.goals', to: '/goals', icon: Target, feature: 'goalsView' },
  { key: 'nav.calendar', to: '/calendar', icon: Calendar, feature: 'calendarView' },
] as const;

export function AppLayout() {
  const { t } = useTranslation();
  const { user, loading } = useAuth();
  const { isFromCache, hasPendingWrites } = useTasks();
  const unlocked: Record<string, boolean> = {
    board: useEntitlement('board'),
    goalsView: useEntitlement('goalsView'),
    calendarView: useEntitlement('calendarView'),
  };
  const muted = useSoundMuted();
  const isNow = Boolean(useMatch('/now'));
  const isMatrix = Boolean(useMatch('/'));
  const isBoard = Boolean(useMatch('/board'));
  const isGoals = Boolean(useMatch('/goals'));
  const isCalendar = Boolean(useMatch('/calendar'));
  const signedIn = !loading && Boolean(user);

  const renderLinks = (iconOnly: boolean) =>
    VIEW_ITEMS.map((item) => {
      const Icon = item.icon;
      const isAllowed = !('feature' in item) || unlocked[item.feature];
      const base = iconOnly
        ? 'inline-flex size-7 items-center justify-center rounded-md'
        : 'inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium';
      if (!isAllowed) {
        return (
          <span
            key={item.key}
            aria-disabled="true"
            aria-label={iconOnly ? t(item.key) : undefined}
            title={iconOnly ? t(item.key) : undefined}
            className={cn(base, 'text-muted-foreground/55 relative cursor-not-allowed')}
          >
            {iconOnly ? <Icon aria-hidden="true" className="size-3.5" /> : t(item.key)}
            <Lock
              aria-hidden="true"
              className={
                iconOnly ? 'bg-card absolute right-0.5 bottom-0.5 size-2 rounded-full' : 'size-2.5'
              }
            />
          </span>
        );
      }
      return (
        <NavLink
          key={item.key}
          to={item.to}
          end={'end' in item}
          aria-label={iconOnly ? t(item.key) : undefined}
          title={iconOnly ? t(item.key) : undefined}
          className={({ isActive }) =>
            cn(
              base,
              'focus-visible:ring-ring transition-colors outline-none focus-visible:ring-2',
              (item.to === '/' ? isMatrix : isActive)
                ? 'bg-primary text-primary-foreground'
                : 'text-muted-foreground hover:text-foreground',
            )
          }
        >
          {iconOnly ? <Icon aria-hidden="true" className="size-3.5" /> : t(item.key)}
        </NavLink>
      );
    });

  const fullHeightRoute = isMatrix || isBoard || isCalendar;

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
            {signedIn ? renderLinks(false) : null}
          </nav>
          <div className="flex items-center justify-self-end gap-1">
            {signedIn && (isFromCache || hasPendingWrites) ? (
              <span
                role="status"
                aria-label={t(isFromCache ? 'matrix.syncOffline' : 'matrix.syncPending')}
                title={t(isFromCache ? 'matrix.syncOffline' : 'matrix.syncPending')}
                className="text-muted-foreground inline-flex size-8 items-center justify-center rounded-md"
              >
                {isFromCache ? (
                  <CloudOff aria-hidden="true" className="size-4" />
                ) : (
                  <RefreshCw aria-hidden="true" className="size-3.5 animate-spin" />
                )}
              </span>
            ) : null}
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              onClick={toggleSoundMuted}
              aria-label={t(muted ? 'matrix.unmuteSounds' : 'matrix.muteSounds')}
              title={t(muted ? 'matrix.unmuteSounds' : 'matrix.muteSounds')}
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

      {signedIn && (fullHeightRoute || isGoals || isNow) ? (
        <nav
          aria-label={t('nav.viewsLabel')}
          className="border-border bg-card flex h-9 shrink-0 items-center justify-center border-b md:hidden"
        >
          <div className="flex items-center gap-1 rounded-lg border p-0.5">{renderLinks(true)}</div>
        </nav>
      ) : null}

      <main
        id="main-content"
        tabIndex={-1}
        className={cn(
          'flex w-full flex-1 flex-col outline-none',
          fullHeightRoute
            ? signedIn
              ? 'h-[calc(100dvh-5.25rem)] overflow-hidden p-2 md:h-[calc(100dvh-3rem)] md:p-3'
              : 'p-2 md:h-[calc(100dvh-3rem)] md:overflow-hidden md:p-3'
            : 'mx-auto max-w-6xl px-4 py-8 sm:px-6',
        )}
      >
        <Outlet />
      </main>
      {signedIn ? <QuickCapture isMatrix={isMatrix} /> : null}
    </div>
  );
}
