import { lazy, Suspense, type ComponentType, type LazyExoticComponent } from 'react';
import { createBrowserRouter, type RouteObject } from 'react-router';
import { AppLayout } from './layout';
import { RouteFallback } from './route-fallback';

function lazyElement(loader: () => Promise<{ default: ComponentType }>) {
  const Page: LazyExoticComponent<ComponentType> = lazy(loader);
  return (
    <Suspense fallback={<RouteFallback />}>
      <Page />
    </Suspense>
  );
}

export const appRoutes: RouteObject[] = [
  {
    path: '/',
    element: <AppLayout />,
    children: [
      { index: true, element: lazyElement(() => import('@/features/matrix/matrix-page')) },
      { path: 'focus/:taskId', element: lazyElement(() => import('@/features/focus/focus-page')) },
      { path: 'sign-in', element: lazyElement(() => import('@/features/auth/sign-in-page')) },
      { path: 'sign-up', element: lazyElement(() => import('@/features/auth/sign-up-page')) },
      { path: '*', element: lazyElement(() => import('./not-found-page')) },
    ],
  },
];

export function createAppRouter() {
  return createBrowserRouter(appRoutes);
}
