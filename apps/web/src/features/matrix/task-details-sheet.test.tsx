import type { Task } from '@app/shared';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import '@/i18n';
import { TaskDetailsSheet } from './task-details-sheet';

vi.mock('@/features/billing/gate', () => ({
  Gate: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));
vi.mock('@/features/goals/use-goals', () => ({ useGoals: () => ({ goals: [] }) }));
vi.mock('@/features/tasks/use-taxonomy', () => ({
  useLabels: () => ({ labels: [] }),
  useStatuses: () => ({ statuses: [] }),
}));
vi.mock('@/features/tasks/use-task-notes', () => ({
  useTaskNotes: () => ({ notes: [], addNote: vi.fn(), deleteNote: vi.fn() }),
}));

const sampleTask: Task = {
  id: 't1',
  title: 'Plan trip',
  quadrant: 'doFirst',
  rank: 'a0',
  boardRank: 'a0',
  statusId: null,
  labelIds: [],
  goalId: null,
  description: '',
  dueDate: null,
  today: null,
  steps: [{ id: 's1', text: 'Book flight', done: false }],
  remindAt: null,
  remindedAt: null,
  delegatedTo: null,
  completedAt: null,
  createdAt: null,
  updatedAt: null,
  source: 'app',
};

describe('TaskDetailsSheet autosave', () => {
  it('saves step add and toggle immediately without a Save button', () => {
    const onSave = vi.fn();
    render(<TaskDetailsSheet task={sampleTask} onOpenChange={vi.fn()} onSave={onSave} />);
    expect(screen.queryByRole('button', { name: /save details/i })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('checkbox', { name: 'Book flight' }));
    expect(onSave).toHaveBeenCalledWith('t1', {
      steps: [{ id: 's1', text: 'Book flight', done: true }],
    });

    const input = screen.getByPlaceholderText(/add a small step/i);
    fireEvent.change(input, { target: { value: 'Pack bag' } });
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(onSave).toHaveBeenLastCalledWith('t1', {
      steps: [
        { id: 's1', text: 'Book flight', done: true },
        expect.objectContaining({ text: 'Pack bag', done: false }),
      ],
    });
  });

  it('opens the due-date calendar on the task due month', () => {
    render(
      <TaskDetailsSheet
        task={{ ...sampleTask, dueDate: '2027-01-15' }}
        onOpenChange={vi.fn()}
        onSave={vi.fn()}
      />,
    );
    expect(screen.getByText(/January 2027/i)).toBeInTheDocument();
  });

  it('saves the last words typed when the panel closes at once', () => {
    const onSave = vi.fn();
    const { unmount } = render(
      <TaskDetailsSheet task={sampleTask} onOpenChange={vi.fn()} onSave={onSave} />,
    );
    fireEvent.change(screen.getByDisplayValue('Plan trip'), {
      target: { value: 'Plan trip home' },
    });
    expect(onSave).not.toHaveBeenCalled();
    unmount();
    expect(onSave).toHaveBeenCalledExactlyOnceWith('t1', { title: 'Plan trip home' });
  });

  it('saves a title that is typed back to what it was', () => {
    vi.useFakeTimers();
    const onSave = vi.fn();
    render(<TaskDetailsSheet task={sampleTask} onOpenChange={vi.fn()} onSave={onSave} />);
    const title = screen.getByDisplayValue('Plan trip');
    fireEvent.change(title, { target: { value: 'Other' } });
    vi.advanceTimersByTime(500);
    fireEvent.change(title, { target: { value: 'Plan trip' } });
    fireEvent.blur(title);
    vi.useRealTimers();
    expect(onSave).toHaveBeenLastCalledWith('t1', { title: 'Plan trip' });
  });
});
