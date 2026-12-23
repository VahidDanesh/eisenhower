import {
  Calendar,
  CloudOff,
  Columns3,
  LayoutGrid,
  ListFilter,
  Lock,
  RefreshCw,
  Search,
  Settings,
  Sparkles,
  Target,
} from 'lucide-react';
import { lazy, Suspense, useState } from 'react';
import { useHotkeys } from 'react-hotkeys-hook';
import { useTranslation } from 'react-i18next';
import { Link, NavLink, Outlet, useMatch, useNavigate } from 'react-router';
import { AppLogo } from '@/components/app-logo';
import { CompletedPopover } from '@/components/completed-popover';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/features/auth/auth-context';
import { useEntitlement } from '@/features/billing/use-entitlements';
import { QuickCapture } from '@/features/inbox/quick-capture';
import { isDialogOpen } from '@/features/matrix/shortcuts';
import { ShortcutsDialog } from '@/features/matrix/shortcuts-dialog';
import { useTasks } from '@/features/tasks/use-tasks';
import { cn } from '@/lib/utils';

const CommandPalette = lazy(() =>
  import('@/features/matrix/command-palette').then((mod) => ({ default: mod.CommandPalette })),
);

const VIEW_ITEMS = [
  { key: 'nav.now', to: '/now', icon: Sparkles },
  { key: 'nav.matrix', to: '/', icon: LayoutGrid, end: true },
  { key: 'nav.board', to: '/board', icon: Columns3, feature: 'board' },
  { key: 'nav.goals', to: '/goals', icon: Target, feature: 'goalsView' },
  { key: 'nav.calendar', to: '/calendar', icon: Calendar, feature: 'calendarView' },
] as const;

const PILL_BTN =
  'bg-card border-border text-foreground hover:bg-accent focus-visible:ring-ring inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-full border px-2.5 text-xs font-medium transition-colors outline-none focus-visible:ring-2 md:h-8 md:px-3';

