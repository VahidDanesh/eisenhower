import { QUADRANT_IDS, todayDateKey, type QuadrantId, type Task } from '@app/shared';
import { useInfiniteQuery, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  getDocs,
  limit,
  orderBy,
  query,
  startAfter,
  where,
  type QueryDocumentSnapshot,
} from 'firebase/firestore';
import { ArrowLeft, RotateCcw, Search } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useAuth } from '@/features/auth/auth-context';
import { Gate } from '@/features/billing/gate';
import { parseTaskDoc, tasksCollection } from '@/features/tasks/tasks-query';
import { useTaskMutations } from '@/features/tasks/use-task-mutations';
import { useLabels } from '@/features/tasks/use-taxonomy';
import { getFirebaseServices } from '@/lib/firebase';
import { fuzzySearchTasks } from './search';

const PAGE_SIZE = 25;
const SEARCH_LIMIT = 500;

interface HistoryPageResult {
  tasks: Task[];
  lastDoc: QueryDocumentSnapshot | null;
}

export function HistoryPage() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const { completeTask } = useTaskMutations();
  const { labelNames } = useLabels();

  const [search, setSearch] = useState('');
  const [quadrantFilter, setQuadrantFilter] = useState<QuadrantId | 'inbox' | 'all'>('all');
  const [labelFilter, setLabelFilter] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');

  const queryKey = ['history', user?.uid ?? '__signed_out__'] as const;
  const searching = search.trim().length > 0;

  const searchQuery = useQuery<Task[]>({
    queryKey: ['historySearch', user?.uid ?? '__signed_out__'],
    enabled: Boolean(user && searching),
    staleTime: 0,
    queryFn: async () => {
      if (!user) return [];
      const { db } = getFirebaseServices();
      const snap = await getDocs(
        query(
          tasksCollection(db, user.uid),
          where('completedAt', '!=', null),
          orderBy('completedAt', 'desc'),
          limit(SEARCH_LIMIT),
        ),
      );
      const tasks: Task[] = [];
      for (const docSnap of snap.docs) {
        const parsed = parseTaskDoc(docSnap.id, docSnap.data({ serverTimestamps: 'estimate' }));
        if (parsed) tasks.push(parsed);
      }
      return tasks;
    },
  });

  const history = useInfiniteQuery<
    HistoryPageResult,
    Error,
    { pages: HistoryPageResult[]; pageParams: Array<QueryDocumentSnapshot | null> },
    typeof queryKey,
    QueryDocumentSnapshot | null
  >({
    queryKey,
    initialPageParam: null,
    // Tasks finished since the last visit, here or through the API, must show up.
    staleTime: 0,
    enabled: Boolean(user),
    queryFn: async ({ pageParam }) => {
      if (!user) return { tasks: [], lastDoc: null };
      const { db } = getFirebaseServices();
      const constraints = [
        where('completedAt', '!=', null),
        orderBy('completedAt', 'desc'),
        ...(pageParam ? [startAfter(pageParam)] : []),
        limit(PAGE_SIZE),
      ];
      const snap = await getDocs(query(tasksCollection(db, user.uid), ...constraints));
      const tasks: Task[] = [];
      for (const docSnap of snap.docs) {
        const parsed = parseTaskDoc(docSnap.id, docSnap.data({ serverTimestamps: 'estimate' }));
        if (parsed) tasks.push(parsed);
      }
      return {
        tasks,
        lastDoc: snap.docs.length === PAGE_SIZE ? snap.docs[snap.docs.length - 1] : null,
      };
    },
    getNextPageParam: (lastPage) => lastPage.lastDoc,
  });

  const allTasks = useMemo(
    () =>
      searching
        ? (searchQuery.data ?? [])
        : (history.data?.pages.flatMap((page) => page.tasks) ?? []),
    [searching, searchQuery.data, history.data],
  );

  const filteredTasks = (() => {
    const label = labelFilter.trim().replace(/^#/, '').toLowerCase();
    const base = allTasks.filter((task) => {
      if (quadrantFilter === 'inbox' && task.quadrant !== null) return false;
      if (
        quadrantFilter !== 'all' &&
        quadrantFilter !== 'inbox' &&
        task.quadrant !== quadrantFilter
      ) {
        return false;
      }
      if (label && !labelNames(task.labelIds).some((item) => item.toLowerCase().includes(label)))
        return false;
      if (task.completedAt) {
        const day = todayDateKey(task.completedAt);
        if (fromDate && day < fromDate) return false;
        if (toDate && day > toDate) return false;
      }
      return true;
    });
    return fuzzySearchTasks(base, search, labelNames);
  })();

  function handleRestore(task: Task) {
    completeTask.mutate({
      taskId: task.id,
      completed: false,
      quadrant: task.quadrant,
      completedAt: task.completedAt,
    });
    toast.success(t('matrix.restoredToast'));
    void queryClient.invalidateQueries({ queryKey });
    void queryClient.invalidateQueries({
      queryKey: ['historySearch', user?.uid ?? '__signed_out__'],
    });
  }

  return (
    <section className="mx-auto flex w-full max-w-3xl flex-col gap-5">
      <Button asChild variant="ghost" size="sm" className="self-start">
        <Link to="/">
          <ArrowLeft aria-hidden="true" className="size-4" />
          {t('settings.backToMatrix')}
        </Link>
      </Button>

      <div>
        <h1 className="text-xl font-semibold tracking-tight">{t('history.title')}</h1>
        <p className="text-muted-foreground text-sm">{t('history.description')}</p>
      </div>

      <Gate feature="unlimitedHistory">
        <div className="flex flex-col gap-3">
          <div className="relative">
            <Search
              aria-hidden="true"
              className="text-muted-foreground absolute top-1/2 left-2.5 size-4 -translate-y-1/2"
            />
            <Input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder={t('history.searchPlaceholder')}
              aria-label={t('history.searchPlaceholder')}
              className="pl-8"
            />
          </div>
          {searching ? (
            <p className="text-muted-foreground text-[11px]">{t('history.searchingCap')}</p>
          ) : null}

          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <select
              aria-label={t('history.quadrantFilter')}
              value={quadrantFilter}
              onChange={(event) =>
                setQuadrantFilter(event.target.value as QuadrantId | 'inbox' | 'all')
              }
              className="border-input bg-background h-9 rounded-md border px-2 text-xs"
            >
              <option value="all">{t('history.allQuadrants')}</option>
              {QUADRANT_IDS.map((id) => (
                <option key={id} value={id}>
                  {t(`matrix.quadrants.${id}.title`)}
                </option>
              ))}
              <option value="inbox">{t('inbox.title')}</option>
            </select>
            <Input
              value={labelFilter}
              onChange={(event) => setLabelFilter(event.target.value)}
              placeholder={t('history.labelFilter')}
              aria-label={t('history.labelFilter')}
              className="h-9 text-xs"
            />
            <Input
              type="date"
              value={fromDate}
              onChange={(event) => setFromDate(event.target.value)}
              aria-label={t('history.fromDate')}
              className="h-9 text-xs"
            />
            <Input
              type="date"
              value={toDate}
              onChange={(event) => setToDate(event.target.value)}
              aria-label={t('history.toDate')}
              className="h-9 text-xs"
            />
          </div>

          {history.isLoading ? (
            <p className="text-muted-foreground py-6 text-center text-sm">{t('matrix.loading')}</p>
          ) : filteredTasks.length === 0 ? (
            <p className="text-muted-foreground py-6 text-center text-sm">{t('history.empty')}</p>
          ) : (
            <ul className="divide-border divide-y rounded-md border">
              {filteredTasks.map((task) => (
                <li key={task.id} className="flex items-center gap-3 px-3 py-2.5">
                  <div className="min-w-0 flex-1">
                    <p className="text-muted-foreground truncate text-sm line-through">
                      {task.title}
                    </p>
                    <div className="mt-1 flex flex-wrap items-center gap-1.5">
                      <Badge variant="secondary" className="text-[10px]">
                        {task.quadrant
                          ? t(`matrix.quadrants.${task.quadrant}.title`)
                          : t('inbox.title')}
                      </Badge>
                      {task.completedAt ? (
                        <span className="text-muted-foreground text-[11px]">
                          {task.completedAt.toLocaleDateString()}
                        </span>
                      ) : null}
                      {labelNames(task.labelIds).map((label) => (
                        <Badge key={label} variant="outline" className="text-[10px]">
                          #{label}
                        </Badge>
                      ))}
                    </div>
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    aria-label={t('matrix.restoreLabel', { title: task.title })}
                    onClick={() => handleRestore(task)}
                  >
                    <RotateCcw aria-hidden="true" className="size-4" />
                  </Button>
                </li>
              ))}
            </ul>
          )}

          {!searching && history.hasNextPage ? (
            <Button
              type="button"
              variant="outline"
              disabled={history.isFetchingNextPage}
              onClick={() => void history.fetchNextPage()}
              className="self-center"
            >
              {t('history.loadMore')}
            </Button>
          ) : null}
        </div>
      </Gate>
    </section>
  );
}

export default HistoryPage;
