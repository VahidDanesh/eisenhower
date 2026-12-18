import { useTranslation } from 'react-i18next';

export function WaymarkLogo() {
  const { t } = useTranslation();

  return (
    <span className="inline-flex items-center gap-2 font-semibold tracking-tight">
      <svg
        aria-hidden="true"
        className="size-6 shrink-0"
        viewBox="0 0 32 32"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <rect x="2" y="2" width="12.5" height="12.5" rx="3.2" className="fill-primary" />
        <rect
          x="17.5"
          y="2"
          width="12.5"
          height="12.5"
          rx="3.2"
          className="fill-quadrant-schedule/40"
        />
        <rect
          x="2"
          y="17.5"
          width="12.5"
          height="12.5"
          rx="3.2"
          className="fill-quadrant-delegate/55"
        />
        <rect
          x="17.5"
          y="17.5"
          width="12.5"
          height="12.5"
          rx="3.2"
          className="fill-quadrant-dont-do/35"
        />
      </svg>
      <span>{t('app.name')}</span>
    </span>
  );
}
