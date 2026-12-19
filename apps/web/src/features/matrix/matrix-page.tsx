import { TASK_TITLE_MAX_LENGTH, type QuadrantId } from '@app/shared';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { useTaskMutations } from '@/features/tasks/use-task-mutations';
import { useTasks } from '@/features/tasks/use-tasks';
import { QuadrantCard } from './quadrant-card';
import { groupTasksByQuadrant, nextRankForQuadrant, QUADRANTS } from './quadrants';

export function MatrixPage() {
  const { t } = useTranslation();
  const { tasks, isLoading, error } = useTasks();
  const { createTask, updateTask } = useTaskMutations();

  const grouped = useMemo(() => groupTasksByQuadrant(tasks), [tasks]);

  async function handleAdd(quadrant: QuadrantId, title: string) {
    if (title.length > TASK_TITLE_MAX_LENGTH) {
      toast.error(t('matrix.addTooLong', { max: TASK_TITLE_MAX_LENGTH }));
      return;
    }

    try {
      await createTask.mutateAsync({
        title,
        quadrant,
        rank: nextRankForQuadrant(grouped[quadrant]),
      });
    } catch {
      toast.error(t('matrix.addError'));
    }
  }

  async function handleRename(taskId: string, title: string) {
    try {
      await updateTask.mutateAsync({ taskId, patch: { title } });
    } catch {
      toast.error(t('matrix.renameError'));
      throw new Error('rename-failed');
    }
  }

  return (
    <section className="flex flex-col gap-6">
      <div className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">{t('matrix.title')}</h1>
        <p className="text-muted-foreground text-sm">{t('matrix.description')}</p>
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
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {QUADRANTS.map((meta) => (
            <QuadrantCard
              key={meta.id}
              meta={meta}
              tasks={grouped[meta.id]}
              onAdd={handleAdd}
              onRename={handleRename}
            />
          ))}
        </div>
      )}
    </section>
  );
}

export default MatrixPage;
