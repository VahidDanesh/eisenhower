import { todayDateKey, type Task } from '@app/shared';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router';
import { toast, Toaster } from 'sonner';
import { describe, expect, it, vi } from 'vitest';
import '@/i18n';
import { MatrixPage } from './matrix-page';
import { groupTasksByQuadrant, nextRankForQuadrant } from './quadrants';

const mockCreateMutate = vi.fn();
const mockUpdateMutate = vi.fn();
const mockMoveMutate = vi.fn();
const mockCompleteMutate = vi.fn();
const mockDeleteMutate = vi.fn();
const mockRestoreDeletedMutate = vi.fn();
const mockConfetti = vi.fn();
const mockPlayClear = vi.fn();
let mockCapturedOnDragEnd:
  ((event: { active: { id: string }; over: { id: string } | null }) => void) | null = null;
let mockTasks: Task[] = [];
let mockCompletedTasks: Task[] = [];
let mockLabels: Array<{ id: string; name: string; color: string; createdAt: Date | null }> = [];

vi.mock('canvas-confetti', () => ({ default: (...args: unknown[]) => mockConfetti(...args) }));
vi.mock('use-sound', () => ({ default: () => [mockPlayClear, {}] }));
vi.mock('@/components/kibo-ui/kanban', async () => {
  const actual = await vi.importActual<typeof import('@/components/kibo-ui/kanban')>(
    '@/components/kibo-ui/kanban',
  );
  return {
    ...actual,
    KanbanProvider: (props: Parameters<typeof actual.KanbanProvider>[0]) => {
      mockCapturedOnDragEnd = props.onDragEnd as typeof mockCapturedOnDragEnd;
      return <actual.KanbanProvider {...props} />;
    },
  };
});

let mockIsPresident = true;
vi.mock('@/features/billing/use-entitlements', () => ({ useEntitlement: () => mockIsPresident }));
vi.mock('@/features/tasks/use-tasks', () => ({
  useTasks: () => ({
    tasks: mockTasks,
    isLoading: false,
    error: null,
    isFromCache: false,
    hasPendingWrites: false,
  }),
}));

vi.mock('@/features/tasks/use-completed-tasks', () => ({
  useCompletedTasks: () => ({
    tasks: mockCompletedTasks,
    count: mockCompletedTasks.length,
    error: null,
  }),
}));

vi.mock('@/features/tasks/use-taxonomy', () => ({
  useLabels: () => ({
    labels: mockLabels,
    addLabel: vi.fn(),
    updateLabel: vi.fn(),
    deleteLabel: vi.fn(),
  }),
  useStatuses: () => ({
    statuses: [],
    seedDefaultStatuses: vi.fn(),
    addStatus: vi.fn(),
    updateStatus: vi.fn(),
    moveStatus: vi.fn(),
    deleteStatus: vi.fn(),
  }),
}));

vi.mock('@/features/tasks/use-task-mutations', () => ({
  useTaskMutations: () => ({
    createTask: { mutate: mockCreateMutate, mutateAsync: mockCreateMutate },
    updateTask: { mutate: mockUpdateMutate, mutateAsync: mockUpdateMutate },
    moveTask: { mutate: mockMoveMutate },
    completeTask: { mutate: mockCompleteMutate },
    deleteTask: { mutate: mockDeleteMutate },
    restoreDeletedTask: { mutate: mockRestoreDeletedMutate },
  }),
}));

