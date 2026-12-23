import 'temporal-polyfill/global';
import type { Task } from '@app/shared';
import { useQuery } from '@tanstack/react-query';
import { createViewList, createViewMonthGrid, createViewWeek } from '@schedule-x/calendar';
import { createDragAndDropPlugin } from '@schedule-x/drag-and-drop';
import { createEventsServicePlugin } from '@schedule-x/events-service';
import { ScheduleXCalendar, useCalendarApp } from '@schedule-x/react';
import '@schedule-x/theme-default/dist/index.css';
import { lazy, Suspense, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { useTheme } from '@/components/theme-context';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { useAuth } from '@/features/auth/auth-context';
import { Gate } from '@/features/billing/gate';
import { useEntitlement } from '@/features/billing/use-entitlements';
import { groupTasksByQuadrant, nextRankForQuadrant } from '@/features/matrix/quadrants';
import { useTaskMutations } from '@/features/tasks/use-task-mutations';
import { useTasks } from '@/features/tasks/use-tasks';
import { apiUrl } from '@/lib/api';
import { readFirebaseConfig } from '@/lib/firebase';
import {
  EXTERNAL_EVENT_PREFIX,
  eventStartToPlainDate,
  mapExternalEvents,
  tasksToCalendarEvents,
  type ExternalEventDto,
} from './calendar-events';

const TaskDetailsSheet = lazy(() =>
  import('@/features/matrix/task-details-sheet').then((m) => ({ default: m.TaskDetailsSheet })),
);

const CALENDARS = {
  doFirst: {
    colorName: 'doFirst',
    lightColors: { main: '#7fb42e', container: '#f2f8e8', onContainer: '#365314' },
    darkColors: { main: '#6b9a24', container: '#263118', onContainer: '#d9f99d' },
  },
  schedule: {
    colorName: 'schedule',
    lightColors: { main: '#2b70b8', container: '#ebf3fc', onContainer: '#1e4f85' },
    darkColors: { main: '#3174b9', container: '#1a2838', onContainer: '#dbeafe' },
  },
  delegate: {
    colorName: 'delegate',
    lightColors: { main: '#f3a327', container: '#fef5e5', onContainer: '#78350f' },
    darkColors: { main: '#cf8718', container: '#362815', onContainer: '#fef3c7' },
  },
  dontDo: {
    colorName: 'dontDo',
    lightColors: { main: '#c41e18', container: '#fceae9', onContainer: '#991b1b' },
    darkColors: { main: '#ad2621', container: '#341b1a', onContainer: '#fee2e2' },
  },
  inbox: {
    colorName: 'inbox',
    lightColors: { main: '#64748b', container: '#f1f5f9', onContainer: '#334155' },
    darkColors: { main: '#94a3b8', container: '#1e293b', onContainer: '#cbd5e1' },
  },
  external: {
    colorName: 'external',
    lightColors: { main: '#9ca3af', container: '#f3f4f6', onContainer: '#4b5563' },
    darkColors: { main: '#6b7280', container: '#27272a', onContainer: '#d4d4d8' },
  },
};

function CalendarView() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const { theme } = useTheme();
  const darkAllowed = useEntitlement('darkMode');
  const isDark =
    darkAllowed &&
    (theme === 'dark' ||
      (theme === 'system' &&
        typeof window !== 'undefined' &&
        window.matchMedia('(prefers-color-scheme: dark)').matches));
  const { tasks } = useTasks();
  const { createTask, updateTask } = useTaskMutations();
  const [openedTask, setSelectedTask] = useState<Task | null>(null);
  const selectedTask = tasks.find((task) => task.id === openedTask?.id) ?? openedTask;
  const [selectedExt, setSelectedExt] = useState<ExternalEventDto | null>(null);
  const [failedExtData, setFailedExtData] = useState<unknown>(null);
  const [quickAddDate, setQuickAddDate] = useState<string | null>(null);
  const [quickTitle, setQuickTitle] = useState('');
  const tasksRef = useRef(tasks);
  const extByIdRef = useRef<Map<string, ExternalEventDto>>(new Map());
  const base = apiUrl();

  const extQuery = useQuery<{ events: ExternalEventDto[]; failed: boolean }>({
    queryKey: ['externalCalendar', user?.uid ?? '__signed_out__'],
    enabled: Boolean(user && base && readFirebaseConfig().apiKey),
    staleTime: 5 * 60 * 1000,
    queryFn: async () => {
      const idToken = await user!.getIdToken();
      const from = new Date(Date.now() - 45 * 86_400_000).toISOString();
      const to = new Date(Date.now() + 75 * 86_400_000).toISOString();
      const res = await fetch(
        `${base}/v1/calendar/external?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`,
        { headers: { Authorization: `Bearer ${idToken}` } },
      );
      if (!res.ok) throw new Error('External calendar fetch failed');
      return (await res.json()) as { events: ExternalEventDto[]; failed: boolean };
    },
  });

  const extData = extQuery.data;
  const extRenderFailed = Boolean(extData && failedExtData === extData);
  const eventsService = useMemo(() => createEventsServicePlugin(), []);
  const dndPlugin = useMemo(() => createDragAndDropPlugin(), []);
  const taskEvents = useMemo(() => tasksToCalendarEvents(tasks), [tasks]);
  const mappedExt = useMemo(() => mapExternalEvents(extData?.events ?? []), [extData]);

  useEffect(() => {
    tasksRef.current = tasks;
  }, [tasks]);
  useEffect(() => {
    extByIdRef.current = mappedExt.byId;
  }, [mappedExt]);

  const defaultView = useMemo(
    () =>
      typeof window !== 'undefined' && window.matchMedia('(min-width: 768px)').matches
        ? 'month-grid'
        : undefined,
    [],
  );

  const calendar = useCalendarApp({
    views: [createViewMonthGrid(), createViewWeek(), createViewList()],
    defaultView,
    calendars: CALENDARS,
    events: [],
    isDark,
    plugins: [eventsService, dndPlugin],
    callbacks: {
      onEventUpdate: (updated) => {
        if (String(updated.id).startsWith(EXTERNAL_EVENT_PREFIX)) return;
        const dueDate = eventStartToPlainDate(updated.start);
        updateTask.mutate({ taskId: String(updated.id), patch: { dueDate } });
      },
      onEventClick: (event) => {
        const id = String(event.id);
        if (id.startsWith(EXTERNAL_EVENT_PREFIX)) {
          const found = extByIdRef.current.get(id);
          if (found) setSelectedExt(found);
          return;
        }
        const found = tasksRef.current.find((tk) => tk.id === id);
        if (found) setSelectedTask(found);
      },
      onClickDate: (date) => {
        setQuickTitle('');
        setQuickAddDate(date.toString());
      },
    },
  });

  useEffect(() => {
    if (!mappedExt.events.length) {
      eventsService.set(taskEvents);
      return;
    }
    try {
      eventsService.set([...taskEvents, ...mappedExt.events]);
    } catch {
      eventsService.set(taskEvents);
      queueMicrotask(() => setFailedExtData(extData));
    }
  }, [eventsService, taskEvents, mappedExt, extData]);
  useEffect(() => {
    calendar?.setTheme(isDark ? 'dark' : 'light');
  }, [calendar, isDark]);

  function handleQuickAdd(e: FormEvent) {
    e.preventDefault();
    if (!quickAddDate || !quickTitle.trim()) return;
    createTask.mutate({
      title: quickTitle.trim(),
      quadrant: 'schedule',
      rank: nextRankForQuadrant(groupTasksByQuadrant(tasks).schedule),
      dueDate: quickAddDate,
    });
    setQuickAddDate(null);
    setQuickTitle('');
  }

  return (
    <>
      {extQuery.isError || extQuery.data?.failed || mappedExt.failed || extRenderFailed ? (
        <p className="text-muted-foreground shrink-0 text-xs">{t('calendarSync.loadFailed')}</p>
      ) : null}

      <div className="eisenhower-calendar isolate min-h-0 flex-1 overflow-auto rounded-lg border">
        <ScheduleXCalendar calendarApp={calendar} />
      </div>

      <Dialog open={Boolean(selectedExt)} onOpenChange={(o) => !o && setSelectedExt(null)}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>{selectedExt?.title}</DialogTitle>
            <DialogDescription>
              {selectedExt
                ? selectedExt.allDay
                  ? selectedExt.start.slice(0, 10)
                  : `${new Date(selectedExt.start).toLocaleString()} – ${new Date(selectedExt.end).toLocaleTimeString()}`
                : ''}
            </DialogDescription>
          </DialogHeader>
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(quickAddDate)} onOpenChange={(o) => !o && setQuickAddDate(null)}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>{t('calendar.quickAddTitle')}</DialogTitle>
            <DialogDescription>{quickAddDate}</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleQuickAdd} className="flex gap-2">
            <Input
              autoFocus
              value={quickTitle}
              onChange={(e) => setQuickTitle(e.target.value)}
              placeholder={t('matrix.quadrants.schedule.placeholder')}
            />
            <Button type="submit" disabled={!quickTitle.trim()}>
              {t('matrix.addButton')}
            </Button>
          </form>
        </DialogContent>
      </Dialog>

      <Suspense fallback={null}>
        {selectedTask ? (
          <TaskDetailsSheet
            task={selectedTask}
            onOpenChange={(o) => !o && setSelectedTask(null)}
            onSave={(taskId, patch) =>
              updateTask.mutate({ taskId, patch, prevGoalId: selectedTask.goalId })
            }
          />
        ) : null}
      </Suspense>
    </>
  );
}

export function CalendarPage() {
  const { t } = useTranslation();
  return (
    <section
      aria-label={t('nav.calendar')}
      className="flex min-h-0 flex-1 flex-col gap-3 overflow-hidden"
    >
      <Gate feature="calendarView">
        <CalendarView />
      </Gate>
    </section>
  );
}

export default CalendarPage;
