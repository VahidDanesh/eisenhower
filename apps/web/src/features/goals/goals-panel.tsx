import { GOAL_TITLE_MAX_LENGTH, goalProgress, type Task } from '@app/shared';
import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Gate } from '@/features/billing/gate';
import { cn } from '@/lib/utils';
import { useGoals } from './use-goals';

interface GoalsPanelProps {
  tasks: Task[];
}

export function GoalsPanel({ tasks }: GoalsPanelProps) {
  const { t } = useTranslation();
  const { quarter, goals, addGoal, renameGoal, toggleGoal, moveGoal, deleteGoal } = useGoals();
  const [draft, setDraft] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState('');

  function handleAdd(event: FormEvent) {
    event.preventDefault();
    if (!draft.trim()) return;
    addGoal(draft);
    setDraft('');
  }

  function commitRename(goalId: string) {
    if (editDraft.trim()) renameGoal(goalId, editDraft);
    setEditingId(null);
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold">{t('goals.title')}</h3>
        <Badge variant="secondary" className="text-[10px]">
          {t('goals.quarterLabel', { quarter })}
        </Badge>
      </div>

      <Gate feature="quarterlyGoals">
        <form onSubmit={handleAdd} className="flex gap-2">
          <Input
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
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
            {goals.map((goal, idx) => {
              const progress = goalProgress(goal.id, tasks);
              const isEditing = editingId === goal.id;
              return (
                <li key={goal.id} className="space-y-1.5 px-2.5 py-2">
                  <div className="flex items-center gap-2">
                    <Checkbox
                      checked={Boolean(goal.completedAt)}
                      onCheckedChange={() => toggleGoal(goal)}
                      aria-label={t('goals.completeLabel', { title: goal.title })}
                    />
                    {isEditing ? (
                      <form
                        className="flex-1"
                        onSubmit={(event) => {
                          event.preventDefault();
                          commitRename(goal.id);
                        }}
                      >
                        <Input
                          autoFocus
                          value={editDraft}
                          onChange={(event) => setEditDraft(event.target.value)}
                          onBlur={() => commitRename(goal.id)}
                          maxLength={GOAL_TITLE_MAX_LENGTH}
                          className="h-7 text-xs"
                        />
                      </form>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setEditingId(goal.id);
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
                    {progress.total > 0 ? (
                      <Badge variant="outline" className="shrink-0 text-[10px] tabular-nums">
                        {t('goals.progress', { done: progress.done, total: progress.total })}
                      </Badge>
                    ) : null}
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-xs"
                      disabled={idx === 0}
                      aria-label={t('goals.moveUp')}
                      onClick={() => moveGoal(goal.id, -1)}
                    >
                      <ArrowUp aria-hidden="true" className="size-3" />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-xs"
                      disabled={idx === goals.length - 1}
                      aria-label={t('goals.moveDown')}
                      onClick={() => moveGoal(goal.id, 1)}
                    >
                      <ArrowDown aria-hidden="true" className="size-3" />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-xs"
                      aria-label={t('goals.deleteLabel', { title: goal.title })}
                      onClick={() => deleteGoal(goal.id)}
                    >
                      <Trash2 aria-hidden="true" className="size-3" />
                    </Button>
                  </div>
                  {progress.total > 0 ? (
                    <div className="bg-muted h-1 overflow-hidden rounded-full">
                      <div
                        className="bg-primary h-full transition-all"
                        style={{ width: `${progress.percent}%` }}
                      />
                    </div>
                  ) : null}
                </li>
              );
            })}
          </ul>
        )}
      </Gate>
    </div>
  );
}