function makeTask(overrides: Partial<Task> & Pick<Task, 'id' | 'title' | 'rank'>): Task {
  return {
    quadrant: 'doFirst',
    boardRank: overrides.rank,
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

describe('quadrant helpers', () => {
  it('groups tasks by quadrant sorted by rank and omits inbox tasks', () => {
    const grouped = groupTasksByQuadrant([
      makeTask({ id: '2', title: 'Second', rank: 'a1', quadrant: 'doFirst' }),
      makeTask({ id: '1', title: 'First', rank: 'a0', quadrant: 'doFirst' }),
      makeTask({ id: '3', title: 'Inbox', rank: 'a0', quadrant: null }),
      makeTask({ id: '4', title: 'Plan', rank: 'a0', quadrant: 'schedule' }),
    ]);

    expect(grouped.doFirst.map((t) => t.id)).toEqual(['1', '2']);
    expect(grouped.schedule.map((t) => t.id)).toEqual(['4']);
    expect(grouped.delegate).toEqual([]);
    expect(grouped.dontDo).toEqual([]);
  });

  it('generates a strictly smaller fractional rank before existing tasks', () => {
    const first = nextRankForQuadrant([]);
    const second = nextRankForQuadrant([makeTask({ id: '1', title: 'One', rank: first })]);
    expect(second < first).toBe(true);
  });
});

function renderMatrix() {
  return render(
    <MemoryRouter>
      <MatrixPage />
    </MemoryRouter>,
  );
}

describe('MatrixPage', () => {
  it('renders empty states for all four quadrants', () => {
    mockTasks = [];
    renderMatrix();

    expect(screen.getAllByText(/^empty$/i)).toHaveLength(4);
    expect(screen.getByRole('heading', { name: /do first/i })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /schedule/i })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /delegate/i })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /don't do/i })).toBeInTheDocument();
  });

  it('adds a task inline with a rank before the first task in that quadrant', async () => {
    mockCreateMutate.mockReset().mockResolvedValue('new-id');
    mockTasks = [makeTask({ id: 't1', title: 'Existing task', rank: 'a0', quadrant: 'schedule' })];
    renderMatrix();

    const input = screen.getByLabelText(/add a task to schedule/i);
    fireEvent.change(input, { target: { value: '  Plan sprint  ' } });
    fireEvent.submit(input.closest('form')!);

    await waitFor(() => {
      expect(mockCreateMutate).toHaveBeenCalledTimes(1);
    });
    const call = mockCreateMutate.mock.calls[0][0] as {
      title: string;
      quadrant: string;
      rank: string;
    };
    expect(call.title).toBe('Plan sprint');
    expect(call.quadrant).toBe('schedule');
    expect(call.rank < 'a0').toBe(true);
  });

  it('renames a task inline on Enter and cancels on Escape', async () => {
    mockUpdateMutate.mockReset().mockResolvedValue(undefined);
    mockTasks = [makeTask({ id: 't1', title: 'Draft spec', rank: 'a0', quadrant: 'doFirst' })];
    renderMatrix();

    fireEvent.click(screen.getByRole('button', { name: /edit task: draft spec/i }));
    const escapeInput = screen.getByLabelText(/task title/i);
    fireEvent.change(escapeInput, { target: { value: 'Should not save' } });
    fireEvent.keyDown(escapeInput, { key: 'Escape' });
    expect(mockUpdateMutate).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: /edit task: draft spec/i }));
    const editInput = screen.getByLabelText(/task title/i);
    fireEvent.change(editInput, { target: { value: 'Finalize spec' } });
    fireEvent.submit(editInput.closest('form')!);

    await waitFor(() => {
      expect(mockUpdateMutate).toHaveBeenCalledWith({
        taskId: 't1',
        patch: { title: 'Finalize spec' },
      });
    });
  });

  it('ignores whitespace-only add submits', () => {
    mockCreateMutate.mockReset();
    mockTasks = [];
    renderMatrix();

    const input = screen.getByLabelText(/add a task to delegate/i);
    fireEvent.change(input, { target: { value: '   ' } });
    fireEvent.submit(input.closest('form')!);

    expect(mockCreateMutate).not.toHaveBeenCalled();
  });

  it('finishes add and inline rename even when write promises never resolve', () => {
    mockCreateMutate.mockReset().mockReturnValue(new Promise(() => {}));
    mockUpdateMutate.mockReset().mockReturnValue(new Promise(() => {}));
    mockTasks = [makeTask({ id: 't1', title: 'Offline task', rank: 'a0', quadrant: 'doFirst' })];
    renderMatrix();

    const addInput = screen.getByLabelText(/add a task to do first/i) as HTMLInputElement;
    fireEvent.change(addInput, { target: { value: 'Queued offline' } });
    fireEvent.submit(addInput.closest('form')!);
    expect(addInput.value).toBe('');
    expect(addInput).not.toBeDisabled();

    fireEvent.click(screen.getByRole('button', { name: /edit task: offline task/i }));
    const editInput = screen.getByLabelText(/task title/i);
    fireEvent.change(editInput, { target: { value: 'Renamed offline' } });
    fireEvent.submit(editInput.closest('form')!);
    expect(screen.queryByLabelText(/task title/i)).not.toBeInTheDocument();
  });

  it('completes a task when its checkbox is clicked and deletes from actions menu', async () => {
    mockCompleteMutate.mockReset();
    mockDeleteMutate.mockReset();
    mockConfetti.mockReset();
    mockPlayClear.mockReset();
    mockTasks = [makeTask({ id: 't1', title: 'Clear desk', rank: 'a0', quadrant: 'doFirst' })];
    const { rerender } = render(
      <MemoryRouter>
        <MatrixPage />
      </MemoryRouter>,
    );

    // Completing the last task celebrates.
    fireEvent.click(screen.getByRole('checkbox', { name: /mark complete: clear desk/i }));
    expect(mockCompleteMutate).toHaveBeenCalledWith({
      taskId: 't1',
      completed: true,
      quadrant: 'doFirst',
    });
    expect(mockConfetti).toHaveBeenCalledTimes(1);
    expect(mockPlayClear).toHaveBeenCalledTimes(1);

    // Deleting the last task does NOT celebrate.
    mockConfetti.mockReset();
    mockPlayClear.mockReset();
    const menuTrigger = screen.getByRole('button', { name: /task actions: clear desk/i });
    fireEvent.pointerDown(menuTrigger, { button: 0, ctrlKey: false });
    expect(await screen.findByRole('menuitem', { name: /focus/i })).toHaveAttribute(
      'href',
      '/focus/t1',
    );
    fireEvent.click(await screen.findByRole('menuitem', { name: /delete/i }));
    expect(mockDeleteMutate).toHaveBeenCalledWith({ taskId: 't1', goalId: null });
    mockTasks = [];
    rerender(
      <MemoryRouter>
        <MatrixPage />
      </MemoryRouter>,
    );
    expect(mockConfetti).not.toHaveBeenCalled();
    expect(mockPlayClear).not.toHaveBeenCalled();
  });

  it('does not celebrate when moving the last task to another quadrant', () => {
    mockMoveMutate.mockReset();
    mockConfetti.mockReset();
    mockPlayClear.mockReset();
    mockTasks = [makeTask({ id: 't1', title: 'Move me', rank: 'a0', quadrant: 'doFirst' })];
    const { rerender } = render(
      <MemoryRouter>
        <MatrixPage />
      </MemoryRouter>,
    );

    mockCapturedOnDragEnd?.({ active: { id: 't1' }, over: { id: 'schedule' } });
    expect(mockMoveMutate).toHaveBeenCalledTimes(1);
    mockTasks = [makeTask({ id: 't1', title: 'Move me', rank: 'a0', quadrant: 'schedule' })];
    rerender(
      <MemoryRouter>
        <MatrixPage />
      </MemoryRouter>,
    );
    expect(mockConfetti).not.toHaveBeenCalled();
    expect(mockPlayClear).not.toHaveBeenCalled();
  });

  it('expands completed history and restores a completed task', () => {
    mockCompleteMutate.mockReset();
    mockTasks = [];
    mockCompletedTasks = [
      makeTask({
        id: 'c1',
        title: 'Finished item',
        rank: 'a0',
        quadrant: 'doFirst',
        completedAt: new Date('2026-12-18T12:00:00Z'),
      }),
    ];
    renderMatrix();

    const toggles = screen.getAllByRole('button', { name: /show 1 completed/i });
    fireEvent.click(toggles[0]);
    expect(screen.getByText('Finished item')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /restore task: finished item/i }));
    expect(mockCompleteMutate).toHaveBeenCalledWith({
      taskId: 'c1',
      completed: false,
      quadrant: 'doFirst',
      completedAt: expect.any(Date),
    });
    mockCompletedTasks = [];
  });

  it('hides completed toggle when count is zero', () => {
    mockTasks = [];
    mockCompletedTasks = [];
    renderMatrix();
    expect(screen.queryByRole('button', { name: /show 0 completed/i })).not.toBeInTheDocument();
  });

  it('switches the active mobile quadrant when tapping a switcher tile', () => {
    window.localStorage.clear();
    mockTasks = [];
    renderMatrix();

    const switcher = screen.getByRole('group', { name: /switch quadrant/i });
    const doFirstBtn = switcher.querySelector('[data-quadrant="doFirst"]')!;
    const scheduleBtn = switcher.querySelector('[data-quadrant="schedule"]')!;

    expect(doFirstBtn).toHaveAttribute('aria-pressed', 'true');
    expect(scheduleBtn).toHaveAttribute('aria-pressed', 'false');

    fireEvent.click(scheduleBtn);
    expect(doFirstBtn).toHaveAttribute('aria-pressed', 'false');
    expect(scheduleBtn).toHaveAttribute('aria-pressed', 'true');
    expect(window.localStorage.getItem('eisenhower.activeQuadrant')).toBe('schedule');

    const scheduleHeading = screen.getByRole('heading', { name: /schedule/i });
    const doFirstHeading = screen.getByRole('heading', { name: /do first/i });
    expect(scheduleHeading.closest('.rounded-lg')?.className).not.toMatch(/(?:^|\s)hidden(?:\s|$)/);
    expect(doFirstHeading.closest('.rounded-lg')?.className).toMatch(/(?:^|\s)hidden(?:\s|$)/);
  });

  it('shows a delegated badge when a task has delegatedTo set', () => {
    mockTasks = [
      makeTask({
        id: 'd1',
        title: 'Send invoice',
        rank: 'a0',
        quadrant: 'delegate',
        delegatedTo: { email: 'alex@example.com', at: new Date('2026-12-18T12:00:00Z') },
      }),
    ];
    render(
      <MemoryRouter>
        <MatrixPage />
      </MemoryRouter>,
    );
    expect(screen.getByText(/to alex@example.com/i)).toBeInTheDocument();
  });

  it('highlights overdue due dates on task rows', () => {
    mockTasks = [
      makeTask({
        id: 'o1',
        title: 'Past due item',
        rank: 'a0',
        quadrant: 'doFirst',
        dueDate: '2020-01-05',
      }),
    ];
    renderMatrix();
    const badge = screen.getByText(/jan 5/i);
    expect(badge).toHaveAttribute('data-variant', 'destructive');
  });

  it('tags a task due today without picking it, and keeps it when t is pressed', () => {
    mockTasks = [
      makeTask({ id: 't1', title: 'Due now', rank: 'a0', dueDate: todayDateKey() }),
      makeTask({ id: 't2', title: 'Due later', rank: 'a1', dueDate: '2099-01-01' }),
    ];
    renderMatrix();
    const strip = screen.getByLabelText("Today's tasks");
    expect(strip).toHaveTextContent('Due now');
    expect(strip).not.toHaveTextContent('Due later');
    const row = document.querySelector<HTMLElement>('[data-task-id="t1"]')!;
    expect(row).toHaveTextContent('Today');
    fireEvent.focus(row);
    fireEvent.keyDown(document.body, { key: 't', code: 'KeyT' });
    expect(mockUpdateMutate).not.toHaveBeenCalled();
  });

  it('acts on the task under the mouse, but not behind an open dialog', () => {
    mockUpdateMutate.mockReset();
    mockTasks = [
      makeTask({ id: 't1', title: 'First', rank: 'a0' }),
      makeTask({ id: 't2', title: 'Second', rank: 'a1' }),
    ];
    renderMatrix();
    const pressT = () => {
      fireEvent.keyDown(document.body, { key: 't', code: 'KeyT' });
      fireEvent.keyUp(document.body, { key: 't', code: 'KeyT' });
    };
    const row = (title: string) => screen.getByText(title).closest('[data-task-id]')!;
    fireEvent.mouseMove(row('Second'), { movementX: 4 });
    // The list shifted under a still mouse: the selection must stay.
    fireEvent.mouseMove(row('First'), { movementX: 0 });
    pressT();
    expect(mockUpdateMutate).toHaveBeenCalledExactlyOnceWith({
      taskId: 't2',
      patch: { today: todayDateKey() },
    });

    const dialog = document.createElement('div');
    dialog.setAttribute('role', 'dialog');
    document.body.append(dialog);
    pressT();
    dialog.remove();
    expect(mockUpdateMutate).toHaveBeenCalledTimes(1);
  });

  it('shows today strip and blocks picking a 4th task for today with t key', () => {
    mockUpdateMutate.mockReset();
    const today = todayDateKey();
    mockTasks = [
      makeTask({ id: 't1', title: 'Pick 1', rank: 'a0', today }),
      makeTask({ id: 't2', title: 'Pick 2', rank: 'a1', today }),
      makeTask({ id: 't3', title: 'Pick 3', rank: 'a2', today }),
      makeTask({ id: 't4', title: 'Fourth task', rank: 'a3' }),
    ];
    renderMatrix();
    expect(screen.getByLabelText("Today's tasks")).toBeInTheDocument();
    fireEvent.focus(screen.getByText('Fourth task').closest('[data-task-id]')!);
    fireEvent.keyDown(document.body, { key: 't', code: 'KeyT' });
    expect(mockUpdateMutate).not.toHaveBeenCalled();
  });

  it('explains an empty filter only after Filter is clicked', async () => {
    mockLabels = [];
    const { unmount } = render(
      <MemoryRouter initialEntries={['/']}>
        <MatrixPage />
      </MemoryRouter>,
    );
    expect(screen.queryByText(/no labels to filter by/i)).not.toBeInTheDocument();
    unmount();
    render(
      <MemoryRouter initialEntries={['/?open=filter']}>
        <MatrixPage />
      </MemoryRouter>,
    );
    expect(await screen.findByText(/no labels to filter by/i)).toBeInTheDocument();
  });

  it('consumes ?open=filter and ?open=toggle-filter params and clears them', async () => {
    mockLabels = [{ id: 'l1', name: 'Work', color: '#3b87d6', createdAt: null }];
    function LocationProbe() {
      const loc = useLocation();
      return <div data-testid="loc">{loc.search}</div>;
    }
    const { unmount } = render(
      <MemoryRouter initialEntries={['/?open=filter']}>
        <LocationProbe />
        <MatrixPage />
      </MemoryRouter>,
    );
    await waitFor(() => {
      expect(screen.getByTestId('loc')).toHaveTextContent('');
    });
    expect(screen.getByRole('group', { name: /filter by label/i })).toBeInTheDocument();
    unmount();

    render(
      <MemoryRouter initialEntries={['/?open=toggle-filter']}>
        <LocationProbe />
        <MatrixPage />
      </MemoryRouter>,
    );
    await waitFor(() => {
      expect(screen.queryByRole('group', { name: /filter by label/i })).not.toBeInTheDocument();
    });
    expect(screen.getByTestId('loc')).toHaveTextContent('');
    mockLabels = [];
  });

  it('below President, deletes only after Undo is gone', async () => {
    mockIsPresident = false;
    toast.dismiss(); // left over from earlier tests
    mockDeleteMutate.mockReset();
    mockTasks = [
      makeTask({ id: 't1', title: 'Keep me', rank: 'a0' }),
      makeTask({ id: 't2', title: 'Drop me', rank: 'a1' }),
    ];
    render(
      <MemoryRouter>
        <MatrixPage />
        <Toaster duration={300} />
      </MemoryRouter>,
    );
    const remove = async (title: string) => {
      fireEvent.pointerDown(screen.getByRole('button', { name: `Task actions: ${title}` }), {
        button: 0,
        ctrlKey: false,
      });
      fireEvent.click(await screen.findByRole('menuitem', { name: /delete/i }));
      expect(screen.queryByText(title)).not.toBeInTheDocument();
    };

    await remove('Keep me');
    fireEvent.click(await screen.findByRole('button', { name: /undo/i }));
    expect(screen.getByText('Keep me')).toBeInTheDocument();

    await remove('Drop me');
    await waitFor(() => expect(mockDeleteMutate).toHaveBeenCalledTimes(1), { timeout: 3000 });
    expect(mockDeleteMutate).toHaveBeenCalledWith({ taskId: 't2', goalId: null });
    mockIsPresident = true;
  });

  it('saves an edit opened with the e key after an earlier Escape', () => {
    mockUpdateMutate.mockReset();
    mockTasks = [makeTask({ id: 't1', title: 'Draft spec', rank: 'a0' })];
    renderMatrix();
    fireEvent.focus(screen.getByText('Draft spec').closest('[data-task-id]')!);
    const edit = () => {
      fireEvent.keyDown(document.body, { key: 'e', code: 'KeyE' });
      fireEvent.keyUp(document.body, { key: 'e', code: 'KeyE' });
    };
    edit();
    fireEvent.keyDown(screen.getByLabelText(/task title/i), { key: 'Escape' });
    edit();
    const input = screen.getByLabelText(/task title/i);
    fireEvent.change(input, { target: { value: 'Final spec' } });
    fireEvent.submit(input.closest('form')!);
    expect(mockUpdateMutate).toHaveBeenCalledWith({
      taskId: 't1',
      patch: { title: 'Final spec' },
    });
  });
});
