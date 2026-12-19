import { todayDateKey, type Task } from '@app/shared';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { describe, expect, it, vi } from 'vitest';
import '@/i18n';
import { NowPage } from './now-page';

const mockComplete = vi.fn();
const mockUpdate = vi.fn();
let mockTasks: Task[] = [];

vi.mock('use-sound', () => ({ default: () => [vi.fn(), {}] }));
vi.mock('@/features/tasks/use-tasks', () => ({ useTasks: () => ({ tasks: mockTasks }) }));
vi.mock('@/features/tasks/use-task-mutations', () => ({
  useTaskMutations: () => ({
    completeTask: { mutate: mockComplete },
    updateTask: { mutate: mockUpdate },
  }),
}));

function makeTask(id: string, title: string, overrides: Partial<Task> = {}): Task {
  return {
    id,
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
    ...overrides,
  };
}

function renderNow() {
  return render(
    <MemoryRouter initialEntries={['/now']}>
      <Routes>
        <Route path="/now" element={<NowPage />} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('NowPage', () => {
  it('shows today pick first, skips on Not now, and shows empty state when none left', () => {
    mockComplete.mockReset();
    mockUpdate.mockReset();
    mockTasks = [
      makeTask('d1', 'Do first item', { rank: 'a0' }),
      makeTask('t1', 'Today pick', {
        quadrant: 'schedule',
        rank: 'b0',
        today: todayDateKey(),
        steps: [{ id: 's1', text: 'First tiny step', done: false }],
      }),
    ];
    renderNow();
    expect(screen.getByRole('heading', { name: 'Today pick' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('checkbox', { name: 'First tiny step' }));
    expect(mockUpdate).toHaveBeenCalledWith({
      taskId: 't1',
      patch: { steps: [{ id: 's1', text: 'First tiny step', done: true }] },
    });
    expect(mockComplete).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: 'Not now' }));
    expect(screen.getByRole('heading', { name: 'Do first item' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Not now' }));
    expect(screen.getByText(/Nothing urgent right now/i)).toBeInTheDocument();
  });
});
