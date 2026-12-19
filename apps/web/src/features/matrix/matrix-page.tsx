import { TASK_TITLE_MAX_LENGTH, type QuadrantId, type Task } from '@app/shared';
import confetti from 'canvas-confetti';
import { CloudOff, RefreshCw, Volume2, VolumeX } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import useSound from 'use-sound';
import { KanbanProvider, type DragEndEvent } from '@/components/kibo-ui/kanban';
import { Button } from '@/components/ui/button';
import { useTaskMutations } from '@/features/tasks/use-task-mutations';
import { useTasks } from '@/features/tasks/use-tasks';
import {
  findClearedQuadrants,
  readSoundMuted,
  writeSoundMuted,
  type QuadrantCounts,
} from './celebration';
import { computeTaskMove } from './dnd';
import { QuadrantCard, type MatrixKanbanItem } from './quadrant-card';
import { groupTasksByQuadrant, nextRankForQuadrant, QUADRANTS } from './quadrants';

export function MatrixPage() {
  const { t } = useTranslation();
  const { tasks, isLoading, error, isFromCache, hasPendingWrites } = useTasks();
  const { createTask, restoreDeletedTask, updateTask, moveTask, completeTask, deleteTask } =
    useTaskMutations();
  const [muted, setMuted] = useState<boolean>(() => readSoundMuted());
  const prevCountsRef = useRef<QuadrantCounts | null>(null);
  const [playClear] = useSound('/sounds/clear.wav', {
    soundEnabled: !muted,
    volume: 0.45,
  });

  const grouped = useMemo(() => groupTasksByQuadrant(tasks), [tasks]);

  const counts = useMemo<QuadrantCounts>(
    () => ({
      doFirst: grouped.doFirst.length,
      schedule: grouped.schedule.length,
      delegate: grouped.delegate.length,
      dontDo: grouped.dontDo.length,
    }),
    [grouped],
  );

  useEffect(() => {
    if (isLoading) {
      return;
    }

    const cleared = findClearedQuadrants(prevCountsRef.current, counts);
    prevCountsRef.current = counts;

    if (cleared.length === 0) {
      return;
    }

    confetti({
      particleCount: 70,
      spread: 60,
      origin: { y: 0.65 },
      disableForReducedMotion: true,
    });
    if (!muted) {
      playClear();
    }
    for (const quadrantId of cleared) {
      const meta = QUADRANTS.find((item) => item.id === quadrantId);
      if (meta) {
        toast.success(t('matrix.clearedToast', { quadrant: t(meta.titleKey) }));
      }
    }
  }, [counts, isLoading, muted, playClear, t]);

  const columns = useMemo(
    () =>
      QUADRANTS.map((meta) => ({
        id: meta.id,
        name: t(meta.titleKey),
        meta,
      })),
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

  function toggleMute() {
    setMuted((prev) => {
      const next = !prev;
      writeSoundMuted(next);
      return next;
    });
  }

  function handleAdd(quadrant: QuadrantId, title: string) {
    if (title.length > TASK_TITLE_MAX_LENGTH) {
      toast.error(t('matrix.addTooLong', { max: TASK_TITLE_MAX_LENGTH }));
      return;
    }

    createTask.mutate({
      title,
      quadrant,
      rank: nextRankForQuadrant(grouped[quadrant]),
    });
  }

  function handleRename(taskId: string, title: string) {
    updateTask.mutate({ taskId, patch: { title } });
  }

  function handleComplete(task: Task) {
    completeTask.mutate({ taskId: task.id, completed: true });
    toast.success(t('matrix.completedToast', { title: task.title }), {
      action: {
        label: t('matrix.undo'),
        onClick: () => completeTask.mutate({ taskId: task.id, completed: false }),
      },
    });
  }

  function handleDelete(task: Task) {
    deleteTask.mutate(task.id);
    toast(t('matrix.deletedToast', { title: task.title }), {
      action: {
        label: t('matrix.undo'),
        onClick: () => restoreDeletedTask.mutate(task),
      },
    });
  }

  function handleRestore(task: Task) {
    completeTask.mutate({ taskId: task.id, completed: false });
    toast.success(t('matrix.restoredToast', { title: task.title }));
  }

  function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event;
    if (!over) return;
    const move = computeTaskMove(tasks, String(active.id), String(over.id));
    if (!move) return;
    moveTask.mutate(move);
  }

  return (
    <section className="flex flex-col gap-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight">{t('matrix.title')}</h1>
          <p className="text-muted-foreground text-sm">{t('matrix.description')}</p>
        </div>

        <div className="flex items-center gap-2">
          {isFromCache ? (
            <p
              role="status"
              className="border-border bg-muted text-muted-foreground inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium"
            >
              <CloudOff aria-hidden="true" className="size-3.5" />
              {t('matrix.syncOffline')}
            </p>
          ) : hasPendingWrites ? (
            <p
              role="status"
              className="border-border bg-muted text-muted-foreground inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium"
            >
              <RefreshCw aria-hidden="true" className="size-3.5 animate-spin" />
              {t('matrix.syncPending')}
            </p>
          ) : null}

          <Button
            type="button"
            variant="outline"
            size="icon-sm"
            onClick={toggleMute}
            aria-label={muted ? t('matrix.unmuteSounds') : t('matrix.muteSounds')}
            aria-pressed={muted}
          >
            {muted ? (
              <VolumeX aria-hidden="true" className="size-4" />
            ) : (
              <Volume2 aria-hidden="true" className="size-4" />
            )}
          </Button>
        </div>
      </div>

      {error ? (
        <p role="alert" className="text-destructive bg-destructive/10 rounded-md px-3 py-2 text-sm">
          {t('matrix.loadError')}
        </p>
      ) : null}

      {isLoading ? (
        <p role="status" className="text-muted-foreground text-sm">
          {t('matrix.loading')}
        </p>
      ) : (
        <KanbanProvider<MatrixKanbanItem, (typeof columns)[number]>
          columns={columns}
          data={kanbanData}
          onDragEnd={handleDragEnd}
          className="grid-flow-row grid-cols-1 gap-4 md:grid-cols-2"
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
      )}
    </section>
  );
}

export default MatrixPage;
