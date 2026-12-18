import { render, screen } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { describe, expect, it } from 'vitest';
import './i18n';
import { Providers } from './app/providers';
import { appRoutes } from './app/router';

function renderAt(path: string) {
  const router = createMemoryRouter(appRoutes, { initialEntries: [path] });
  return render(
    <Providers>
      <RouterProvider router={router} />
    </Providers>,
  );
}

describe('App routes', () => {
  it('renders the matrix placeholder at /', async () => {
    renderAt('/');
    expect(await screen.findByRole('heading', { name: /priority matrix/i })).toBeInTheDocument();
    expect(screen.getByText('Waymark')).toBeInTheDocument();
  });

  it('renders the focus placeholder with the task id param', async () => {
    renderAt('/focus/abc-123');
    expect(await screen.findByRole('heading', { name: /focus session/i })).toBeInTheDocument();
    expect(screen.getByText(/abc-123/)).toBeInTheDocument();
  });

  it('renders sign-in and sign-up placeholders', async () => {
    renderAt('/sign-in');
    expect(await screen.findByRole('heading', { name: /sign in/i })).toBeInTheDocument();

    renderAt('/sign-up');
    expect(await screen.findByRole('heading', { name: /create an account/i })).toBeInTheDocument();
  });

  it('renders the not-found page for unknown routes', async () => {
    renderAt('/does-not-exist');
    expect(await screen.findByRole('heading', { name: /page not found/i })).toBeInTheDocument();
  });
});
