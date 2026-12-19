import { lazy, Suspense, type ComponentType, type LazyExoticComponent } from 'react';
import { createBrowserRouter, type RouteObject } from 'react-router';
import { RequireAuth } from '@/features/auth/require-auth';
import { AppLayout } from './layout';
import { RouteFallback } from './route-fallback';

function lazyElement(loader: () => Promise<{ default: ComponentType }>, protectedRoute = false) {
  const Page: LazyExoticComponent<ComponentType> = lazy(loader);
  const content = (
    <Suspense fallback={<RouteFallback />}>
      <Page />
    </Suspense>
  );
  return protectedRoute ? <RequireAuth>{content}</RequireAuth> : content;
}

export const appRoutes: RouteObject[] = [
  {
    path: '/',
    element: <AppLayout />,
    children: [
      { index: true, element: lazyElement(() => import('@/features/matrix/matrix-page'), true) },
      {
        path: 'now',
        element: lazyElement(() => import('@/features/now/now-page'), true),
      },
      {
        path: 'inbox',
        element: lazyElement(() => import('@/features/inbox/inbox-page'), true),
      },
      {
        path: 'history',
        element: lazyElement(() => import('@/features/history/history-page'), true),
      },
      {
        path: 'insights',
        element: lazyElement(() => import('@/features/insights/insights-page'), true),
      },
      {
        path: 'board',
        element: lazyElement(() => import('@/features/board/board-page'), true),
      },
      {
        path: 'goals',
        element: lazyElement(() => import('@/features/goals/goals-page'), true),
      },
      {
        path: 'calendar',
        element: lazyElement(() => import('@/features/calendar/calendar-page'), true),
      },
      {
        path: 'focus/:taskId',
        element: lazyElement(() => import('@/features/focus/focus-page'), true),
      },
      {
        path: 'settings',
        element: lazyElement(() => import('@/features/settings/settings-page'), true),
      },
      {
        path: 'account/delete',
        element: lazyElement(() => import('@/features/settings/delete-account-page'), true),
      },
      { path: 'sign-in', element: lazyElement(() => import('@/features/auth/sign-in-page')) },
      { path: 'sign-up', element: lazyElement(() => import('@/features/auth/sign-up-page')) },
      {
        path: 'reset-password',
        element: lazyElement(() => import('@/features/auth/reset-password-page')),
      },
      {
        path: 'verify-email',
        element: lazyElement(() => import('@/features/auth/verify-email-page')),
      },
      { path: '*', element: lazyElement(() => import('./not-found-page')) },
    ],
  },
];

export function createAppRouter() {
  return createBrowserRouter(appRoutes);
}
