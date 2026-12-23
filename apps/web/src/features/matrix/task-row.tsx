import { TASK_TITLE_MAX_LENGTH, type QuadrantId, type Task, type TaskLabel } from '@app/shared';
import {
  ArrowRightLeft,
  CalendarPlus,
  FileText,
  GripVertical,
  Mail,
  MoreVertical,
  Sun,
  Timer,
  Trash2,
} from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import type { KanbanDragHandleProps } from '@/components/kibo-ui/kanban';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import { formatPlainDate, isForToday, isOverdue, todayPlainDate } from '@/features/tasks/dates';
import { LabelBadges } from '@/features/tasks/taxonomy-pickers';
import { cn } from '@/lib/utils';
import { QUADRANTS } from './quadrants';

interface TaskRowProps {
  task: Task;
  labels?: TaskLabel[];
  selected?: boolean;
  editTrigger?: number;
  dragHandle?: KanbanDragHandleProps;
  onSelect?: (taskId: string) => void;
  onRename: (taskId: string, title: string) => void;
  onComplete: (task: Task) => void;
  onSchedule: (task: Task) => void;
  onDelegate: (task: Task) => void;
  onDetails?: (task: Task) => void;
  onToggleToday?: (task: Task) => void;
  onMoveTo?: (task: Task, quadrant: QuadrantId) => void;
  onDelete: (task: Task) => void;
}

