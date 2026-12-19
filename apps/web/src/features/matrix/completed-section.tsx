import type { QuadrantId, Task } from '@app/shared';
import { RotateCcw } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { useCompletedTasks } from '@/features/tasks/use-completed-tasks';

interface CompletedSectionProps {
  quadrant: QuadrantId;
  onRestore: (task: Task) => void;
}

export function CompletedSection({ quadrant, onRestore }: CompletedSectionProps) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const { tasks, count, error } = useCompletedTasks(quadrant, open);

  if (!open && count === 0) {
    return null;
  }

  const label = open
    ? t('matrix.hideCompleted')
    : count !== null
      ? t('matrix.showCompletedCount', { count })
      : t('matrix.showCompleted');

  return (
    <Collapsible open={open} onOpenChange={setOpen} className="border-border shrink-0 border-t">
      <CollapsibleContent className="max-h-40 overflow-y-auto px-3 pt-2">
        {error ? (
          <p role="alert" className="text-destructive py-1 text-xs">
            {t('matrix.completedLoadError')}
          </p>
        ) : tasks.length === 0 ? (
          <p className="text-muted-foreground py-1 text-xs">{t('matrix.completedEmpty')}</p>
        ) : (
          <ul className="divide-border/60 divide-y">
            {tasks.map((task) => (
              <li key={task.id} className="flex items-center justify-between gap-2 py-1.5">
                <span className="text-muted-foreground min-w-0 flex-1 truncate text-xs line-through">
                  {task.title}
                </span>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-xs"
                  aria-label={t('matrix.restoreLabel', { title: task.title })}
                  onClick={() => onRestore(task)}
                >
                  <RotateCcw aria-hidden="true" className="size-3" />
                </Button>
              </li>
            ))}
          </ul>
        )}
      </CollapsibleContent>
      <div className="flex justify-center px-3 py-2">
        <CollapsibleTrigger asChild>
          <button
            type="button"
            className="bg-card border-border text-muted-foreground hover:bg-accent hover:text-foreground focus-visible:ring-ring rounded-full border px-4 py-1 text-[11px] font-medium transition-colors outline-none focus-visible:ring-2"
          >
            {label}
          </button>
        </CollapsibleTrigger>
      </div>
    </Collapsible>
  );
}
