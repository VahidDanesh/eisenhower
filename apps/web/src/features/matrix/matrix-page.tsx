import { QUADRANT_IDS, TASK_TITLE_MAX_LENGTH, type QuadrantId, type Task } from '@app/shared';
import confetti from 'canvas-confetti';
import { lazy, Suspense, useMemo, useRef, useState } from 'react';
import { useHotkeys } from 'react-hotkeys-hook';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';
import { toast } from 'sonner';
import useSound from 'use-sound';
import { KanbanProvider, type DragEndEvent } from '@/components/kibo-ui/kanban';
import { useTaskMutations } from '@/features/tasks/use-task-mutations';
import { useTasks } from '@/features/tasks/use-tasks';
import { useSoundMuted } from '@/lib/sound';
import { computeTaskMove } from './dnd';
import { QuadrantCard, type MatrixKanbanItem } from './quadrant-card';
import { groupTasksByQuadrant, nextRankForQuadrant, QUADRANTS } from './quadrants';
import { moveSelectionIndex } from './shortcuts';
import { ShortcutsDialog } from './shortcuts-dialog';

const CommandPalette = lazy(() =>
  import('./command-palette').then((mod) => ({ default: mod.CommandPalette })),
);
const DelegateDialog = lazy(() =>
  import('./delegate-dialog').then((mod) => ({ default: mod.DelegateDialog })),
);
const ScheduleDialog = lazy(() =>
  import('./schedule-dialog').then((mod) => ({ default: mod.ScheduleDialog })),
);

