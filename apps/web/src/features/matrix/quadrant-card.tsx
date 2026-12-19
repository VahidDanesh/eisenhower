import { TASK_TITLE_MAX_LENGTH, type QuadrantId, type Task, type TaskLabel } from '@app/shared';
import { PlusSquare } from 'lucide-react';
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
  labels?: TaskLabel[];
  className?: string;
  selectedTaskId?: string | null;
  editTrigger?: { taskId: string; seq: number } | null;
  addInputRef?: (el: HTMLInputElement | null) => void;
  onSelect?: (taskId: string) => void;
  onAdd: (quadrant: QuadrantId, title: string) => void;
  onRename: (taskId: string, title: string) => void;
  onComplete: (task: Task) => void;
  onSchedule: (task: Task) => void;
  onDelegate: (task: Task) => void;
  onDetails?: (task: Task) => void;
  onToggleToday?: (task: Task) => void;
  onMoveTo?: (task: Task, quadrant: QuadrantId) => void;
  onDelete: (task: Task) => void;
  onRestore: (task: Task) => void;
}

export function QuadrantCard({
  meta,
  tasks,
  labels = [],
  className,
  selectedTaskId,
  editTrigger,
  addInputRef,
  onSelect,
  onAdd,
  onRename,
  onComplete,
  onSchedule,
  onDelegate,
  onDetails,
  onToggleToday,
  onMoveTo,
  onDelete,
  onRestore,
}: QuadrantCardProps) {
  const { t } = useTranslation();
  const [title, setTitle] = useState('');
  const titleText = t(meta.titleKey);

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const trimmed = title.trim();
    if (!trimmed) return;
    onAdd(meta.id, trimmed);
    setTitle('');
  }

  return (
    <KanbanBoard
      id={meta.id}
      className={cn(
        'bg-card text-foreground flex h-full min-h-0 flex-col divide-y-0 overflow-hidden rounded-lg border shadow-none',
        meta.borderLeftClass,
        className,
      )}
    >
      <KanbanHeader
        className={cn(
          'hidden min-h-[52px] shrink-0 items-center justify-between gap-2 px-4 py-3 md:flex',
          meta.headerBgClass,
        )}
      >
        <div className="flex items-center gap-2.5">
          <h2
            id={`quadrant-title-${meta.id}`}
            className="font-heading text-[22px] leading-none font-bold"
          >
            {titleText}
          </h2>
          <span
            className={cn(
              'rounded-full bg-white px-2.5 py-0.5 text-xs font-bold tabular-nums shadow-xs',
              meta.textClass,
            )}
          >
            {t('matrix.taskCount', { count: tasks.length })}
          </span>
        </div>
        <span className="truncate text-[13px] font-medium text-white/90">
          {t(meta.subtitleKey)}
        </span>
      </KanbanHeader>

      <form
        onSubmit={handleSubmit}
        className="border-border flex shrink-0 items-center gap-2 border-b px-3 py-1.5"
      >
        <PlusSquare
          aria-hidden="true"
          className="text-muted-foreground/60 ml-0.5 size-4 shrink-0 md:ml-5"
        />
        <Input
          ref={addInputRef}
          value={title}
          maxLength={TASK_TITLE_MAX_LENGTH}
          placeholder={t(meta.placeholderKey)}
          aria-label={t('matrix.addLabel', { quadrant: titleText })}
          onChange={(event) => setTitle(event.target.value)}
          className="h-8 border-0 bg-transparent px-1 text-sm italic shadow-none focus-visible:ring-0"
        />
        {title.trim() ? (
          <Button type="submit" size="xs" variant="secondary" className="rounded-full">
            {t('matrix.addButton')}
          </Button>
        ) : null}
      </form>

      <div className="relative flex min-h-0 flex-1 flex-col overflow-y-auto">
        <KanbanCards<MatrixKanbanItem>
          id={meta.id}
          aria-label={titleText}
          className={cn(
            'divide-border/70 flex flex-1 flex-col gap-0 divide-y p-0',
            tasks.length === 0 && 'min-h-16',
          )}
        >
          {(item) => (
            <KanbanCard<MatrixKanbanItem>
              key={item.id}
              {...item}
              className="rounded-none border-0 bg-transparent p-0 shadow-none"
              renderContent={(handle) => (
                <TaskRow
                  task={item.task}
                  labels={labels}
                  selected={selectedTaskId === item.id}
                  editTrigger={editTrigger?.taskId === item.id ? editTrigger.seq : 0}
                  dragHandle={handle}
                  onSelect={onSelect}
                  onRename={onRename}
                  onComplete={onComplete}
                  onSchedule={onSchedule}
                  onDelegate={onDelegate}
                  onDetails={onDetails}
                  onToggleToday={onToggleToday}
                  onMoveTo={onMoveTo}
                  onDelete={onDelete}
                />
              )}
            />
          )}
        </KanbanCards>
        {tasks.length === 0 ? (
          <p className="text-muted-foreground/70 pointer-events-none absolute inset-0 flex items-center justify-center text-xs">
            {t('matrix.empty')}
          </p>
        ) : null}
      </div>

      <CompletedSection quadrant={meta.id} onRestore={onRestore} />
    </KanbanBoard>
  );
}
