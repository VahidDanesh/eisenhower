import { useTranslation } from 'react-i18next';
import { Link, useParams } from 'react-router';
import { Button } from '@/components/ui/button';

export function FocusPage() {
  const { t } = useTranslation();
  const { taskId = '' } = useParams();

  return (
    <section className="flex flex-col items-start gap-4">
      <div className="space-y-1.5">
        <h1 className="text-2xl font-semibold tracking-tight">{t('focus.title')}</h1>
        <p className="text-muted-foreground text-sm">{t('focus.description')}</p>
      </div>
      <p className="bg-muted text-foreground rounded-md px-3 py-1.5 font-mono text-sm">
        {t('focus.taskLabel', { taskId })}
      </p>
      <Button asChild variant="outline">
        <Link to="/">{t('focus.backToMatrix')}</Link>
      </Button>
    </section>
  );
}

export default FocusPage;
