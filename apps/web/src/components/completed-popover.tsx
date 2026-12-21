import { BarChart2, Lock } from 'lucide-react';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { useEntitlement } from '@/features/billing/use-entitlements';
import { summarizeBrief } from '@/features/insights/stats';
import { useStats } from '@/features/insights/use-stats';
import { todayPlainDate } from '@/features/tasks/dates';

export function CompletedPopover() {
  const { t } = useTranslation();
  const canInsights = useEntitlement('insights');
  const { data } = useStats();
  const todayIso = todayPlainDate();
  const brief = useMemo(() => summarizeBrief(data ?? {}, todayIso), [data, todayIso]);
  const dateLabel = new Intl.DateTimeFormat(undefined, {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  }).format(new Date());

  const rows = [
    ['brief.today', 'brief.sinceMidnight', brief.today],
    ['brief.week', 'brief.sinceMonday', brief.week],
    ['brief.month', 'brief.sinceFirst', brief.month],
  ] as const;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          className="bg-card border-border hover:bg-accent data-[state=open]:bg-primary data-[state=open]:text-primary-foreground data-[state=open]:border-primary focus-visible:ring-ring group inline-flex h-10 min-w-10 shrink-0 items-center justify-center gap-1.5 rounded-full border px-2.5 text-xs font-medium transition-colors outline-none focus-visible:ring-2 md:h-8 md:min-w-0"
        >
          <BarChart2 aria-hidden="true" className="size-3.5 opacity-80" />
          <span className="bg-muted text-foreground group-data-[state=open]:bg-primary-foreground/20 group-data-[state=open]:text-primary-foreground rounded-full px-1.5 py-0.5 text-[11px] font-semibold tabular-nums">
            {brief.today}
          </span>
          <span className="hidden sm:inline">{t('brief.pillLabel')}</span>
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" sideOffset={8} className="w-72 rounded-xl p-3">
        <div className="mb-2.5 flex items-baseline justify-between gap-2">
          <span className="text-primary text-[11px] font-semibold tracking-wider uppercase">
            {t('brief.title')}
          </span>
          <span className="text-muted-foreground text-[11px] italic">{dateLabel}</span>
        </div>
        <div className="border-border divide-border divide-y rounded-lg border">
          {rows.map(([labelKey, subKey, count]) => (
            <div key={labelKey} className="flex items-center justify-between px-3 py-2.5">
              <div>
                <p className="text-sm leading-tight font-medium">{t(labelKey)}</p>
                <p className="text-muted-foreground text-[11px] italic">{t(subKey)}</p>
              </div>
              <span className="text-lg font-bold tabular-nums">{count}</span>
            </div>
          ))}
        </div>
        <Link
          to="/insights"
          className="border-border text-primary hover:bg-accent mt-2.5 flex items-center justify-between rounded-lg border px-3 py-2 text-xs font-medium transition-colors"
        >
          <span>{t('brief.viewFull')}</span>
          {!canInsights ? <Lock aria-hidden="true" className="size-3.5 opacity-70" /> : null}
        </Link>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
