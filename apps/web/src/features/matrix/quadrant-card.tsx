import { TASK_TITLE_MAX_LENGTH, type QuadrantId, type Task } from '@app/shared';
import { Plus } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { KanbanBoard, KanbanCard, KanbanCards, KanbanHeader } from '@/components/kibo-ui/kanban';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import { CompletedSection } from './completed-section';
import type { QuadrantMeta } from './quadrants';
import { TaskRow } from './task-row';

export interface MatrixKanbanItem extends Record<string, unknown> {
  id: string;
  name: string;
  column: QuadrantId;
  task: Task;
}

interface QuadrantCardProps {
  meta: QuadrantMeta;
  tasks: Task[];
  onAdd: (quadrant: QuadrantId, title: string) => void | Promise<unknown>;
  onRename: (taskId: string, title: string) => void | Promise<unknown>;
  onComplete: (task: Task) => void;
  onDelete: (task: Task) => void;
  onRestore: (task: Task) => void;
}

export function QuadrantCard({
  meta,
  tasks,
  onAdd,
  onRename,
  onComplete,
  onDelete,
  onRestore,
}: QuadrantCardProps) {
  const { t } = useTranslation();
  const [title, setTitle] = useState('');
  const titleText = t(meta.titleKey);

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const trimmed = title.trim();
    if (!trimmed) {
      return;
    }

    // Do not wait for server ack so offline adds clear immediately.
    void Promise.resolve(onAdd(meta.id, trimmed)).catch(() => {});
    setTitle('');
  }

  return (
    <KanbanBoard
      id={meta.id}
      className={cn(
        'bg-card text-foreground min-h-64 rounded-xl border border-t-4 shadow-sm',
        meta.borderAccentClass,
      )}
    >
      <KanbanHeader className={cn('border-border border-b px-4 py-3', meta.headerBgClass)}>
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0 space-y-0.5">
            <h2
              id={`quadrant-title-${meta.id}`}
              className="flex items-center gap-2 text-base font-semibold"
            >
              <span
                aria-hidden="true"
                className={cn('size-2.5 shrink-0 rounded-full', meta.dotClass)}
              />
              {titleText}
            </h2>
            <p className="text-muted-foreground text-xs font-normal">{t(meta.subtitleKey)}</p>
          </div>
          <span className="bg-card/80 text-muted-foreground rounded-full px-2 py-0.5 text-xs font-medium tabular-nums">
            {t('matrix.taskCount', { count: tasks.length })}
          </span>
        </div>
      </KanbanHeader>

      <div className="flex flex-1 flex-col gap-2 p-3">
        {tasks.length === 0 ? (
          <KanbanCards<MatrixKanbanItem> id={meta.id} className="min-h-24 p-0">
            {() => null}
          </KanbanCards>
        ) : null}
        {tasks.length === 0 ? (
          <p className="text-muted-foreground pointer-events-none -mt-20 flex flex-1 items-center justify-center py-6 text-center text-sm">
            {t('matrix.empty')}
          </p>
        ) : (
          <KanbanCards<MatrixKanbanItem>
            id={meta.id}
            aria-label={titleText}
            className="flex-1 gap-2 p-0.5"
          >
            {(item) => (
              <KanbanCard<MatrixKanbanItem>
                key={item.id}
                {...item}
                renderContent={(handle) => (
                  <TaskRow
                    task={item.task}
                    dragHandle={handle}
                    onRename={onRename}
                    onComplete={onComplete}
                    onDelete={onDelete}
                  />
                )}
              />
            )}
          </KanbanCards>
        )}

        <form onSubmit={handleSubmit} className="mt-auto flex items-center gap-2 pt-2">
          <Input
            value={title}
            maxLength={TASK_TITLE_MAX_LENGTH}
            placeholder={t('matrix.addPlaceholder')}
            aria-label={t('matrix.addLabel', { quadrant: titleText })}
            onChange={(event) => setTitle(event.target.value)}
            className="h-9"
          />
          <Button
            type="submit"
            size="icon"
            variant="secondary"
            disabled={!title.trim()}
            aria-label={t('matrix.addButton')}
          >
            <Plus className="size-4" />
          </Button>
        </form>

        <CompletedSection quadrant={meta.id} onRestore={onRestore} />
      </div>
    </KanbanBoard>
  );
}
