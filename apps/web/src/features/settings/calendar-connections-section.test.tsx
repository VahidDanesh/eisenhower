import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import '@/i18n';
import { CalendarConnectionsSection } from './calendar-connections-section';

vi.mock('@/features/auth/auth-context', () => ({
  useAuth: () => ({ user: { uid: 'u1', getIdToken: vi.fn().mockResolvedValue('tok') } }),
}));
vi.mock('@/features/billing/gate', () => ({
  Gate: ({ children }: { children: ReactNode }) => <>{children}</>,
}));
vi.mock('@/lib/firebase', () => ({
  readFirebaseConfig: () => ({ apiKey: '' }),
  getFirebaseServices: () => ({}),
}));

describe('CalendarConnectionsSection', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it('builds exact Google, Outlook, Outlook work/school, and Apple links and hides raw URL by default', async () => {
    const sample = 'https://eisenhower-api.vercel.app/v1/calendar/feed/eh_abc123.ics';
    const webcal = 'webcal://eisenhower-api.vercel.app/v1/calendar/feed/eh_abc123.ics';
    vi.stubEnv('VITE_API_URL', 'https://eisenhower-api.vercel.app');
    vi.stubGlobal(
      'fetch',
      vi.fn(async (_url: string, init?: RequestInit) => ({
        ok: true,
        json: async () => (init?.method === 'POST' ? { url: sample } : { exists: true }),
      })),
    );

    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={qc}>
        <CalendarConnectionsSection />
      </QueryClientProvider>,
    );

    // A link is already in use, so replacing it needs a yes.
    fireEvent.click(await screen.findByRole('button', { name: 'Reset link' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Keep the old one' }));
    expect(fetch).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole('button', { name: 'Reset link' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Create new link' }));

    const google = await screen.findByRole('link', { name: 'Add to Google Calendar' });
    const outlook = screen.getByRole('link', { name: 'Add to Outlook' });
    const outlookWork = screen.getByRole('link', { name: 'Outlook (work or school)' });
    const apple = screen.getByRole('link', { name: 'Add to Apple Calendar' });

    expect(google).toHaveAttribute(
      'href',
      `https://calendar.google.com/calendar/r?cid=${encodeURIComponent(webcal)}`,
    );
    expect(google).toHaveAttribute('target', '_blank');
    expect(google).toHaveAttribute('rel', 'noopener noreferrer');

    expect(outlook).toHaveAttribute(
      'href',
      `https://outlook.live.com/calendar/0/addfromweb?url=${encodeURIComponent(sample)}&name=${encodeURIComponent('Eisenhower Tasks')}`,
    );
    expect(outlook).toHaveAttribute('target', '_blank');
    expect(outlook).toHaveAttribute('rel', 'noopener noreferrer');

    expect(outlookWork).toHaveAttribute(
      'href',
      `https://outlook.office.com/calendar/0/addfromweb?url=${encodeURIComponent(sample)}&name=${encodeURIComponent('Eisenhower Tasks')}`,
    );
    expect(outlookWork).toHaveAttribute('target', '_blank');
    expect(outlookWork).toHaveAttribute('rel', 'noopener noreferrer');

    expect(apple).toHaveAttribute('href', webcal);
    expect(apple).not.toHaveAttribute('target');

    expect(screen.queryByText(sample)).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Show link' }));
    expect(screen.getByText(sample)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Hide link' }));
    expect(screen.queryByText(sample)).not.toBeInTheDocument();
  });
});
