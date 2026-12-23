import {
  TASK_TITLE_MAX_LENGTH,
  compareRanks,
  parseQuickAdd,
  type QuadrantId,
  type Task,
} from '@app/shared';
import { Plus, Trash2 } from 'lucide-react';
import { useMemo, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Gate } from '@/features/billing/gate';
import { QUADRANTS, nextRankForQuadrant, type GroupedTasks } from '@/features/matrix/quadrants';
import { formatPlainDate } from '@/features/tasks/dates';
import { useTaskMutations } from '@/features/tasks/use-task-mutations';
import { useLabels } from '@/features/tasks/use-taxonomy';
import { cn } from '@/lib/utils';

interface InboxPanelProps {
  tasks: Task[];
  grouped: GroupedTasks;
}

export function InboxPanel({ tasks, grouped }: InboxPanelProps) {
  const { t } = useTranslation();
  const { createTask, moveTask, completeTask, deleteTask } = useTaskMutations();
  const { labelIdsForTags, labelNames } = useLabels();
  const [draft, setDraft] = useState('');

  const inboxTasks = useMemo(
    () =>
      tasks.filter((task) => task.quadrant === null).sort((a, b) => compareRanks(a.rank, b.rank)),
    [tasks],
  );
  const parsed = useMemo(() => (draft.trim() ? parseQuickAdd(draft) : null), [draft]);

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const result = parseQuickAdd(draft);
    if (!result.title) return;
    if (result.title.length > TASK_TITLE_MAX_LENGTH) {
      toast.error(t('matrix.addTooLong', { max: TASK_TITLE_MAX_LENGTH }));
      return;
    }
    const targetList = result.quadrant ? grouped[result.quadrant] : inboxTasks;
    createTask.mutate({
      title: result.title,
      quadrant: result.quadrant,
      rank: nextRankForQuadrant(targetList),
      dueDate: result.dueDate,
      labelIds: labelIdsForTags(result.labelIds),
    });
    setDraft('');
    toast.success(t(result.quadrant ? 'inbox.addedToQuadrant' : 'inbox.addedToInbox'));
  }

  function handleTriage(task: Task, target: QuadrantId) {
    moveTask.mutate({
      taskId: task.id,
      quadrant: target,
      rank: nextRankForQuadrant(grouped[target]),
    });
    toast.success(t('inbox.triagedToast'));
  }

  return (
    <Gate feature="inbox">
      <div className="flex flex-1 flex-col gap-4">
        <form onSubmit={handleSubmit} className="space-y-2">
          <div className="flex gap-2">
            <Input
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              placeholder={t('inbox.quickAddPlaceholder')}
              aria-label={t('inbox.quickAddLabel')}
              maxLength={TASK_TITLE_MAX_LENGTH}
            />
            <Button
              type="submit"
              size="icon"
              disabled={!parsed?.title}
              aria-label={t('inbox.addButton')}
            >
              <Plus aria-hidden="true" className="size-4" />
            </Button>
          </div>
          {parsed && (parsed.quadrant || parsed.dueDate || parsed.labelIds.length > 0) ? (
            <div className="flex flex-wrap gap-1.5">
              {parsed.quadrant ? (
                <Badge variant="secondary" className="text-[10px]">
                  {t(`matrix.quadrants.${parsed.quadrant}.title`)}
                </Badge>
              ) : null}
              {parsed.dueDate ? (
                <Badge variant="outline" className="text-[10px]">
                  {formatPlainDate(parsed.dueDate)}
                </Badge>
              ) : null}
              {parsed.labelIds.map((label) => (
                <Badge key={label} variant="outline" className="text-[10px]">
                  #{label}
                </Badge>
              ))}
            </div>
          ) : (
            <p className="text-muted-foreground text-[11px]">{t('inbox.quickAddHint')}</p>
          )}
        </form>

        {inboxTasks.length === 0 ? (
          <p className="text-muted-foreground py-6 text-center text-xs">{t('inbox.empty')}</p>
        ) : (
          <ul className="divide-border divide-y rounded-md border">
            {inboxTasks.map((task) => (
              <li key={task.id} className="flex flex-col gap-2 px-3 py-2">
                <div className="flex items-center gap-2">
                  <Checkbox
                    checked={Boolean(task.completedAt)}
                    onCheckedChange={() =>
                      completeTask.mutate({ taskId: task.id, completed: true })
                    }
                    aria-label={t('matrix.completeLabel', { title: task.title })}
                  />
                  <span className="min-w-0 flex-1 truncate text-sm">{task.title}</span>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-xs"
                    aria-label={t('matrix.deleteAction')}
                    onClick={() => deleteTask.mutate(task.id)}
                  >
                    <Trash2 aria-hidden="true" className="size-3.5" />
                  </Button>
                </div>
                <div className="flex flex-wrap items-center gap-1 pl-6">
                  {task.dueDate ? (
                    <Badge variant="outline" className="text-[10px]">
                      {formatPlainDate(task.dueDate)}
                    </Badge>
                  ) : null}
                  {labelNames(task.labelIds).map((label) => (
                    <Badge key={label} variant="secondary" className="text-[10px]">
                      #{label}
                    </Badge>
                  ))}
                  <div className="ml-auto flex gap-1">
                    {QUADRANTS.map((q) => (
                      <button
                        key={q.id}
                        type="button"
                        title={t('inbox.sendTo', { quadrant: t(q.titleKey) })}
                        aria-label={t('inbox.sendTo', { quadrant: t(q.titleKey) })}
                        onClick={() => handleTriage(task, q.id)}
                        className={cn(
                          'focus-visible:ring-ring rounded px-1.5 py-0.5 text-[10px] font-medium transition-opacity hover:opacity-85 focus-visible:ring-2 focus-visible:outline-none',
                          q.headerBgClass,
                        )}
                      >
                        {t(q.titleKey)}
                      </button>
                    ))}
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </Gate>
  );
}
