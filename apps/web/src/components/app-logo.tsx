import { useTranslation } from 'react-i18next';

export function AppLogo() {
  const { t } = useTranslation();

  return (
    <span className="font-heading text-foreground inline-flex items-center text-[15px] font-bold tracking-[0.06em] uppercase">
      {t('app.name')}
    </span>
  );
}