export function MatrixPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { tasks, isLoading, error } = useTasks();
  const { createTask, restoreDeletedTask, updateTask, moveTask, completeTask, deleteTask } =
    useTaskMutations();
  const muted = useSoundMuted();
  const [playClear] = useSound('/sounds/clear.wav', { soundEnabled: !muted, volume: 0.25 });

  const [scheduleTask, setScheduleTask] = useState<Task | null>(null);
  const [delegateTask, setDelegateTask] = useState<Task | null>(null);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);
  const [editTrigger, setEditTrigger] = useState<{ taskId: string; seq: number } | null>(null);
  const addInputRefs = useRef<Partial<Record<QuadrantId, HTMLInputElement | null>>>({});

  const grouped = useMemo(() => groupTasksByQuadrant(tasks), [tasks]);
  const orderedTasks = useMemo(() => QUADRANTS.flatMap((meta) => grouped[meta.id]), [grouped]);
  const orderedIds = useMemo(() => orderedTasks.map((task) => task.id), [orderedTasks]);
  const selectedTask = useMemo(
    () => orderedTasks.find((task) => task.id === selectedTaskId) ?? null,
    [orderedTasks, selectedTaskId],
  );

  const columns = useMemo(
    () => QUADRANTS.map((meta) => ({ id: meta.id, name: t(meta.titleKey), meta })),
    [t],
  );

  const kanbanData = useMemo<MatrixKanbanItem[]>(
    () =>
      orderedTasks.map((task) => ({
        id: task.id,
        name: task.title,
        column: task.quadrant ?? 'doFirst',
        task,
      })),
    [orderedTasks],
  );

  const overlayOpen = Boolean(scheduleTask || delegateTask || shortcutsOpen || paletteOpen);
  const hotkeyOpts = { enabled: !overlayOpen, preventDefault: true };

  useHotkeys('mod+k', () => setPaletteOpen((prev) => !prev), { preventDefault: true });
  useHotkeys('shift+/', () => setShortcutsOpen(true), { preventDefault: true });
  useHotkeys(
    'n',
    () => {
      const targetQuadrant = selectedTask?.quadrant ?? 'doFirst';
      addInputRefs.current[targetQuadrant]?.focus();
    },
    hotkeyOpts,
    [selectedTask],
  );
  useHotkeys(
    'j, ArrowDown',
    () => setSelectedTaskId((prev) => moveSelectionIndex(prev, orderedIds, 1)),
    hotkeyOpts,
    [orderedIds],
  );
  useHotkeys(
    'k, ArrowUp',
    () => setSelectedTaskId((prev) => moveSelectionIndex(prev, orderedIds, -1)),
    hotkeyOpts,
    [orderedIds],
  );
  useHotkeys(
    ['1', '2', '3', '4'],
    (event) => {
      if (!selectedTask) return;
      const idx = Number(event.key) - 1;
      const target = QUADRANT_IDS[idx];
      if (!target || selectedTask.quadrant === target) return;
      moveTask.mutate({
        taskId: selectedTask.id,
        quadrant: target,
        rank: nextRankForQuadrant(grouped[target]),
      });
    },
    hotkeyOpts,
    [selectedTask, grouped],
  );
  useHotkeys('x', () => selectedTask && handleComplete(selectedTask), hotkeyOpts, [
    selectedTask,
    grouped,
  ]);
  useHotkeys(
    'e',
    () => {
      if (!selectedTask) return;
      setEditTrigger((prev) => ({ taskId: selectedTask.id, seq: (prev?.seq ?? 0) + 1 }));
    },
    hotkeyOpts,
    [selectedTask],
  );
  useHotkeys(
    'f',
    () => {
      if (selectedTask) navigate(`/focus/${selectedTask.id}`);
    },
    hotkeyOpts,
    [selectedTask],
  );
  useHotkeys('delete, backspace', () => selectedTask && handleDelete(selectedTask), hotkeyOpts, [
    selectedTask,
  ]);

  function handleAdd(quadrant: QuadrantId, title: string) {
    if (title.length > TASK_TITLE_MAX_LENGTH) {
      toast.error(t('matrix.addTooLong', { max: TASK_TITLE_MAX_LENGTH }));
      return;
    }
    createTask.mutate({ title, quadrant, rank: nextRankForQuadrant(grouped[quadrant]) });
  }

  function handleRename(taskId: string, title: string) {
    updateTask.mutate({ taskId, patch: { title } });
  }

  function handleComplete(task: Task) {
    completeTask.mutate({ taskId: task.id, completed: true });
    const undoAction = {
      label: t('matrix.undo'),
      onClick: () => completeTask.mutate({ taskId: task.id, completed: false }),
    };
    const isLast = task.quadrant !== null && grouped[task.quadrant].length === 1;
    const meta =
      isLast && task.quadrant ? QUADRANTS.find((item) => item.id === task.quadrant) : undefined;
    if (meta) {
      confetti({
        particleCount: 55,
        spread: 55,
        origin: { y: 0.65 },
        disableForReducedMotion: true,
      });
      playClear();
      toast.success(t('matrix.clearedToast', { quadrant: t(meta.titleKey) }), {
        action: undoAction,
      });
      return;
    }
    toast.success(t('matrix.completedToast'), { action: undoAction });
  }

  function handleDelegateConfirm(task: Task, email: string) {
    updateTask.mutate({
      taskId: task.id,
      patch: {
        delegatedTo: { email, at: new Date() },
        ...(task.quadrant !== 'delegate'
          ? { quadrant: 'delegate', rank: nextRankForQuadrant(grouped.delegate) }
          : {}),
      },
    });
    toast.success(t('matrix.delegatedToast'));
  }

  function handleDelete(task: Task) {
    deleteTask.mutate(task.id);
    toast(t('matrix.deletedToast'), {
      action: { label: t('matrix.undo'), onClick: () => restoreDeletedTask.mutate(task) },
    });
  }

  function handleRestore(task: Task) {
    completeTask.mutate({ taskId: task.id, completed: false });
    toast.success(t('matrix.restoredToast'));
  }

  function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event;
    if (!over) return;
    const move = computeTaskMove(tasks, String(active.id), String(over.id));
    if (move) moveTask.mutate(move);
  }

  if (isLoading) {
    return (
      <p role="status" className="text-muted-foreground m-auto text-sm">
        {t('matrix.loading')}
      </p>
    );
  }

  return (
    <section
      aria-label={t('matrix.title')}
      className="flex flex-1 flex-col gap-2 md:min-h-0 md:overflow-hidden"
    >
      {error ? (
        <p
          role="alert"
          className="text-destructive bg-destructive/10 rounded-md px-3 py-1.5 text-xs"
        >
          {t('matrix.loadError')}
        </p>
      ) : null}

      <KanbanProvider<MatrixKanbanItem, (typeof columns)[number]>
        columns={columns}
        data={kanbanData}
        onDragEnd={handleDragEnd}
        className="grid-flow-row grid-cols-1 gap-2 md:min-h-0 md:flex-1 md:grid-cols-2 md:grid-rows-2 md:gap-3"
      >
        {(col) => (
          <QuadrantCard
            key={col.id}
            meta={col.meta}
            tasks={grouped[col.id]}
            selectedTaskId={selectedTaskId}
            editTrigger={editTrigger}
            addInputRef={(el) => {
              addInputRefs.current[col.id] = el;
            }}
            onSelect={setSelectedTaskId}
            onAdd={handleAdd}
            onRename={handleRename}
            onComplete={handleComplete}
            onSchedule={setScheduleTask}
            onDelegate={setDelegateTask}
            onDelete={handleDelete}
            onRestore={handleRestore}
          />
        )}
      </KanbanProvider>

      <Suspense fallback={null}>
        {scheduleTask ? (
          <ScheduleDialog
            task={scheduleTask}
            onOpenChange={(open) => !open && setScheduleTask(null)}
          />
        ) : null}
        {delegateTask ? (
          <DelegateDialog
            task={delegateTask}
            onOpenChange={(open) => !open && setDelegateTask(null)}
            onDelegate={handleDelegateConfirm}
          />
        ) : null}
        {paletteOpen ? (
          <CommandPalette
            open={paletteOpen}
            onOpenChange={setPaletteOpen}
            tasks={orderedTasks}
            onOpenShortcuts={() => setShortcutsOpen(true)}
          />
        ) : null}
      </Suspense>
      <ShortcutsDialog open={shortcutsOpen} onOpenChange={setShortcutsOpen} />
    </section>
  );
}

export default MatrixPage;
