import { TASK_TITLE_MAX_LENGTH, type QuadrantId } from '@app/shared';
import { CloudOff, RefreshCw } from 'lucide-react';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { KanbanProvider, type DragEndEvent } from '@/components/kibo-ui/kanban';
import { useTaskMutations } from '@/features/tasks/use-task-mutations';
import { useTasks } from '@/features/tasks/use-tasks';
import { computeTaskMove } from './dnd';
import { QuadrantCard, type MatrixKanbanItem } from './quadrant-card';
import { groupTasksByQuadrant, nextRankForQuadrant, QUADRANTS } from './quadrants';

export function MatrixPage() {
  const { t } = useTranslation();
  const { tasks, isLoading, error, isFromCache, hasPendingWrites } = useTasks();
  const { createTask, updateTask, moveTask } = useTaskMutations();

  const grouped = useMemo(() => groupTasksByQuadrant(tasks), [tasks]);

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
            />
          )}
        </KanbanProvider>
      )}
    </section>
  );
}

export default MatrixPage;
