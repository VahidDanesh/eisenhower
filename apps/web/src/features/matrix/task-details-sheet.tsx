import {
  TASK_DESCRIPTION_MAX_LENGTH,
  TASK_STEPS_MAX,
  TASK_TITLE_MAX_LENGTH,
  plainDateSchema,
  taskStepSchema,
  taskTitleSchema,
  type Task,
  type UpdateTaskInput,
} from '@app/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { Trash2, X } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { z } from 'zod';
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
import { LabelMultiPicker, StatusSelect } from '@/features/tasks/taxonomy-pickers';
import { StepsList } from '@/features/tasks/steps-list';
import { useLabels, useStatuses } from '@/features/tasks/use-taxonomy';
import { useTaskNotes } from '@/features/tasks/use-task-notes';
import { cn } from '@/lib/utils';

const detailsSchema = z.object({
  title: taskTitleSchema,
  description: z.string().max(TASK_DESCRIPTION_MAX_LENGTH),
  dueDate: plainDateSchema.nullable(),
  goalId: z.string().nullable(),
  statusId: z.string().nullable(),
  labelIds: z.array(z.string()),
  steps: z.array(taskStepSchema).max(TASK_STEPS_MAX),
});

type DetailsForm = z.infer<typeof detailsSchema>;

interface TaskDetailsBodyProps {
  task: Task;
  onSave: (taskId: string, patch: UpdateTaskInput) => void;
  onClose: () => void;
}

function TaskDetailsBody({ task, onSave, onClose }: TaskDetailsBodyProps) {
  const { t } = useTranslation();
  const [tab, setTab] = useState<'edit' | 'preview'>('edit');
  const [noteDraft, setNoteDraft] = useState('');
  const { notes, addNote, deleteNote } = useTaskNotes(task.id);
  const { goals } = useGoals();
  const { labels } = useLabels();
  const { statuses } = useStatuses();

  const form = useForm<DetailsForm>({
    resolver: zodResolver(detailsSchema),
    defaultValues: {
      title: task.title,
      description: task.description,
      dueDate: task.dueDate,
      goalId: task.goalId,
      statusId: task.statusId,
      labelIds: task.labelIds,
      steps: task.steps,
    },
  });

  const descriptionValue = useWatch({ control: form.control, name: 'description' }) ?? '';
  const dueDateValue = useWatch({ control: form.control, name: 'dueDate' }) ?? null;
  const goalIdValue = useWatch({ control: form.control, name: 'goalId' }) ?? '';
  const statusIdValue = useWatch({ control: form.control, name: 'statusId' }) ?? null;
  const labelIdsValue = useWatch({ control: form.control, name: 'labelIds' }) ?? [];
  const stepsValue = useWatch({ control: form.control, name: 'steps' }) ?? [];

  function handleSubmit(values: DetailsForm) {
    onSave(task.id, {
      title: values.title,
      description: values.description,
      dueDate: values.dueDate,
      goalId: values.goalId || null,
      statusId: values.statusId || null,
      labelIds: values.labelIds,
      steps: values.steps,
    });
    toast.success(t('details.savedToast'));
    onClose();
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
        <form
          onSubmit={(event) => void form.handleSubmit(handleSubmit)(event)}
          className="space-y-4"
        >
          <div className="space-y-1.5">
            <Label htmlFor="detail-title">{t('details.titleLabel')}</Label>
            <Input
              id="detail-title"
              maxLength={TASK_TITLE_MAX_LENGTH}
              {...form.register('title')}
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
                maxLength={TASK_DESCRIPTION_MAX_LENGTH}
                placeholder={t('details.descriptionPlaceholder')}
                {...form.register('description')}
              />
            ) : (
              <div
                className="border-input bg-muted/30 min-h-28 rounded-md border p-3 text-sm [&_a]:underline [&_code]:bg-muted [&_code]:rounded [&_code]:px-1 [&_li]:ml-4 [&_li]:list-disc [&_p+p]:mt-2 [&_strong]:font-semibold"
                dangerouslySetInnerHTML={{
                  __html: renderSafeMarkdown(descriptionValue || ''),
                }}
              />
            )}
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <Label>{t('details.dueDateLabel')}</Label>
              {dueDateValue ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="xs"
                  onClick={() => form.setValue('dueDate', null, { shouldDirty: true })}
                >
                  <X aria-hidden="true" className="size-3" />
                  {t('details.clearDate')}
                </Button>
              ) : null}
            </div>
            <Calendar
              mode="single"
              selected={dueDateValue ? plainDateToDate(dueDateValue) : undefined}
              onSelect={(date) =>
                form.setValue('dueDate', date ? dateToPlainDate(date) : null, {
                  shouldDirty: true,
                })
              }
              className="rounded-md border"
            />
          </div>

          {goals.length > 0 ? (
            <div className="space-y-1.5">
              <Label htmlFor="detail-goal">{t('goals.goalFieldLabel')}</Label>
              <select
                id="detail-goal"
                value={goalIdValue}
                onChange={(event) =>
                  form.setValue('goalId', event.target.value || null, { shouldDirty: true })
                }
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
            value={statusIdValue}
            statuses={statuses}
            onChange={(next) => form.setValue('statusId', next, { shouldDirty: true })}
          />
          <LabelMultiPicker
            selectedIds={labelIdsValue}
            labels={labels}
            onChange={(next) => form.setValue('labelIds', next, { shouldDirty: true })}
          />

          <div className="space-y-1.5">
            <Label>{t('steps.heading')}</Label>
            <StepsList
              steps={stepsValue}
              editable
              onChange={(next) => form.setValue('steps', next, { shouldDirty: true })}
            />
          </div>

          <Button type="submit" className="w-full">
            {t('details.saveButton')}
          </Button>
        </form>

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
      <SheetContent side="right" className="flex w-full flex-col overflow-y-auto sm:max-w-md">
        <SheetHeader>
          <SheetTitle>{t('details.title')}</SheetTitle>
          <SheetDescription>{t('details.description')}</SheetDescription>
        </SheetHeader>
        {task ? (
          <TaskDetailsBody
            key={task.id}
            task={task}
            onSave={onSave}
            onClose={() => onOpenChange(false)}
          />
        ) : null}
      </SheetContent>
    </Sheet>
  );
}
