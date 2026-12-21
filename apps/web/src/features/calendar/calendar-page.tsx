import 'temporal-polyfill/global';
import type { Task } from '@app/shared';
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
import { Gate } from '@/features/billing/gate';
import { useEntitlement } from '@/features/billing/use-entitlements';
import { groupTasksByQuadrant, nextRankForQuadrant } from '@/features/matrix/quadrants';
import { useTaskMutations } from '@/features/tasks/use-task-mutations';
import { useTasks } from '@/features/tasks/use-tasks';
import { eventStartToPlainDate, tasksToCalendarEvents } from './calendar-events';

const TaskDetailsSheet = lazy(() =>
  import('@/features/matrix/task-details-sheet').then((m) => ({ default: m.TaskDetailsSheet })),
);

const CALENDARS = {
  doFirst: {
    colorName: 'doFirst',
    lightColors: { main: '#b91c1c', container: '#fee2e2', onContainer: '#7f1d1d' },
    darkColors: { main: '#f87171', container: '#450a0a', onContainer: '#fecaca' },
  },
  schedule: {
    colorName: 'schedule',
    lightColors: { main: '#0f766e', container: '#ccfbf1', onContainer: '#115e59' },
    darkColors: { main: '#2dd4bf', container: '#042f2e', onContainer: '#ccfbf1' },
  },
  delegate: {
    colorName: 'delegate',
    lightColors: { main: '#b45309', container: '#fef3c7', onContainer: '#78350f' },
    darkColors: { main: '#fbbf24', container: '#451a03', onContainer: '#fef3c7' },
  },
  dontDo: {
    colorName: 'dontDo',
    lightColors: { main: '#475569', container: '#e2e8f0', onContainer: '#1e293b' },
    darkColors: { main: '#94a3b8', container: '#1e293b', onContainer: '#e2e8f0' },
  },
  inbox: {
    colorName: 'inbox',
    lightColors: { main: '#64748b', container: '#f1f5f9', onContainer: '#334155' },
    darkColors: { main: '#94a3b8', container: '#1e293b', onContainer: '#cbd5e1' },
  },
};

function CalendarView() {
  const { t } = useTranslation();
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
  const [selectedTask, setSelectedTask] = useState<Task | null>(null);
  const [quickAddDate, setQuickAddDate] = useState<string | null>(null);
  const [quickTitle, setQuickTitle] = useState('');
  const tasksRef = useRef(tasks);
  useEffect(() => {
    tasksRef.current = tasks;
  }, [tasks]);

  const eventsService = useMemo(() => createEventsServicePlugin(), []);
  const dndPlugin = useMemo(() => createDragAndDropPlugin(), []);
  const events = useMemo(() => tasksToCalendarEvents(tasks), [tasks]);

  const calendar = useCalendarApp({
    views: [createViewMonthGrid(), createViewWeek(), createViewList()],
    calendars: CALENDARS,
    events: [],
    isDark,
    plugins: [eventsService, dndPlugin],
    callbacks: {
      onEventUpdate: (updated) => {
        const dueDate = eventStartToPlainDate(updated.start);
        updateTask.mutate({ taskId: String(updated.id), patch: { dueDate } });
      },
      onEventClick: (event) => {
        const found = tasksRef.current.find((tk) => tk.id === String(event.id));
        if (found) setSelectedTask(found);
      },
      onClickDate: (date) => {
        setQuickTitle('');
        setQuickAddDate(date.toString());
      },
    },
  });

  useEffect(() => {
    eventsService.set(events);
  }, [eventsService, events]);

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
      <div className="sx-react-calendar-wrapper isolate min-h-0 flex-1 overflow-auto rounded-lg border [&_.sx-calendar]:h-full [&_.sx-calendar]:min-h-[560px]">
        <ScheduleXCalendar calendarApp={calendar} />
      </div>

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
