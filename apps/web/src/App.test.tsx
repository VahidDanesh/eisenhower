import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import type { User } from 'firebase/auth';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { describe, expect, it, vi } from 'vitest';
import './i18n';
import { Toaster } from './components/ui/sonner';
import { AuthContext, type AuthContextValue } from './features/auth/auth-context';
import { appRoutes } from './app/router';

vi.mock('./features/tasks/use-tasks', () => ({
  useTasks: () => ({
    tasks: [],
    isLoading: false,
    error: null,
    isFromCache: true,
    hasPendingWrites: false,
  }),
}));

vi.mock('./features/tasks/use-completed-tasks', () => ({
  useCompletedTasks: () => ({
    tasks: [],
    count: 0,
    error: null,
  }),
}));

vi.mock('canvas-confetti', () => ({ default: vi.fn() }));
vi.mock('use-sound', () => ({ default: () => [vi.fn(), {}] }));

vi.mock('./features/billing/use-entitlements', () => ({
  useEntitlements: () => ({ plan: 'free', isLoading: false }),
  useEntitlement: () => false,
}));

vi.mock('./features/tasks/use-taxonomy', () => ({
  useLabels: () => ({ labels: [], addLabel: vi.fn(), updateLabel: vi.fn(), deleteLabel: vi.fn() }),
  useStatuses: () => ({
    statuses: [],
    seedDefaultStatuses: vi.fn(),
    addStatus: vi.fn(),
    updateStatus: vi.fn(),
    moveStatus: vi.fn(),
    deleteStatus: vi.fn(),
  }),
}));

vi.mock('./features/tasks/use-task-mutations', () => ({
  useTaskMutations: () => ({
    createTask: { mutate: vi.fn(), mutateAsync: vi.fn() },
    updateTask: { mutate: vi.fn(), mutateAsync: vi.fn() },
    moveTask: { mutate: vi.fn() },
    completeTask: { mutate: vi.fn() },
    deleteTask: { mutate: vi.fn() },
    restoreDeletedTask: { mutate: vi.fn() },
  }),
}));

function makeAuth(overrides: Partial<AuthContextValue> = {}): AuthContextValue {
  return {
    user: null,
    loading: false,
    signInWithEmail: vi.fn(),
    signUpWithEmail: vi.fn(),
    signInWithGoogle: vi.fn(),
    upgradeGuestWithGoogle: vi.fn(),
    continueAsGuest: vi.fn(),
    sendVerificationEmail: vi.fn(),
    refreshUser: vi.fn(),
    resetPassword: vi.fn(),
    signOut: vi.fn(),
    ...overrides,
  };
}

const verifiedUser = {
  uid: 'u-1',
  email: 'alice@example.com',
  emailVerified: true,
  isAnonymous: false,
} as User;

function renderAt(path: string, authValue: AuthContextValue) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  const router = createMemoryRouter(appRoutes, { initialEntries: [path] });
  return render(
    <QueryClientProvider client={queryClient}>
      <AuthContext.Provider value={authValue}>
        <RouterProvider router={router} />
        <Toaster />
      </AuthContext.Provider>
    </QueryClientProvider>,
  );
}

describe('App routes', () => {
  it('redirects unauthenticated users from / to /sign-in', async () => {
    renderAt('/', makeAuth());
    expect(await screen.findByRole('heading', { name: /sign in/i })).toBeInTheDocument();
  });

  it('redirects unverified email users from / to /verify-email', async () => {
    const unverified = { ...verifiedUser, emailVerified: false } as User;
    renderAt('/', makeAuth({ user: unverified }));
    expect(await screen.findByRole('heading', { name: /verify your email/i })).toBeInTheDocument();
  });

  it('renders the four-quadrant matrix at / for a verified user', async () => {
    renderAt('/', makeAuth({ user: verifiedUser }));
    expect(await screen.findByRole('heading', { name: /do first/i })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /schedule/i })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /delegate/i })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /don't do/i })).toBeInTheDocument();
    expect(screen.getByText('Eisenhower')).toBeInTheDocument();
    expect(screen.getByLabelText(/offline/i)).toBeInTheDocument();
  });

  it('renders the focus timer page for a guest user', async () => {
    const guest = { uid: 'g-1', email: null, emailVerified: false, isAnonymous: true } as User;
    renderAt('/focus/abc-123', makeAuth({ user: guest }));
    expect(await screen.findByText(/focus session/i)).toBeInTheDocument();
    expect(screen.getByRole('timer')).toHaveTextContent('25:00');
  });

  it('renders sign-up and reset-password pages', async () => {
    renderAt('/sign-up', makeAuth());
    expect(await screen.findByRole('heading', { name: /create an account/i })).toBeInTheDocument();

    renderAt('/reset-password', makeAuth());
    expect(await screen.findByRole('heading', { name: /reset password/i })).toBeInTheDocument();
  });

  it('renders the not-found page for unknown routes', async () => {
    renderAt('/does-not-exist', makeAuth());
    expect(await screen.findByRole('heading', { name: /page not found/i })).toBeInTheDocument();
  });
});