export function TaskRow({
  task,
  labels = [],
  selected = false,
  editTrigger = 0,
  dragHandle,
  onSelect,
  onRename,
  onComplete,
  onSchedule,
  onDelegate,
  onDetails,
  onToggleToday,
  onMoveTo,
  onDelete,
}: TaskRowProps) {
  const { t } = useTranslation();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(task.title);
  const [seenTrigger, setSeenTrigger] = useState(editTrigger);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const cancelledRef = useRef(false);
  const isToday = isForToday(task);
  const isDueToday = task.dueDate === todayPlainDate();
  const doneSteps = task.steps.filter((s) => s.done).length;

  if (editTrigger !== seenTrigger) {
    setSeenTrigger(editTrigger);
    if (editTrigger > 0) {
      setDraft(task.title);
      setEditing(true);
    }
  }

  useEffect(() => {
    if (editing) {
      cancelledRef.current = false;
      inputRef.current?.focus();
      inputRef.current?.select();
    }
  }, [editing]);

  function startEditing() {
    setDraft(task.title);
    setEditing(true);
  }

  function cancelEditing() {
    cancelledRef.current = true;
    setDraft(task.title);
    setEditing(false);
    queueMicrotask(() => buttonRef.current?.focus());
  }

  function commitEdit() {
    if (cancelledRef.current) return;
    const trimmed = draft.trim();
    if (!trimmed || trimmed === task.title) {
      setDraft(task.title);
      setEditing(false);
      return;
    }
    onRename(task.id, trimmed);
    setEditing(false);
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    commitEdit();
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'Escape') {
      event.preventDefault();
      cancelEditing();
    }
  }

  return (
    <div
      data-task-id={task.id}
      data-selected={selected ? 'true' : undefined}
      onFocus={() => onSelect?.(task.id)}
      onClick={() => onSelect?.(task.id)}
      onMouseMove={(event) => {
        // Browsers also fire this, with no movement, when the list shifts under a still mouse.
        if (event.movementX !== 0 || event.movementY !== 0) onSelect?.(task.id);
      }}
      className={cn(
        'group hover:bg-muted/40 flex min-h-10 min-w-0 items-center gap-2 overflow-hidden px-2 py-1.5 transition-colors',
        selected && 'bg-accent/50 ring-ring/40 ring-1 ring-inset',
      )}
    >
      {dragHandle ? (
        <button
          type="button"
          {...dragHandle.attributes}
          {...dragHandle.listeners}
          aria-label={t('matrix.dragLabel', { title: task.title })}
          className={cn(
            'text-muted-foreground/60 hover:text-foreground focus-visible:ring-ring shrink-0 cursor-grab rounded-sm p-0.5 transition-colors outline-none focus-visible:ring-2',
            dragHandle.isDragging && 'text-foreground cursor-grabbing',
          )}
        >
          <GripVertical aria-hidden="true" className="size-3.5" />
        </button>
      ) : null}

      <Checkbox
        checked={Boolean(task.completedAt)}
        onCheckedChange={() => onComplete(task)}
        aria-label={t('matrix.completeLabel', { title: task.title })}
        className="shrink-0"
      />

      <div className="flex min-w-0 flex-1 items-center gap-2">
        {editing ? (
          <form onSubmit={handleSubmit} className="w-full">
            <Input
              ref={inputRef}
              value={draft}
              maxLength={TASK_TITLE_MAX_LENGTH}
              aria-label={t('matrix.editInputLabel')}
              onChange={(event) => setDraft(event.target.value)}
              onBlur={commitEdit}
              onKeyDown={handleKeyDown}
              className="h-7 text-sm"
            />
          </form>
        ) : (
          <>
            <button
              ref={buttonRef}
              type="button"
              onClick={startEditing}
              aria-label={t('matrix.editLabel', { title: task.title })}
              className="focus-visible:ring-ring min-w-0 flex-1 truncate rounded-sm py-0.5 text-left text-sm outline-none focus-visible:ring-2"
            >
              {task.title}
            </button>
            <LabelBadges ids={task.labelIds} labels={labels} />
            {isToday ? (
              <Badge variant="default" className="shrink-0 text-[10px]">
                {t('today.badge')}
              </Badge>
            ) : null}
            {task.steps.length > 0 ? (
              <Badge variant="outline" className="shrink-0 text-[10px] tabular-nums">
                {doneSteps}/{task.steps.length}
              </Badge>
            ) : null}
            {task.dueDate && !isDueToday ? (
              <Badge
                variant={isOverdue(task.dueDate) ? 'destructive' : 'outline'}
                className="shrink-0 text-[10px]"
              >
                {formatPlainDate(task.dueDate)}
              </Badge>
            ) : null}
            {task.delegatedTo ? (
              <Badge variant="secondary" className="max-w-32 shrink-0 truncate text-[10px]">
                {t('matrix.delegatedBadge', { email: task.delegatedTo.email })}
              </Badge>
            ) : null}
          </>
        )}
      </div>

      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            type="button"
            variant="ghost"
            size="icon-xs"
            aria-label={t('matrix.actionsLabel', { title: task.title })}
            className="text-muted-foreground/60 hover:text-foreground shrink-0 transition-colors data-[state=open]:text-foreground"
          >
            <MoreVertical aria-hidden="true" className="size-3.5" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem asChild>
            <Link to={`/focus/${task.id}`} state={{ from: '/' }}>
              <Timer aria-hidden="true" className="size-4" />
              {t('matrix.focusAction')}
            </Link>
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => onSchedule(task)}>
            <CalendarPlus aria-hidden="true" className="size-4" />
            {t('matrix.scheduleAction')}
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => onDelegate(task)}>
            <Mail aria-hidden="true" className="size-4" />
            {t('matrix.delegateAction')}
          </DropdownMenuItem>
          {onDetails ? (
            <DropdownMenuItem onSelect={() => onDetails(task)}>
              <FileText aria-hidden="true" className="size-4" />
              {t('matrix.detailsAction')}
            </DropdownMenuItem>
          ) : null}
          {onToggleToday && !isDueToday ? (
            <DropdownMenuItem onSelect={() => onToggleToday(task)}>
              <Sun aria-hidden="true" className="size-4" />
              {t(isToday ? 'today.removeAction' : 'today.addAction')}
            </DropdownMenuItem>
          ) : null}
          {onMoveTo ? (
            <DropdownMenuSub>
              <DropdownMenuSubTrigger>
                <ArrowRightLeft aria-hidden="true" className="size-4" />
                {t('matrix.moveToAction')}
              </DropdownMenuSubTrigger>
              <DropdownMenuSubContent>
                {QUADRANTS.filter((q) => q.id !== task.quadrant).map((q) => (
                  <DropdownMenuItem key={q.id} onSelect={() => onMoveTo(task, q.id)}>
                    <span
                      className={cn('size-2 rounded-full', q.headerBgClass)}
                      aria-hidden="true"
                    />
                    {t(q.titleKey)}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuSubContent>
            </DropdownMenuSub>
          ) : null}
          <DropdownMenuSeparator />
          <DropdownMenuItem
            onSelect={() => onDelete(task)}
            className="text-destructive focus:text-destructive"
          >
            <Trash2 aria-hidden="true" className="size-4" />
            {t('matrix.deleteAction')}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
