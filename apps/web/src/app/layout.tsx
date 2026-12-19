import { Menu } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, NavLink, Outlet } from 'react-router';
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
import { cn } from '@/lib/utils';

const APP_NAV_ITEMS = [
  { to: '/', labelKey: 'nav.matrix', end: true },
  { to: '/focus/sample-task', labelKey: 'nav.focusDemo', end: false },
] as const;

const GUEST_NAV_ITEMS = [
  { to: '/sign-in', labelKey: 'nav.signIn', end: true },
  { to: '/sign-up', labelKey: 'nav.signUp', end: true },
] as const;

export function AppLayout() {
  const { t } = useTranslation();
  const { user, loading } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);

  const navItems = !loading && user ? APP_NAV_ITEMS : GUEST_NAV_ITEMS;

  return (
    <div className="bg-background text-foreground flex min-h-svh flex-col">
      <a
        href="#main-content"
        className="bg-primary text-primary-foreground sr-only rounded-md px-3 py-2 text-sm font-medium focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50"
      >
        {t('app.skipToContent')}
      </a>

      <header className="border-border bg-card/90 supports-[backdrop-filter]:bg-card/75 sticky top-0 z-40 border-b backdrop-blur">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
          <Link
            to="/"
            className="focus-visible:ring-ring rounded-sm outline-none focus-visible:ring-2"
          >
            <WaymarkLogo />
          </Link>

          <nav aria-label={t('nav.primaryLabel')} className="hidden items-center gap-2 md:flex">
            {navItems.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  cn(
                    'focus-visible:ring-ring rounded-md px-3 py-1.5 text-sm font-medium transition-colors outline-none focus-visible:ring-2',
                    isActive
                      ? 'bg-accent text-accent-foreground'
                      : 'text-muted-foreground hover:bg-muted hover:text-foreground',
                  )
                }
              >
                {t(item.labelKey)}
              </NavLink>
            ))}
            <AccountMenu />
          </nav>

          <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
            <SheetTrigger asChild>
              <Button
                type="button"
                variant="outline"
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
                {navItems.map((item) => (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.end}
                    onClick={() => setMenuOpen(false)}
                    className={({ isActive }) =>
                      cn(
                        'focus-visible:ring-ring rounded-md px-3 py-2 text-sm font-medium transition-colors outline-none focus-visible:ring-2',
                        isActive
                          ? 'bg-accent text-accent-foreground'
                          : 'text-muted-foreground hover:bg-muted hover:text-foreground',
                      )
                    }
                  >
                    {t(item.labelKey)}
                  </NavLink>
                ))}
                <div className="pt-2">
                  <AccountMenu onNavigate={() => setMenuOpen(false)} />
                </div>
              </nav>
            </SheetContent>
          </Sheet>
        </div>
      </header>

      <main
        id="main-content"
        tabIndex={-1}
        className="mx-auto flex w-full max-w-6xl flex-1 flex-col px-4 py-8 outline-none sm:px-6"
      >
        <Outlet />
      </main>
    </div>
  );
}
