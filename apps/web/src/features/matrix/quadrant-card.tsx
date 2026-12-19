import { TASK_TITLE_MAX_LENGTH, type QuadrantId, type Task, type TaskLabel } from '@app/shared';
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
          'hidden shrink-0 items-center justify-between px-3.5 py-2 md:flex',
          meta.headerBgClass,
        )}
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
          ref={addInputRef}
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
