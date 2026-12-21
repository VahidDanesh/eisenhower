import {
  TASK_DESCRIPTION_MAX_LENGTH,
  TASK_TITLE_MAX_LENGTH,
  type Task,
  type UpdateTaskInput,
} from '@app/shared';
import { Trash2, X } from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Calendar } from '@/components/ui/calendar';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import { Textarea } from '@/components/ui/textarea';
import { Gate } from '@/features/billing/gate';
import { useGoals } from '@/features/goals/use-goals';
import { dateToPlainDate, plainDateToDate } from '@/features/tasks/dates';
import { renderSafeMarkdown } from '@/features/tasks/markdown';
import { StepsList } from '@/features/tasks/steps-list';
import { LabelMultiPicker, StatusSelect } from '@/features/tasks/taxonomy-pickers';
import { useTaskNotes } from '@/features/tasks/use-task-notes';
import { useLabels, useStatuses } from '@/features/tasks/use-taxonomy';
import { cn } from '@/lib/utils';

interface TaskDetailsBodyProps {
  task: Task;
  onSave: (taskId: string, patch: UpdateTaskInput) => void;
}

function TaskDetailsBody({ task, onSave }: TaskDetailsBodyProps) {
  const { t } = useTranslation();
  const [tab, setTab] = useState<'edit' | 'preview'>('edit');
  const [noteDraft, setNoteDraft] = useState('');
  const [title, setTitle] = useState(task.title);
  const [description, setDescription] = useState(task.description);
  const [dueDate, setDueDate] = useState(task.dueDate);
  const [goalId, setGoalId] = useState(task.goalId ?? '');
  const [statusId, setStatusId] = useState(task.statusId);
  const [labelIds, setLabelIds] = useState(task.labelIds);
  const [steps, setSteps] = useState(task.steps);
  const [remindAt, setRemindAt] = useState<Date | null>(task.remindAt);
  const { notes, addNote, deleteNote } = useTaskNotes(task.id);
  const { goals } = useGoals();
  const { labels } = useLabels();
  const { statuses } = useStatuses();
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  function saveTextDebounced(patch: UpdateTaskInput) {
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => onSave(task.id, patch), 400);
  }

  function flushTitle(next: string) {
    if (timerRef.current) clearTimeout(timerRef.current);
    const trimmed = next.trim();
    if (trimmed && trimmed !== task.title) onSave(task.id, { title: trimmed });
  }

  function flushDescription(next: string) {
    if (timerRef.current) clearTimeout(timerRef.current);
    if (next !== task.description) onSave(task.id, { description: next });
  }

  function setReminder(next: Date | null) {
    setRemindAt(next);
    onSave(task.id, { remindAt: next, remindedAt: null });
  }

  function quickReminder(kind: 'hour' | 'evening' | 'tomorrow'): Date {
    const now = new Date();
    if (kind === 'hour') return new Date(now.getTime() + 60 * 60 * 1000);
    const target = new Date(now);
    if (kind === 'evening') {
      target.setHours(18, 0, 0, 0);
      if (target.getTime() <= now.getTime()) target.setDate(target.getDate() + 1);
      return target;
    }
    target.setDate(target.getDate() + 1);
    target.setHours(9, 0, 0, 0);
    return target;
  }

  function toLocalInputValue(date: Date): string {
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
  }

  function handleAddNote(event: FormEvent) {
    event.preventDefault();
    const trimmed = noteDraft.trim();
    if (!trimmed) return;
    addNote(trimmed);
    setNoteDraft('');
  }

  return (
    <div className="flex flex-1 flex-col gap-5 px-4 pb-6">
      <Gate feature="taskDetails">
        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="detail-title">{t('details.titleLabel')}</Label>
            <Input
              id="detail-title"
              value={title}
              maxLength={TASK_TITLE_MAX_LENGTH}
              onChange={(event) => {
                const next = event.target.value;
                setTitle(next);
                if (next.trim()) saveTextDebounced({ title: next.trim() });
              }}
              onBlur={() => flushTitle(title)}
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <Label htmlFor="detail-desc">{t('details.descriptionLabel')}</Label>
              <div role="tablist" aria-label={t('details.modeLabel')} className="flex gap-1">
                {(['edit', 'preview'] as const).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    role="tab"
                    aria-selected={tab === mode}
                    onClick={() => setTab(mode)}
                    className={cn(
                      'rounded px-2 py-0.5 text-xs font-medium',
                      tab === mode
                        ? 'bg-primary text-primary-foreground'
                        : 'text-muted-foreground hover:bg-muted',
                    )}
                  >
                    {t(mode === 'edit' ? 'details.editTab' : 'details.previewTab')}
                  </button>
                ))}
              </div>
            </div>
            {tab === 'edit' ? (
              <Textarea
                id="detail-desc"
                rows={5}
                value={description}
                maxLength={TASK_DESCRIPTION_MAX_LENGTH}
                placeholder={t('details.descriptionPlaceholder')}
                onChange={(event) => {
                  const next = event.target.value;
                  setDescription(next);
                  saveTextDebounced({ description: next });
                }}
                onBlur={() => flushDescription(description)}
              />
            ) : (
              <div
                className="border-input bg-muted/30 min-h-28 rounded-md border p-3 text-sm [&_a]:underline [&_code]:bg-muted [&_code]:rounded [&_code]:px-1 [&_li]:ml-4 [&_li]:list-disc [&_p+p]:mt-2 [&_strong]:font-semibold"
                dangerouslySetInnerHTML={{
                  __html: renderSafeMarkdown(description || ''),
                }}
              />
            )}
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <Label>{t('details.dueDateLabel')}</Label>
              {dueDate ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="xs"
                  onClick={() => {
                    setDueDate(null);
                    onSave(task.id, { dueDate: null });
                  }}
                >
                  <X aria-hidden="true" className="size-3" />
                  {t('details.clearDate')}
                </Button>
              ) : null}
            </div>
            <Calendar
              mode="single"
              weekStartsOn={1}
              defaultMonth={task.dueDate ? plainDateToDate(task.dueDate) : undefined}
              selected={dueDate ? plainDateToDate(dueDate) : undefined}
              onSelect={(date) => {
                const next = date ? dateToPlainDate(date) : null;
                setDueDate(next);
                onSave(task.id, { dueDate: next });
              }}
              className="rounded-md border"
            />
          </div>

          {goals.length > 0 ? (
            <div className="space-y-1.5">
              <Label htmlFor="detail-goal">{t('goals.goalFieldLabel')}</Label>
              <select
                id="detail-goal"
                value={goalId}
                onChange={(event) => {
                  const next = event.target.value;
                  setGoalId(next);
                  onSave(task.id, { goalId: next || null });
                }}
                className="border-input bg-background h-9 w-full rounded-md border px-2 text-sm"
              >
                <option value="">{t('goals.noGoal')}</option>
                {goals.map((goal) => (
                  <option key={goal.id} value={goal.id}>
                    {goal.title}
                  </option>
                ))}
              </select>
            </div>
          ) : null}

          <StatusSelect
            id="detail-status"
            value={statusId}
            statuses={statuses}
            onChange={(next) => {
              setStatusId(next);
              onSave(task.id, { statusId: next || null });
            }}
          />
          <LabelMultiPicker
            selectedIds={labelIds}
            labels={labels}
            onChange={(next) => {
              setLabelIds(next);
              onSave(task.id, { labelIds: next });
            }}
          />

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <Label htmlFor="detail-remind">{t('reminders.fieldLabel')}</Label>
              {remindAt ? (
                <Button type="button" variant="ghost" size="xs" onClick={() => setReminder(null)}>
                  <X aria-hidden="true" className="size-3" />
                  {t('details.clearDate')}
                </Button>
              ) : null}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  ['hour', 'reminders.inOneHour'],
                  ['evening', 'reminders.thisEvening'],
                  ['tomorrow', 'reminders.tomorrowMorning'],
                ] as const
              ).map(([kind, labelKey]) => (
                <Button
                  key={kind}
                  type="button"
                  size="xs"
                  variant="outline"
                  onClick={() => setReminder(quickReminder(kind))}
                >
                  {t(labelKey)}
                </Button>
              ))}
            </div>
            <Input
              id="detail-remind"
              type="datetime-local"
              value={remindAt ? toLocalInputValue(remindAt) : ''}
              onChange={(event) => {
                const raw = event.target.value;
                setReminder(raw ? new Date(raw) : null);
              }}
              className="h-8 text-xs"
            />
            <p className="text-muted-foreground text-[11px]">{t('reminders.gentleHint')}</p>
          </div>

          <div className="space-y-1.5">
            <Label>{t('steps.heading')}</Label>
            <StepsList
              steps={steps}
              editable
              onChange={(next) => {
                setSteps(next);
                onSave(task.id, { steps: next });
              }}
            />
          </div>
        </div>

        <div className="border-border space-y-3 border-t pt-4">
          <h3 className="text-sm font-medium">{t('details.notesHeading')}</h3>
          {notes.length === 0 ? (
            <p className="text-muted-foreground text-xs">{t('details.notesEmpty')}</p>
          ) : (
            <ul className="space-y-2">
              {notes.map((note) => (
                <li
                  key={note.id}
                  className="bg-muted/40 flex items-start justify-between gap-2 rounded-md px-3 py-2 text-xs"
                >
                  <p className="min-w-0 flex-1 whitespace-pre-wrap">{note.body}</p>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-xs"
                    aria-label={t('details.deleteNote')}
                    onClick={() => void deleteNote(note.id)}
                  >
                    <Trash2 aria-hidden="true" className="size-3" />
                  </Button>
                </li>
              ))}
            </ul>
          )}
          <form onSubmit={handleAddNote} className="flex gap-2">
            <Input
              value={noteDraft}
              onChange={(event) => setNoteDraft(event.target.value)}
              placeholder={t('details.notePlaceholder')}
              aria-label={t('details.notePlaceholder')}
              maxLength={5000}
              className="h-8 text-xs"
            />
            <Button type="submit" size="sm" variant="secondary" disabled={!noteDraft.trim()}>
              {t('details.addNote')}
            </Button>
          </form>
        </div>
      </Gate>
    </div>
  );
}

interface TaskDetailsSheetProps {
  task: Task | null;
  onOpenChange: (open: boolean) => void;
  onSave: (taskId: string, patch: UpdateTaskInput) => void;
}

export function TaskDetailsSheet({ task, onOpenChange, onSave }: TaskDetailsSheetProps) {
  const { t } = useTranslation();

  return (
    <Sheet open={Boolean(task)} onOpenChange={onOpenChange}>
      <SheetContent
        side="right"
        onOpenAutoFocus={(event) => {
          if (typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches) {
            event.preventDefault();
          }
        }}
        className="flex w-full flex-col overflow-y-auto sm:max-w-md"
      >
        <SheetHeader>
          <SheetTitle>{t('details.title')}</SheetTitle>
          <SheetDescription>{t('details.description')}</SheetDescription>
        </SheetHeader>
        {task ? <TaskDetailsBody key={task.id} task={task} onSave={onSave} /> : null}
      </SheetContent>
    </Sheet>
  );
}
