import { GOAL_TITLE_MAX_LENGTH, type Goal, type Task } from '@app/shared';
import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Gate } from '@/features/billing/gate';
import { cn } from '@/lib/utils';
import { useGoals, useGoalProgressState } from './use-goals';

export function GoalActionButtons({
  goal,
  isFirst,
  isLast,
  onMove,
  onDelete,
}: {
  goal: Goal;
  isFirst: boolean;
  isLast: boolean;
  onMove: (id: string, dir: -1 | 1) => void;
  onDelete: (id: string) => void;
}) {
  const { t } = useTranslation();
  return (
    <>
      <Button
        type="button"
        variant="ghost"
        size="icon-xs"
        disabled={isFirst}
        aria-label={t('goals.moveUp')}
        onClick={() => onMove(goal.id, -1)}
      >
        <ArrowUp aria-hidden="true" className="size-3" />
      </Button>
      <Button
        type="button"
        variant="ghost"
        size="icon-xs"
        disabled={isLast}
        aria-label={t('goals.moveDown')}
        onClick={() => onMove(goal.id, 1)}
      >
        <ArrowDown aria-hidden="true" className="size-3" />
      </Button>
      <Button
        type="button"
        variant="ghost"
        size="icon-xs"
        aria-label={t('goals.deleteLabel', { title: goal.title })}
        onClick={() => onDelete(goal.id)}
      >
        <Trash2 aria-hidden="true" className="size-3" />
      </Button>
    </>
  );
}

function GoalRow({
  goal,
  openCount,
  isFirst,
  isLast,
  onToggle,
  onRename,
  onMove,
  onDelete,
}: {
  goal: Goal;
  openCount: number;
  isFirst: boolean;
  isLast: boolean;
  onToggle: (g: Goal) => void;
  onRename: (id: string, t: string) => void;
  onMove: (id: string, dir: -1 | 1) => void;
  onDelete: (id: string) => void;
}) {
  const { t } = useTranslation();
  const [editing, setEditing] = useState(false);
  const [editDraft, setEditDraft] = useState(goal.title);
  const p = useGoalProgressState(goal.id, openCount);
  const commit = () => {
    if (editDraft.trim()) onRename(goal.id, editDraft);
    setEditing(false);
  };

  return (
    <li className="space-y-1.5 px-2.5 py-2">
      <div className="flex items-center gap-2">
        <Checkbox
          checked={Boolean(goal.completedAt)}
          onCheckedChange={() => onToggle(goal)}
          aria-label={t('goals.completeLabel', { title: goal.title })}
        />
        {editing ? (
          <form
            className="flex-1"
            onSubmit={(e) => {
              e.preventDefault();
              commit();
            }}
          >
            <Input
              autoFocus
              value={editDraft}
              onChange={(e) => setEditDraft(e.target.value)}
              onBlur={commit}
              maxLength={GOAL_TITLE_MAX_LENGTH}
              className="h-7 text-xs"
            />
          </form>
        ) : (
          <button
            type="button"
            onClick={() => {
              setEditing(true);
              setEditDraft(goal.title);
            }}
            className={cn(
              'min-w-0 flex-1 truncate text-left text-xs font-medium',
              goal.completedAt && 'text-muted-foreground line-through',
            )}
          >
            {goal.title}
          </button>
        )}
        {p.total > 0 ? (
          <Badge variant="outline" className="shrink-0 text-[10px] tabular-nums">
            {t('goals.progress', { done: p.done, total: p.total })}
          </Badge>
        ) : null}
        <GoalActionButtons
          goal={goal}
          isFirst={isFirst}
          isLast={isLast}
          onMove={onMove}
          onDelete={onDelete}
        />
      </div>
      {p.total > 0 ? (
        <div className="bg-muted h-1 overflow-hidden rounded-full">
          <div className="bg-primary h-full transition-all" style={{ width: `${p.percent}%` }} />
        </div>
      ) : null}
    </li>
  );
}

export function GoalsPanel({ tasks }: { tasks: Task[] }) {
  const { t } = useTranslation();
  const { quarter, goals, addGoal, renameGoal, toggleGoal, moveGoal, deleteGoal } = useGoals();
  const [draft, setDraft] = useState('');
  const onAdd = (e: FormEvent) => {
    e.preventDefault();
    if (draft.trim()) {
      addGoal(draft);
      setDraft('');
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold">{t('goals.title')}</h3>
        <Badge variant="secondary" className="text-[10px]">
          {t('goals.quarterLabel', { quarter })}
        </Badge>
      </div>
      <Gate feature="quarterlyGoals">
        <form onSubmit={onAdd} className="flex gap-2">
          <Input
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder={t('goals.addPlaceholder')}
            aria-label={t('goals.addPlaceholder')}
            maxLength={GOAL_TITLE_MAX_LENGTH}
            className="h-8 text-xs"
          />
          <Button
            type="submit"
            size="icon-sm"
            disabled={!draft.trim()}
            aria-label={t('goals.addButton')}
          >
            <Plus aria-hidden="true" className="size-3.5" />
          </Button>
        </form>
        {goals.length === 0 ? (
          <p className="text-muted-foreground py-2 text-xs">{t('goals.empty', { quarter })}</p>
        ) : (
          <ul className="divide-border divide-y rounded-md border">
            {goals.map((goal, idx) => (
              <GoalRow
                key={goal.id}
                goal={goal}
                openCount={tasks.filter((tk) => tk.goalId === goal.id).length}
                isFirst={idx === 0}
                isLast={idx === goals.length - 1}
                onToggle={toggleGoal}
                onRename={renameGoal}
                onMove={moveGoal}
                onDelete={deleteGoal}
              />
            ))}
          </ul>
        )}
      </Gate>
    </div>
  );
}
