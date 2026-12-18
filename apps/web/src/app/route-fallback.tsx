import { useTranslation } from 'react-i18next';

export function RouteFallback() {
  const { t } = useTranslation();

  return (
    <p role="status" className="text-muted-foreground text-sm">
      {t('app.loading')}
    </p>
  );
}
