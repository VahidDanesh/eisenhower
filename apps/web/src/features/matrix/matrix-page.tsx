import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';

export function MatrixPage() {
  const { t } = useTranslation();

  return (
    <section className="flex flex-col gap-6">
      <div className="space-y-1.5">
        <h1 className="text-2xl font-semibold tracking-tight">{t('matrix.title')}</h1>
        <p className="text-muted-foreground text-sm">{t('matrix.description')}</p>
      </div>
      <div className="flex flex-wrap gap-3">
        <Button type="button" onClick={() => toast.success(t('matrix.toastMessage'))}>
          {t('matrix.toastButton')}
        </Button>
        <Button asChild variant="outline">
          <Link to="/focus/sample-task">{t('matrix.focusLink')}</Link>
        </Button>
      </div>
    </section>
  );
}

export default MatrixPage;
