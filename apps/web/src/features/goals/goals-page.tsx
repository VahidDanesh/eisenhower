import {
  GOAL_TITLE_MAX_LENGTH,
  TASK_TITLE_MAX_LENGTH,
  quarterKeyFromYearMonth,
  type Goal,
  type Task,
} from '@app/shared';
import { Archive, ArchiveRestore, ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react';
import { useMemo, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Temporal } from 'temporal-polyfill';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Gate } from '@/features/billing/gate';
import { nextRankForQuadrant, groupTasksByQuadrant } from '@/features/matrix/quadrants';
import { currentQuarterKey } from '@/features/tasks/dates';
import { LabelBadges, StatusBadge } from '@/features/tasks/taxonomy-pickers';
import { useTaskMutations } from '@/features/tasks/use-task-mutations';
import { useLabels, useStatuses } from '@/features/tasks/use-taxonomy';
import { useTasks } from '@/features/tasks/use-tasks';
import { cn } from '@/lib/utils';
import { useGoals, useGoalTotalCount } from './use-goals';

const ARCHIVED_KEY = 'waymark.archivedQuarters';

function shiftQuarter(quarter: string, delta: number): string {
  const [yearStr, qStr] = quarter.split('-Q');
  const total = Number(yearStr) * 4 + (Number(qStr) - 1) + delta;
  const year = Math.floor(total / 4);
  const month = (total % 4) * 3 + 1;
  return quarterKeyFromYearMonth(year, month);
}

function loadArchivedQuarters(): string[] {
  try {
    const raw = window.localStorage.getItem(ARCHIVED_KEY);
    return raw ? (JSON.parse(raw) as string[]) : [];
  } catch {
    return [];
  }
}

