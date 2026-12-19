import type { QuadrantId, Task } from '@app/shared';
import { ChevronDown, RotateCcw } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { useCompletedTasks } from '@/features/tasks/use-completed-tasks';
import { cn } from '@/lib/utils';

interface CompletedSectionProps {
  quadrant: QuadrantId;
  onRestore: (task: Task) => void;
}

export function CompletedSection({ quadrant, onRestore }: CompletedSectionProps) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const { tasks, error } = useCompletedTasks(quadrant, open);

  return (
    <Collapsible open={open} onOpenChange={setOpen} className="border-border border-t pt-2">
      <CollapsibleTrigger asChild>
        <button
          type="button"
          className="text-muted-foreground hover:text-foreground focus-visible:ring-ring flex w-full items-center justify-between rounded-md px-1.5 py-1 text-xs font-medium outline-none focus-visible:ring-2"
        >
          <span>{t('matrix.completedSection')}</span>
          <ChevronDown
            aria-hidden="true"
            className={cn('size-3.5 transition-transform', open && 'rotate-180')}
          />
        </button>
      </CollapsibleTrigger>
      <CollapsibleContent className="pt-1.5">
        {error ? (
          <p role="alert" className="text-destructive px-1.5 py-1 text-xs">
            {t('matrix.completedLoadError')}
          </p>
        ) : tasks.length === 0 ? (
          <p className="text-muted-foreground px-1.5 py-1 text-xs">{t('matrix.completedEmpty')}</p>
        ) : (
          <ul className="space-y-1">
            {tasks.map((task) => (
              <li key={task.id} className="flex items-center justify-between gap-2 px-1.5 py-0.5">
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
                  <RotateCcw aria-hidden="true" className="size-3.5" />
                </Button>
              </li>
            ))}
          </ul>
        )}
      </CollapsibleContent>
    </Collapsible>
  );
}
