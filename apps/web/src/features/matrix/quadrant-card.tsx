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

    void Promise.resolve(onAdd(meta.id, trimmed)).catch(() => {});
    setTitle('');
  }

  return (
    <KanbanBoard
      id={meta.id}
      className="bg-card text-foreground flex min-h-[70dvh] flex-col divide-y-0 overflow-hidden rounded-lg border shadow-none md:h-full md:min-h-0"
    >
      <KanbanHeader
        className={cn('flex shrink-0 items-center justify-between px-3.5 py-2', meta.headerBgClass)}
      >
        <h2
          id={`quadrant-title-${meta.id}`}
          className="text-xs font-semibold tracking-wide uppercase"
        >
          {titleText}
        </h2>
        <span className="rounded-full bg-white/20 px-2 py-0.5 text-[11px] font-medium tabular-nums">
          {t('matrix.taskCount', { count: tasks.length })}
        </span>
      </KanbanHeader>

      <form
        onSubmit={handleSubmit}
        className="border-border flex shrink-0 items-center gap-1.5 border-b px-3 py-1.5"
      >
        <Input
          value={title}
          maxLength={TASK_TITLE_MAX_LENGTH}
          placeholder={t(meta.placeholderKey)}
          aria-label={t('matrix.addLabel', { quadrant: titleText })}
          onChange={(event) => setTitle(event.target.value)}
          className="h-8 border-0 bg-transparent px-1 text-sm shadow-none focus-visible:ring-0"
        />
        <Button
          type="submit"
          size="icon-xs"
          variant="ghost"
          disabled={!title.trim()}
          aria-label={t('matrix.addButton')}
        >
          <Plus className="size-4" />
        </Button>
      </form>

      <div className="flex min-h-0 flex-1 flex-col">
        {tasks.length === 0 ? (
          <div className="relative flex min-h-0 flex-1 flex-col">
            <KanbanCards<MatrixKanbanItem> id={meta.id} className="min-h-16 flex-1 p-0">
              {() => null}
            </KanbanCards>
            <p className="text-muted-foreground/70 pointer-events-none absolute inset-0 flex items-center justify-center text-xs">
              {t('matrix.empty')}
            </p>
          </div>
        ) : (
          <KanbanCards<MatrixKanbanItem>
            id={meta.id}
            aria-label={titleText}
            className="divide-border/70 flex flex-1 flex-col gap-0 divide-y p-0"
          >
            {(item) => (
              <KanbanCard<MatrixKanbanItem>
                key={item.id}
                {...item}
                className="rounded-none border-0 bg-transparent p-0 shadow-none"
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
      </div>

      <CompletedSection quadrant={meta.id} onRestore={onRestore} />
    </KanbanBoard>
  );
}
