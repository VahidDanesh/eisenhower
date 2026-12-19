import { useQuery } from '@tanstack/react-query';
import {
  ArcElement,
  BarElement,
  CategoryScale,
  Chart as ChartJS,
  Legend,
  LinearScale,
  LineElement,
  PointElement,
  Tooltip,
} from 'chart.js';
import { collection, documentId, getDocs, orderBy, query, where } from 'firebase/firestore';
import { ArrowLeft } from 'lucide-react';
import { useMemo } from 'react';
import { Bar, Doughnut, Line } from 'react-chartjs-2';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useAuth } from '@/features/auth/auth-context';
import { Gate } from '@/features/billing/gate';
import { todayPlainDate } from '@/features/tasks/dates';
import { getFirebaseServices } from '@/lib/firebase';
import { buildLastNDaysKeys, summarizeInsights, type DailyStats } from './stats';

ChartJS.register(
  ArcElement,
  BarElement,
  CategoryScale,
  Legend,
  LinearScale,
  LineElement,
  PointElement,
  Tooltip,
);

const QUADRANT_COLORS = ['#7fb42e', '#3b87d6', '#f3a327', '#c41e18'];

export function InsightsPage() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const todayIso = todayPlainDate();
  const startKey = buildLastNDaysKeys(30, todayIso)[0];

  const statsQuery = useQuery<Record<string, DailyStats>>({
    queryKey: ['insights', user?.uid ?? '__signed_out__', startKey],
    enabled: Boolean(user),
    queryFn: async () => {
      if (!user) return {};
      const { db } = getFirebaseServices();
      const q = query(
        collection(db, 'users', user.uid, 'stats'),
        where(documentId(), '>=', startKey),
        orderBy(documentId(), 'asc'),
      );
      const snap = await getDocs(q);
      const byDate: Record<string, DailyStats> = {};
      for (const docSnap of snap.docs) {
        byDate[docSnap.id] = docSnap.data() as DailyStats;
      }
      return byDate;
    },
  });

  const summary = useMemo(
    () => summarizeInsights(statsQuery.data ?? {}, todayIso, 30),
    [statsQuery.data, todayIso],
  );
  const shortLabels = useMemo(() => summary.dates.map((d) => d.slice(5)), [summary.dates]);
  const last14Labels = shortLabels.slice(-14);

  return (
    <section className="mx-auto flex w-full max-w-4xl flex-col gap-5">
      <Button asChild variant="ghost" size="sm" className="self-start">
        <Link to="/">
          <ArrowLeft aria-hidden="true" className="size-4" />
          {t('settings.backToMatrix')}
        </Link>
      </Button>

      <div>
        <h1 className="text-xl font-semibold tracking-tight">{t('insights.title')}</h1>
        <p className="text-muted-foreground text-sm">{t('insights.description')}</p>
      </div>

      <Gate feature="insights">
        {statsQuery.isLoading ? (
          <p className="text-muted-foreground py-6 text-sm">{t('matrix.loading')}</p>
        ) : !summary.hasData ? (
          <p className="text-muted-foreground py-6 text-sm">{t('insights.empty')}</p>
        ) : (
          <div className="space-y-4">
            <div className="grid grid-cols-3 gap-3">
              <Card>
                <CardHeader className="pb-1">
                  <CardTitle className="text-muted-foreground text-xs font-medium">
                    {t('insights.streak')}
                  </CardTitle>
                </CardHeader>
                <CardContent className="text-2xl font-semibold tabular-nums">
                  {t('insights.streakDays', { count: summary.streak })}
                </CardContent>
              </Card>
              <Card>
                <CardHeader className="pb-1">
                  <CardTitle className="text-muted-foreground text-xs font-medium">
                    {t('insights.focusMinutes')}
                  </CardTitle>
                </CardHeader>
                <CardContent className="text-2xl font-semibold tabular-nums">
                  {t('insights.focusValue', { minutes: summary.focusMinutes })}
                </CardContent>
              </Card>
              <Card>
                <CardHeader className="pb-1">
                  <CardTitle className="text-muted-foreground text-xs font-medium">
                    {t('insights.doFirstShare')}
                  </CardTitle>
                </CardHeader>
                <CardContent className="text-2xl font-semibold tabular-nums">
                  {t('insights.shareValue', { percent: summary.doFirstShare })}
                </CardContent>
              </Card>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              <Card>
                <CardHeader>
                  <CardTitle className="text-sm">{t('insights.completionsTrend')}</CardTitle>
                </CardHeader>
                <CardContent>
                  <Line
                    data={{
                      labels: shortLabels,
                      datasets: [
                        {
                          label: t('insights.completed'),
                          data: summary.completed,
                          borderColor: '#0f766e',
                          backgroundColor: 'rgba(15, 118, 110, 0.15)',
                          tension: 0.3,
                        },
                      ],
                    }}
                    options={{ responsive: true, plugins: { legend: { display: false } } }}
                  />
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="text-sm">{t('insights.byQuadrant')}</CardTitle>
                </CardHeader>
                <CardContent className="mx-auto max-w-xs">
                  <Doughnut
                    data={{
                      labels: [
                        t('matrix.quadrants.doFirst.title'),
                        t('matrix.quadrants.schedule.title'),
                        t('matrix.quadrants.delegate.title'),
                        t('matrix.quadrants.dontDo.title'),
                      ],
                      datasets: [
                        {
                          data: [
                            summary.byQuadrant.doFirst,
                            summary.byQuadrant.schedule,
                            summary.byQuadrant.delegate,
                            summary.byQuadrant.dontDo,
                          ],
                          backgroundColor: QUADRANT_COLORS,
                        },
                      ],
                    }}
                    options={{ responsive: true }}
                  />
                </CardContent>
              </Card>
            </div>

            <Card>
              <CardHeader>
                <CardTitle className="text-sm">{t('insights.createdVsCompleted')}</CardTitle>
              </CardHeader>
              <CardContent>
                <Bar
                  data={{
                    labels: last14Labels,
                    datasets: [
                      {
                        label: t('insights.created'),
                        data: summary.created.slice(-14),
                        backgroundColor: '#94a3b8',
                      },
                      {
                        label: t('insights.completed'),
                        data: summary.completed.slice(-14),
                        backgroundColor: '#0f766e',
                      },
                    ],
                  }}
                  options={{ responsive: true }}
                />
              </CardContent>
            </Card>
          </div>
        )}
      </Gate>
    </section>
  );
}

export default InsightsPage;
