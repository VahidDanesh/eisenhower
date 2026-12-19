import { ArrowLeft } from 'lucide-react';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { Button } from '@/components/ui/button';
import { groupTasksByQuadrant } from '@/features/matrix/quadrants';
import { useTasks } from '@/features/tasks/use-tasks';
import { InboxPanel } from './inbox-panel';

export function InboxPage() {
  const { t } = useTranslation();
  const { tasks } = useTasks();
  const grouped = useMemo(() => groupTasksByQuadrant(tasks), [tasks]);

  return (
    <section className="mx-auto flex w-full max-w-2xl flex-col gap-5">
      <Button asChild variant="ghost" size="sm" className="self-start">
        <Link to="/">
          <ArrowLeft aria-hidden="true" className="size-4" />
          {t('settings.backToMatrix')}
        </Link>
      </Button>
      <div>
        <h1 className="text-xl font-semibold tracking-tight">{t('inbox.title')}</h1>
        <p className="text-muted-foreground text-sm">{t('inbox.description')}</p>
      </div>
      <InboxPanel tasks={tasks} grouped={grouped} />
    </section>
  );
}

export default InboxPage;