function GoalCard({
  goal,
  linkedOpenTasks,
  allTasks,
  isFirst,
  isLast,
  onToggle,
  onMove,
  onDelete,
}: {
  goal: Goal;
  linkedOpenTasks: Task[];
  allTasks: Task[];
  isFirst: boolean;
  isLast: boolean;
  onToggle: (goal: Goal) => void;
  onMove: (id: string, dir: -1 | 1) => void;
  onDelete: (id: string) => void;
}) {
  const { t } = useTranslation();
  const { labels } = useLabels();
  const { statuses } = useStatuses();
  const { createTask, completeTask } = useTaskMutations();
  const [taskDraft, setTaskDraft] = useState('');

  const totalFromServer = useGoalTotalCount(goal.id);
  const total = Math.max(linkedOpenTasks.length, totalFromServer ?? 0);
  const done = Math.max(0, total - linkedOpenTasks.length);
  const percent = total === 0 ? 0 : Math.round((done / total) * 100);
  const status = goal.statusId ? statuses.find((s) => s.id === goal.statusId) : undefined;

  function handleAddLinkedTask(event: FormEvent) {
    event.preventDefault();
    const trimmed = taskDraft.trim();
    if (!trimmed) return;
    const grouped = groupTasksByQuadrant(allTasks);
    createTask.mutate({
      title: trimmed,
      quadrant: 'schedule',
      rank: nextRankForQuadrant(grouped.schedule),
      goalId: goal.id,
    });
    setTaskDraft('');
  }

  return (
    <Card>
      <CardHeader className="pb-2">
        <div className="flex items-start gap-2">
          <Checkbox
            checked={Boolean(goal.completedAt)}
            onCheckedChange={() => onToggle(goal)}
            aria-label={t('goals.completeLabel', { title: goal.title })}
            className="mt-1"
          />
          <div className="min-w-0 flex-1 space-y-1">
            <CardTitle
              className={cn('text-base', goal.completedAt && 'text-muted-foreground line-through')}
            >
              {goal.title}
            </CardTitle>
            <div className="flex flex-wrap items-center gap-1.5">
              {status ? <StatusBadge status={status} /> : null}
              <LabelBadges ids={goal.labelIds} labels={labels} />
              {total > 0 ? (
                <Badge variant="outline" className="text-[10px] tabular-nums">
                  {t('goals.progress', { done, total })} ({percent}%)
                </Badge>
              ) : null}
            </div>
          </div>
          <div className="flex items-center gap-0.5">
            <Button
              type="button"
              variant="ghost"
              size="icon-xs"
              disabled={isFirst}
              aria-label={t('goals.moveUp')}
              onClick={() => onMove(goal.id, -1)}
            >
              <ArrowUp aria-hidden="true" className="size-3.5" />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon-xs"
              disabled={isLast}
              aria-label={t('goals.moveDown')}
              onClick={() => onMove(goal.id, 1)}
            >
              <ArrowDown aria-hidden="true" className="size-3.5" />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon-xs"
              aria-label={t('goals.deleteLabel', { title: goal.title })}
              onClick={() => onDelete(goal.id)}
            >
              <Trash2 aria-hidden="true" className="size-3.5" />
            </Button>
          </div>
        </div>
        {total > 0 ? (
          <div className="bg-muted mt-2 h-1.5 overflow-hidden rounded-full">
            <div className="bg-primary h-full transition-all" style={{ width: `${percent}%` }} />
          </div>
        ) : null}
      </CardHeader>
      <CardContent className="space-y-3">
        {linkedOpenTasks.length === 0 ? (
          <p className="text-muted-foreground text-xs">{t('goalsView.noLinkedTasks')}</p>
        ) : (
          <ul className="divide-border divide-y rounded-md border">
            {linkedOpenTasks.map((task) => (
              <li key={task.id} className="flex items-center gap-2 px-2.5 py-1.5">
                <Checkbox
                  checked={false}
                  onCheckedChange={() =>
                    completeTask.mutate({
                      taskId: task.id,
                      completed: true,
                      quadrant: task.quadrant,
                    })
                  }
                  aria-label={t('matrix.completeLabel', { title: task.title })}
                />
                <span className="min-w-0 flex-1 truncate text-xs">{task.title}</span>
              </li>
            ))}
          </ul>
        )}
        <form onSubmit={handleAddLinkedTask} className="flex gap-2">
          <Input
            value={taskDraft}
            onChange={(event) => setTaskDraft(event.target.value)}
            placeholder={t('goalsView.addTaskPlaceholder')}
            maxLength={TASK_TITLE_MAX_LENGTH}
            className="h-8 text-xs"
          />
          <Button type="submit" size="sm" variant="secondary" disabled={!taskDraft.trim()}>
            <Plus aria-hidden="true" className="size-3.5" />
            {t('goalsView.addTaskButton')}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}

export function GoalsPage() {
  const { t } = useTranslation();
  const currentQ = useMemo(() => {
    const today = Temporal.Now.plainDateISO();
    return quarterKeyFromYearMonth(today.year, today.month);
  }, []);
  const quarterTabs = useMemo(
    () => [shiftQuarter(currentQ, -1), currentQ, shiftQuarter(currentQ, 1)],
    [currentQ],
  );
  const [selectedQuarter, setSelectedQuarter] = useState(() => currentQuarterKey());
  const [archived, setArchived] = useState<string[]>(loadArchivedQuarters);
  const [goalDraft, setGoalDraft] = useState('');

  const { tasks } = useTasks();
  const { goals, addGoal, toggleGoal, moveGoal, deleteGoal } = useGoals(selectedQuarter);
  const isArchived = archived.includes(selectedQuarter);

  function toggleArchive() {
    const next = isArchived
      ? archived.filter((item) => item !== selectedQuarter)
      : [...archived, selectedQuarter];
    setArchived(next);
    try {
      window.localStorage.setItem(ARCHIVED_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage errors
    }
  }

  function handleAddGoal(event: FormEvent) {
    event.preventDefault();
    if (!goalDraft.trim()) return;
    addGoal(goalDraft);
    setGoalDraft('');
  }

  return (
    <section className="mx-auto flex w-full max-w-3xl flex-col gap-5">
      <div>
        <h1 className="text-xl font-semibold tracking-tight">{t('goalsView.title')}</h1>
        <p className="text-muted-foreground text-sm">{t('goalsView.description')}</p>
      </div>

      <Gate feature="goalsView">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div role="tablist" aria-label={t('goalsView.title')} className="flex gap-1">
            {quarterTabs.map((q) => (
              <button
                key={q}
                type="button"
                role="tab"
                aria-selected={selectedQuarter === q}
                onClick={() => setSelectedQuarter(q)}
                className={cn(
                  'rounded-md px-3 py-1.5 text-xs font-medium transition-colors',
                  selectedQuarter === q
                    ? 'bg-primary text-primary-foreground'
                    : 'bg-muted text-muted-foreground hover:text-foreground',
                )}
              >
                {q}
                {archived.includes(q) ? ` (${t('goalsView.archivedBadge')})` : ''}
              </button>
            ))}
          </div>
          {selectedQuarter < currentQ ? (
            <Button type="button" variant="outline" size="sm" onClick={toggleArchive}>
              {isArchived ? (
                <>
                  <ArchiveRestore aria-hidden="true" className="size-3.5" />
                  {t('goalsView.unarchiveQuarter')}
                </>
              ) : (
                <>
                  <Archive aria-hidden="true" className="size-3.5" />
                  {t('goalsView.archiveQuarter')}
                </>
              )}
            </Button>
          ) : null}
        </div>

        <form onSubmit={handleAddGoal} className="flex gap-2">
          <Input
            value={goalDraft}
            onChange={(event) => setGoalDraft(event.target.value)}
            placeholder={t('goals.addPlaceholder')}
            maxLength={GOAL_TITLE_MAX_LENGTH}
          />
          <Button type="submit" disabled={!goalDraft.trim()}>
            <Plus aria-hidden="true" className="size-4" />
            {t('goals.addButton')}
          </Button>
        </form>

        {goals.length === 0 ? (
          <p className="text-muted-foreground py-6 text-center text-sm">
            {t('goals.empty', { quarter: selectedQuarter })}
          </p>
        ) : (
          <div className="grid gap-4">
            {goals.map((goal, idx) => (
              <GoalCard
                key={goal.id}
                goal={goal}
                linkedOpenTasks={tasks.filter((task) => task.goalId === goal.id)}
                allTasks={tasks}
                isFirst={idx === 0}
                isLast={idx === goals.length - 1}
                onToggle={toggleGoal}
                onMove={moveGoal}
                onDelete={deleteGoal}
              />
            ))}
          </div>
        )}
      </Gate>
    </section>
  );
}

export default GoalsPage;
