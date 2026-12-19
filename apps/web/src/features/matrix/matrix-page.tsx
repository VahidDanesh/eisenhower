import { TASK_TITLE_MAX_LENGTH, type QuadrantId, type Task } from '@app/shared';
import confetti from 'canvas-confetti';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import useSound from 'use-sound';
import { KanbanProvider, type DragEndEvent } from '@/components/kibo-ui/kanban';
import { useTaskMutations } from '@/features/tasks/use-task-mutations';
import { useTasks } from '@/features/tasks/use-tasks';
import { useSoundMuted } from '@/lib/sound';
import { computeTaskMove } from './dnd';
import { QuadrantCard, type MatrixKanbanItem } from './quadrant-card';
import { groupTasksByQuadrant, nextRankForQuadrant, QUADRANTS } from './quadrants';

export function MatrixPage() {
  const { t } = useTranslation();
  const { tasks, isLoading, error } = useTasks();
  const { createTask, restoreDeletedTask, updateTask, moveTask, completeTask, deleteTask } =
    useTaskMutations();
  const muted = useSoundMuted();
  const [playClear] = useSound('/sounds/clear.wav', {
    soundEnabled: !muted,
    volume: 0.25,
  });

  const grouped = useMemo(() => groupTasksByQuadrant(tasks), [tasks]);

  const columns = useMemo(
    () => QUADRANTS.map((meta) => ({ id: meta.id, name: t(meta.titleKey), meta })),
    [t],
  );

  const kanbanData = useMemo<MatrixKanbanItem[]>(() => {
    const items: MatrixKanbanItem[] = [];
    for (const meta of QUADRANTS) {
      for (const task of grouped[meta.id]) {
        items.push({ id: task.id, name: task.title, column: meta.id, task });
      }
    }
    return items;
  }, [grouped]);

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
    if (isLast && task.quadrant) {
      confetti({
        particleCount: 55,
        spread: 55,
        origin: { y: 0.65 },
        disableForReducedMotion: true,
      });
      if (!muted) playClear();
      const meta = QUADRANTS.find((item) => item.id === task.quadrant);
      if (meta) {
        toast.success(t('matrix.clearedToast', { quadrant: t(meta.titleKey) }), {
          action: undoAction,
        });
        return;
      }
    }
    toast.success(t('matrix.completedToast'), { action: undoAction });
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
            onAdd={handleAdd}
            onRename={handleRename}
            onComplete={handleComplete}
            onDelete={handleDelete}
            onRestore={handleRestore}
          />
        )}
      </KanbanProvider>
    </section>
  );
}

export default MatrixPage;
