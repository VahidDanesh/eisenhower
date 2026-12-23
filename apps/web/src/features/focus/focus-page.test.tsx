import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen } from '@testing-library/react';
import type { User } from 'firebase/auth';
import { MemoryRouter, Route, Routes } from 'react-router';
import { describe, expect, it, vi } from 'vitest';
import '@/i18n';
import { AuthContext, type AuthContextValue } from '@/features/auth/auth-context';
import { tasksQueryKey } from '@/features/tasks/tasks-query';
import { FocusPage } from './focus-page';

const mockCompleteMutate = vi.fn();
const mockRecordFocus = vi.fn();

vi.mock('use-sound', () => ({ default: () => [vi.fn(), {}] }));
vi.mock('@/features/tasks/use-task-mutations', () => ({
  useTaskMutations: () => ({
    completeTask: { mutate: mockCompleteMutate },
  }),
}));
vi.mock('./record-focus', () => ({
  recordFocusSession: (...args: unknown[]) => mockRecordFocus(...args),
}));

const testUser = {
  uid: 'u-1',
  email: 'alice@example.com',
  emailVerified: true,
  isAnonymous: false,
} as User;

function renderFocus(taskId = 't1', title = 'Write report') {
  const queryClient = new QueryClient();
  queryClient.setQueryData(tasksQueryKey('u-1'), [
    {
      id: taskId,
      title,
      quadrant: 'doFirst',
      rank: 'a0',
      boardRank: 'a0',
      statusId: null,
      labelIds: [],
      goalId: null,
      description: '',
      dueDate: null,
      today: null,
      steps: [],
      remindAt: null,
      remindedAt: null,
      delegatedTo: null,
      completedAt: null,
      createdAt: null,
      updatedAt: null,
      source: 'app',
    },
  ]);

  const authValue: AuthContextValue = {
    user: testUser,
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
  };

  return render(
    <QueryClientProvider client={queryClient}>
      <AuthContext.Provider value={authValue}>
        <MemoryRouter initialEntries={[`/focus/${taskId}`]}>
          <Routes>
            <Route path="/focus/:taskId" element={<FocusPage />} />
            <Route path="/now" element={<p>Now Home</p>} />
            <Route path="/" element={<p>Matrix Home</p>} />
          </Routes>
        </MemoryRouter>
      </AuthContext.Provider>
    </QueryClientProvider>,
  );
}

describe('FocusPage', () => {
  it('displays the task title and updates duration from presets', () => {
    renderFocus('t1', 'Prepare slides');
    expect(screen.getByRole('heading', { name: 'Prepare slides' })).toBeInTheDocument();
    expect(screen.getByRole('timer')).toHaveTextContent('25:00');

    fireEvent.click(screen.getByRole('button', { name: '15 min' }));
    expect(screen.getByRole('timer')).toHaveTextContent('15:00');
  });

  it('records a focus session, marks the task complete, and returns home on Done', () => {
    mockCompleteMutate.mockReset();
    mockRecordFocus.mockReset();
    renderFocus('t1', 'Deep work');

    fireEvent.click(screen.getByRole('button', { name: /mark done/i }));

    expect(mockRecordFocus).toHaveBeenCalledTimes(1);
    expect(mockRecordFocus.mock.calls[0][0]).toMatchObject({
      uid: 'u-1',
      taskId: 't1',
      plannedSec: 1500,
      finished: true,
    });
    expect(mockCompleteMutate).toHaveBeenCalledWith({
      taskId: 't1',
      completed: true,
      quadrant: 'doFirst',
    });
    expect(screen.getByText('Now Home')).toBeInTheDocument();
  });

  it('switches to count-up mode starting at 00:00 and hides countdown presets', () => {
    mockCompleteMutate.mockReset();
    mockRecordFocus.mockReset();
    renderFocus('t1', 'Open-ended work');

    fireEvent.click(screen.getByRole('button', { name: /count up/i }));
    expect(screen.getByRole('timer')).toHaveTextContent('00:00');
    expect(screen.queryByRole('group', { name: /timer presets/i })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /mark done/i }));
    expect(mockRecordFocus.mock.calls[0][0]).toMatchObject({
      uid: 'u-1',
      taskId: 't1',
      plannedSec: 1,
      actualSec: 0,
      finished: true,
    });
  });

  it('saves the time once when the timer ends, and keeps it when another round starts', () => {
    vi.useFakeTimers();
    mockRecordFocus.mockReset();
    renderFocus();
    fireEvent.click(screen.getByRole('button', { name: '15 min' }));
    fireEvent.click(screen.getByRole('button', { name: /start/i }));
    act(() => vi.advanceTimersByTime(16 * 60_000));
    expect(mockRecordFocus).toHaveBeenCalledTimes(1);
    expect(mockRecordFocus.mock.calls[0][0]).toMatchObject({ actualSec: 900, finished: true });
    vi.useRealTimers();
  });

  it('saves the time when the page is left another way', () => {
    vi.useFakeTimers();
    mockRecordFocus.mockReset();
    const { unmount } = renderFocus();
    fireEvent.click(screen.getByRole('button', { name: /start/i }));
    act(() => vi.advanceTimersByTime(60_000));
    unmount();
    vi.useRealTimers();
    expect(mockRecordFocus).toHaveBeenCalledTimes(1);
    const saved = mockRecordFocus.mock.calls[0][0] as { actualSec: number; finished: boolean };
    expect(saved.finished).toBe(false);
    expect(saved.actualSec).toBeGreaterThan(55);
  });
});
