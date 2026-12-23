import { compareRanks, todayDateKey, type Task } from '@app/shared';
import { Check, SkipForward, Timer } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useSearchParams } from 'react-router';
import { toast } from 'sonner';
import useSound from 'use-sound';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { isForToday } from '@/features/tasks/dates';
import { StepsList } from '@/features/tasks/steps-list';
import { useTaskMutations } from '@/features/tasks/use-task-mutations';
import { useTasks } from '@/features/tasks/use-tasks';
import { useSoundMuted } from '@/lib/sound';

function pickCandidates(tasks: Task[], todayKey: string, pinnedId: string | null): Task[] {
  const byRank = (a: Task, b: Task) => compareRanks(a.rank, b.rank);
  const seen = new Set<string>();
  const out: Task[] = [];
  const pushAll = (list: Task[]) => {
    for (const item of list.sort(byRank)) {
      if (!seen.has(item.id)) {
        seen.add(item.id);
        out.push(item);
      }
    }
  };
  if (pinnedId) pushAll(tasks.filter((item) => item.id === pinnedId));
  pushAll(tasks.filter((item) => isForToday(item, todayKey)));
  pushAll(tasks.filter((item) => item.quadrant === 'doFirst'));
  pushAll(tasks.filter((item) => item.quadrant === 'schedule'));
  return out;
}

export function NowPage() {
  const { t } = useTranslation();
  const [searchParams] = useSearchParams();
  const pinnedTaskId = searchParams.get('task');
  const { tasks } = useTasks();
  const { completeTask, updateTask } = useTaskMutations();
  const muted = useSoundMuted();
  const [playClear] = useSound('/sounds/clear.wav', { soundEnabled: !muted, volume: 0.25 });
  const [skippedIds, setSkippedIds] = useState<string[]>([]);

  const candidates = useMemo(
    () => pickCandidates(tasks, todayDateKey(), pinnedTaskId),
    [tasks, pinnedTaskId],
  );
  const skippedSet = useMemo(() => new Set(skippedIds), [skippedIds]);
  const current = candidates.find((item) => !skippedSet.has(item.id)) ?? null;

  function handleDone(task: Task) {
    completeTask.mutate({ taskId: task.id, completed: true, quadrant: task.quadrant });
    playClear();
    toast.success(t('matrix.completedToast'), {
      action: {
        label: t('matrix.undo'),
        onClick: () =>
          completeTask.mutate({ taskId: task.id, completed: false, quadrant: task.quadrant }),
      },
    });
  }

  if (!current) {
    return (
      <section className="mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center py-12 text-center">
        <p className="text-muted-foreground text-sm">{t('now.empty')}</p>
      </section>
    );
  }

  return (
    <section className="mx-auto flex w-full max-w-lg flex-1 flex-col items-center justify-center py-6">
      <Card className="w-full">
        <CardContent className="flex flex-col gap-6 py-8">
          <div className="space-y-2 text-center">
            <p className="text-muted-foreground text-xs font-medium tracking-wide uppercase">
              {t('now.title')}
            </p>
            <h1 className="text-2xl font-semibold tracking-tight break-words">{current.title}</h1>
          </div>

          {current.steps.length > 0 ? (
            <StepsList
              steps={current.steps}
              onChange={(steps) => updateTask.mutate({ taskId: current.id, patch: { steps } })}
            />
          ) : null}

          <div className="flex flex-col gap-2 sm:flex-row sm:justify-center">
            <Button asChild size="lg">
              <Link to={`/focus/${current.id}`} state={{ from: '/now' }}>
                <Timer aria-hidden="true" className="size-4" />
                {t('now.startFocus')}
              </Link>
            </Button>
            <Button type="button" size="lg" variant="secondary" onClick={() => handleDone(current)}>
              <Check aria-hidden="true" className="size-4" />
              {t('now.done')}
            </Button>
            <Button
              type="button"
              size="lg"
              variant="outline"
              onClick={() => setSkippedIds((prev) => [...prev, current.id])}
            >
              <SkipForward aria-hidden="true" className="size-4" />
              {t('now.notNow')}
            </Button>
          </div>
        </CardContent>
      </Card>
    </section>
  );
}

export default NowPage;
