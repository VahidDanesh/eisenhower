import { TASK_TITLE_MAX_LENGTH, type QuadrantId, type Task } from '@app/shared';
import { Plus } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import type { QuadrantMeta } from './quadrants';
import { TaskRow } from './task-row';

interface QuadrantCardProps {
  meta: QuadrantMeta;
  tasks: Task[];
  onAdd: (quadrant: QuadrantId, title: string) => Promise<void>;
  onRename: (taskId: string, title: string) => Promise<void>;
}

export function QuadrantCard({ meta, tasks, onAdd, onRename }: QuadrantCardProps) {
  const { t } = useTranslation();
  const [title, setTitle] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const titleText = t(meta.titleKey);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const trimmed = title.trim();
    if (!trimmed || submitting) {
      return;
    }

    setSubmitting(true);
    try {
      await onAdd(meta.id, trimmed);
      setTitle('');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Card
      aria-labelledby={`quadrant-title-${meta.id}`}
      className={cn(
        'flex min-h-64 flex-col overflow-hidden border-t-4 pt-0',
        meta.borderAccentClass,
      )}
    >
      <CardHeader className={cn('border-border border-b py-4', meta.headerBgClass)}>
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0 space-y-0.5">
            <CardTitle className="flex items-center gap-2">
              <span
                aria-hidden="true"
                className={cn('size-2.5 shrink-0 rounded-full', meta.dotClass)}
              />
              <h2 id={`quadrant-title-${meta.id}`} className="text-base font-semibold">
                {titleText}
              </h2>
            </CardTitle>
            <CardDescription>{t(meta.subtitleKey)}</CardDescription>
          </div>
          <span className="bg-card/80 text-muted-foreground rounded-full px-2 py-0.5 text-xs font-medium tabular-nums">
            {t('matrix.taskCount', { count: tasks.length })}
          </span>
        </div>
      </CardHeader>

      <CardContent className="flex flex-1 flex-col gap-3 pt-4">
        {tasks.length === 0 ? (
          <p className="text-muted-foreground flex flex-1 items-center justify-center py-6 text-center text-sm">
            {t('matrix.empty')}
          </p>
        ) : (
          <ul className="flex flex-1 flex-col gap-0.5" aria-label={titleText}>
            {tasks.map((task) => (
              <TaskRow key={task.id} task={task} onRename={onRename} />
            ))}
          </ul>
        )}

        <form onSubmit={handleSubmit} className="mt-auto flex items-center gap-2">
          <Input
            value={title}
            maxLength={TASK_TITLE_MAX_LENGTH}
            disabled={submitting}
            placeholder={t('matrix.addPlaceholder')}
            aria-label={t('matrix.addLabel', { quadrant: titleText })}
            onChange={(event) => setTitle(event.target.value)}
            className="h-9"
          />
          <Button
            type="submit"
            size="icon"
            variant="secondary"
            disabled={submitting || !title.trim()}
            aria-label={t('matrix.addButton')}
          >
            <Plus className="size-4" />
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