export function AppLayout() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { user, loading } = useAuth();
  const { tasks, isFromCache, hasPendingWrites } = useTasks();
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const unlocked: Record<string, boolean> = {
    board: useEntitlement('board'),
    goalsView: useEntitlement('goalsView'),
    calendarView: useEntitlement('calendarView'),
  };
  const canFilter = useEntitlement('statusesAndLabels');
  const isNow = Boolean(useMatch('/now'));
  const isMatrix = Boolean(useMatch('/'));
  const isBoard = Boolean(useMatch('/board'));
  const isGoals = Boolean(useMatch('/goals'));
  const isCalendar = Boolean(useMatch('/calendar'));
  const isSettings = Boolean(useMatch('/settings'));
  const signedIn = !loading && Boolean(user);

  useHotkeys('mod+k', () => signedIn && setPaletteOpen((prev) => !prev), { preventDefault: true });
  useHotkeys('shift+slash', () => signedIn && setShortcutsOpen(true), { preventDefault: true });

  // Matrix handles these itself; from the other views they open Matrix first.
  useHotkeys('i, n', (event) => navigate(`/?open=${event.code === 'KeyN' ? 'new' : 'inbox'}`), {
    enabled: signedIn && (isNow || isBoard || isGoals || isCalendar),
    preventDefault: true,
    ignoreEventWhen: isDialogOpen,
  });

  const openFilter = () => {
    navigate(isMatrix ? '/?open=toggle-filter' : '/?open=filter', { replace: isMatrix });
  };

  const renderLinks = (iconOnly: boolean) =>
    VIEW_ITEMS.map((item) => {
      const Icon = item.icon;
      const isAllowed = !('feature' in item) || unlocked[item.feature];
      const base = iconOnly
        ? 'inline-flex size-10 items-center justify-center rounded-full md:size-7'
        : 'inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium whitespace-nowrap';
      if (!isAllowed) {
        return (
          <span
            key={item.key}
            aria-disabled="true"
            aria-label={iconOnly ? t(item.key) : undefined}
            title={iconOnly ? t(item.key) : undefined}
            className={cn(base, 'text-muted-foreground/70 relative cursor-not-allowed')}
          >
            <Icon aria-hidden="true" className="size-3.5" />
            {iconOnly ? null : <span>{t(item.key)}</span>}
            <Lock
              aria-hidden="true"
              className={
                iconOnly
                  ? 'bg-background absolute right-0 bottom-0 size-2 rounded-full'
                  : 'size-2.5 opacity-70'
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
              'focus-visible:ring-ring transition-all outline-none focus-visible:ring-2',
              (item.to === '/' ? isMatrix : isActive)
                ? 'bg-card text-foreground shadow-sm'
                : 'text-muted-foreground hover:text-foreground',
            )
          }
        >
          <Icon aria-hidden="true" className="size-3.5" />
          {iconOnly ? null : <span>{t(item.key)}</span>}
        </NavLink>
      );
    });

  const fullHeightRoute = isMatrix || isBoard || isCalendar || isSettings;

  return (
    <div className="bg-background text-foreground flex min-h-svh flex-col">
      <a
        href="#main-content"
        className="bg-primary text-primary-foreground sr-only rounded-md px-3 py-2 text-sm font-medium focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50"
      >
        {t('app.skipToContent')}
      </a>

      <header className="bg-background/95 sticky top-0 z-40 shrink-0 backdrop-blur-sm">
        <div className="flex h-14 items-center justify-between gap-2 px-3 sm:px-5 lg:grid lg:grid-cols-[1fr_auto_1fr]">
          <Link
            to="/"
            className="focus-visible:ring-ring justify-self-start rounded-sm outline-none focus-visible:ring-2"
          >
            <AppLogo />
          </Link>

          <nav
            aria-label={t('nav.viewsLabel')}
            className="bg-secondary/90 border-border/70 hidden items-center gap-0.5 rounded-full border p-1 lg:flex"
          >
            {signedIn ? renderLinks(false) : null}
          </nav>

          <div className="flex items-center justify-self-end gap-1.5">
            {signedIn && (isFromCache || hasPendingWrites) ? (
              <span
                role="status"
                aria-label={t(isFromCache ? 'matrix.syncOffline' : 'matrix.syncPending')}
                title={t(isFromCache ? 'matrix.syncOffline' : 'matrix.syncPending')}
                className="text-muted-foreground inline-flex size-8 items-center justify-center rounded-full"
              >
                {isFromCache ? (
                  <CloudOff aria-hidden="true" className="size-3.5" />
                ) : (
                  <RefreshCw aria-hidden="true" className="size-3.5 animate-spin" />
                )}
              </span>
            ) : null}
            {signedIn ? (
              <>
                <button
                  type="button"
                  onClick={() => setPaletteOpen(true)}
                  aria-label={t('nav.search')}
                  className={cn(PILL_BTN, 'min-w-10 md:min-w-0')}
                >
                  <Search aria-hidden="true" className="size-4 opacity-80 md:size-3.5" />
                  <span className="hidden md:inline">{t('nav.search')}</span>
                </button>
                <button
                  type="button"
                  onClick={openFilter}
                  aria-label={t('nav.filter')}
                  className={cn(PILL_BTN, 'min-w-10 md:min-w-0')}
                >
                  <ListFilter aria-hidden="true" className="size-4 opacity-80 md:size-3.5" />
                  <span className="hidden xl:inline">{t('nav.filter')}</span>
                  {!canFilter ? (
                    <Lock aria-hidden="true" className="hidden size-2.5 opacity-60 xl:inline" />
                  ) : null}
                </button>
                <CompletedPopover />
                <Link
                  to="/settings"
                  aria-label={t('settings.title')}
                  className={cn(PILL_BTN, 'min-w-10 md:min-w-0')}
                >
                  <Settings aria-hidden="true" className="size-4 opacity-80 md:size-3.5" />
                  <span className="hidden sm:inline">{t('settings.title')}</span>
                </Link>
              </>
            ) : (
              <div className="flex items-center gap-1.5">
                <Button asChild variant="outline" size="sm" className="rounded-full">
                  <Link to="/sign-in">{t('nav.signIn')}</Link>
                </Button>
                <Button asChild size="sm" className="rounded-full">
                  <Link to="/sign-up">{t('nav.signUp')}</Link>
                </Button>
              </div>
            )}
          </div>
        </div>
        <div className="topbar-stripe" aria-hidden="true" />
      </header>

      {signedIn && (fullHeightRoute || isGoals || isNow) ? (
        <nav
          aria-label={t('nav.viewsLabel')}
          className="bg-background flex h-12 shrink-0 items-center justify-center md:h-10 lg:hidden"
        >
          <div className="bg-secondary/90 border-border/70 flex items-center gap-0.5 rounded-full border p-0.5">
            {renderLinks(true)}
          </div>
        </nav>
      ) : null}

      <main
        id="main-content"
        tabIndex={-1}
        className={cn(
          'flex w-full flex-1 flex-col outline-none',
          fullHeightRoute
            ? signedIn
              ? 'h-[calc(100dvh-6.75rem)] flex-none overflow-hidden p-2 md:h-[calc(100dvh-6.25rem)] lg:h-[calc(100dvh-3.75rem)] lg:p-3 lg:pl-10'
              : 'p-2 lg:h-[calc(100dvh-3.75rem)] lg:overflow-hidden lg:p-3'
            : 'mx-auto max-w-6xl px-4 py-8 sm:px-6',
        )}
      >
        <Outlet />
      </main>
      {signedIn ? <QuickCapture isMatrix={isMatrix} /> : null}
      {signedIn ? (
        <>
          <Suspense fallback={null}>
            {paletteOpen ? (
              <CommandPalette
                open={paletteOpen}
                onOpenChange={setPaletteOpen}
                tasks={tasks}
                onOpenShortcuts={() => setShortcutsOpen(true)}
              />
            ) : null}
          </Suspense>
          <ShortcutsDialog open={shortcutsOpen} onOpenChange={setShortcutsOpen} />
        </>
      ) : null}
    </div>
  );
}
