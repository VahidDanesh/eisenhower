import {
  QUADRANT_IDS,
  TASK_TITLE_MAX_LENGTH,
  compareRanks,
  todayDateKey,
  type QuadrantId,
  type Task,
} from '@app/shared';
import confetti from 'canvas-confetti';
import { ChevronRight, Inbox, Sun } from 'lucide-react';
import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { useHotkeys } from 'react-hotkeys-hook';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';
import { toast } from 'sonner';
import useSound from 'use-sound';
import { KanbanProvider, type DragEndEvent } from '@/components/kibo-ui/kanban';
import { Checkbox } from '@/components/ui/checkbox';
import { useTaskMutations } from '@/features/tasks/use-task-mutations';
import { useLabels } from '@/features/tasks/use-taxonomy';
import { useTasks } from '@/features/tasks/use-tasks';
import { useSoundMuted } from '@/lib/sound';
import { cn } from '@/lib/utils';
import { computeTaskMove } from './dnd';
import { QuadrantCard, type MatrixKanbanItem } from './quadrant-card';
import { groupTasksByQuadrant, nextRankForQuadrant, QUADRANTS } from './quadrants';
import { moveSelectionIndex } from './shortcuts';
import { ShortcutsDialog } from './shortcuts-dialog';

const CommandPalette = lazy(() =>
  import('./command-palette').then((mod) => ({ default: mod.CommandPalette })),
);
const DelegateDialog = lazy(() =>
  import('./delegate-dialog').then((mod) => ({ default: mod.DelegateDialog })),
);
const ScheduleDialog = lazy(() =>
  import('./schedule-dialog').then((mod) => ({ default: mod.ScheduleDialog })),
);
const TaskDetailsSheet = lazy(() =>
  import('./task-details-sheet').then((mod) => ({ default: mod.TaskDetailsSheet })),
);
const InboxSheet = lazy(() =>
  import('@/features/inbox/inbox-sheet').then((mod) => ({ default: mod.InboxSheet })),
);

const ACTIVE_QUADRANT_KEY = 'eisenhower.activeQuadrant';

function loadActiveQuadrant(): QuadrantId {
  try {
    const saved = window.localStorage.getItem(ACTIVE_QUADRANT_KEY);
    if (saved && (QUADRANT_IDS as readonly string[]).includes(saved)) {
      return saved as QuadrantId;
    }
  } catch {
    // Ignore storage errors (private mode / SSR)
  }
  return 'doFirst';
}

export function MatrixPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { tasks, isLoading, error } = useTasks();
  const { labels } = useLabels();
  const { createTask, restoreDeletedTask, updateTask, moveTask, completeTask, deleteTask } =
    useTaskMutations();
  const [labelFilterId, setLabelFilterId] = useState<string | null>(null);
  const [filterOpen, setFilterOpen] = useState(true);
  const muted = useSoundMuted();
  const [playClear] = useSound('/sounds/clear.wav', { soundEnabled: !muted, volume: 0.25 });

  const [scheduleTask, setScheduleTask] = useState<Task | null>(null);
  const [delegateTask, setDelegateTask] = useState<Task | null>(null);
  const [detailsTask, setDetailsTask] = useState<Task | null>(null);
  const [inboxOpen, setInboxOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);
  const [activeQuadrant, setActiveQuadrant] = useState<QuadrantId>(loadActiveQuadrant);
  const [editTrigger, setEditTrigger] = useState<{ taskId: string; seq: number } | null>(null);
  const addInputRefs = useRef<Partial<Record<QuadrantId, HTMLInputElement | null>>>({});

  const visibleTasks = useMemo(
    () => (labelFilterId ? tasks.filter((task) => task.labelIds.includes(labelFilterId)) : tasks),
    [tasks, labelFilterId],
  );
  const grouped = useMemo(() => groupTasksByQuadrant(visibleTasks), [visibleTasks]);
  const inboxCount = useMemo(() => tasks.filter((task) => task.quadrant === null).length, [tasks]);
  const todayKey = todayDateKey();
  const todayTasks = useMemo(
    () =>
      tasks.filter((task) => task.today === todayKey).sort((a, b) => compareRanks(a.rank, b.rank)),
    [tasks, todayKey],
  );
  const orderedTasks = useMemo(() => QUADRANTS.flatMap((meta) => grouped[meta.id]), [grouped]);
  const orderedIds = useMemo(() => orderedTasks.map((task) => task.id), [orderedTasks]);
  const selectedTask = useMemo(
    () => orderedTasks.find((task) => task.id === selectedTaskId) ?? null,
    [orderedTasks, selectedTaskId],
  );

  const columns = useMemo(
    () => QUADRANTS.map((meta) => ({ id: meta.id, name: t(meta.titleKey), meta })),
    [t],
  );

  const kanbanData = useMemo<MatrixKanbanItem[]>(
    () =>
      orderedTasks.map((task) => ({
        id: task.id,
        name: task.title,
        column: task.quadrant ?? 'doFirst',
        task,
      })),
    [orderedTasks],
  );

  const overlayOpen = Boolean(
    scheduleTask || delegateTask || detailsTask || inboxOpen || shortcutsOpen || paletteOpen,
  );
  const hotkeyOpts = { enabled: !overlayOpen, preventDefault: true };

  useHotkeys('mod+k', () => setPaletteOpen((prev) => !prev), { preventDefault: true });

  useEffect(() => {
    const onSearch = () => setPaletteOpen(true);
    const onFilter = () => setFilterOpen((prev) => !prev);
    window.addEventListener('eisenhower:open-search', onSearch);
    window.addEventListener('eisenhower:toggle-filter', onFilter);
    return () => {
      window.removeEventListener('eisenhower:open-search', onSearch);
      window.removeEventListener('eisenhower:toggle-filter', onFilter);
    };
  }, []);
  useHotkeys('i', () => setInboxOpen(true), hotkeyOpts);
  useHotkeys('shift+/', () => setShortcutsOpen(true), { preventDefault: true });
  useHotkeys(
    'n',
    () => {
      const targetQuadrant = selectedTask?.quadrant ?? 'doFirst';
      addInputRefs.current[targetQuadrant]?.focus();
    },
    hotkeyOpts,
    [selectedTask],
  );
  useHotkeys(
    'j, ArrowDown',
    () => setSelectedTaskId((prev) => moveSelectionIndex(prev, orderedIds, 1)),
    hotkeyOpts,
    [orderedIds],
  );
  useHotkeys(
    'k, ArrowUp',
    () => setSelectedTaskId((prev) => moveSelectionIndex(prev, orderedIds, -1)),
    hotkeyOpts,
    [orderedIds],
  );
  useHotkeys(
    ['1', '2', '3', '4'],
    (event) => {
      if (!selectedTask) return;
      const idx = Number(event.key) - 1;
      const target = QUADRANT_IDS[idx];
      if (!target || selectedTask.quadrant === target) return;
      handleMoveTo(selectedTask, target);
    },
    hotkeyOpts,
    [selectedTask, grouped],
  );
  useHotkeys('x', () => selectedTask && handleComplete(selectedTask), hotkeyOpts, [
    selectedTask,
    grouped,
  ]);
  useHotkeys(
    'e',
    () => {
      if (!selectedTask) return;
      setEditTrigger((prev) => ({ taskId: selectedTask.id, seq: (prev?.seq ?? 0) + 1 }));
    },
    hotkeyOpts,
    [selectedTask],
  );
  useHotkeys(
    'f',
    () => {
      if (selectedTask) navigate(`/focus/${selectedTask.id}`);
    },
    hotkeyOpts,
    [selectedTask],
  );
  useHotkeys('t', () => selectedTask && handleToggleToday(selectedTask), hotkeyOpts, [
    selectedTask,
    todayTasks,
  ]);
  useHotkeys('delete, backspace', () => selectedTask && handleDelete(selectedTask), hotkeyOpts, [
    selectedTask,
  ]);

  function selectActiveQuadrant(quadrant: QuadrantId) {
    setActiveQuadrant(quadrant);
    try {
      window.localStorage.setItem(ACTIVE_QUADRANT_KEY, quadrant);
    } catch {
      // Ignore storage errors
    }
  }

  function handleToggleToday(task: Task) {
    if (task.today === todayKey) {
      updateTask.mutate({ taskId: task.id, patch: { today: null } });
      return;
    }
    if (todayTasks.length >= 3) {
      toast.info(t('today.limitToast'));
      return;
    }
    updateTask.mutate({ taskId: task.id, patch: { today: todayKey } });
  }

  function handleMoveTo(task: Task, target: QuadrantId) {
    if (task.quadrant === target) return;
    moveTask.mutate({
      taskId: task.id,
      quadrant: target,
      rank: nextRankForQuadrant(grouped[target]),
    });
  }

  function handleAdd(quadrant: QuadrantId, title: string) {
    if (title.length > TASK_TITLE_MAX_LENGTH) {
      toast.error(t('matrix.addTooLong', { max: TASK_TITLE_MAX_LENGTH }));
      return;
    }
    createTask.mutate({ title, quadrant, rank: nextRankForQuadrant(grouped[quadrant]) });
  }

  function handleRename(taskId: string, title: string) {
    updateTask.mutate({ taskId, patch: { title } });
  }

  function handleComplete(task: Task) {
    completeTask.mutate({ taskId: task.id, completed: true, quadrant: task.quadrant });
    const undoAction = {
      label: t('matrix.undo'),
      onClick: () =>
        completeTask.mutate({ taskId: task.id, completed: false, quadrant: task.quadrant }),
    };
    const isLast = task.quadrant !== null && grouped[task.quadrant].length === 1;
    const meta =
      isLast && task.quadrant ? QUADRANTS.find((item) => item.id === task.quadrant) : undefined;
    if (meta) {
      confetti({
        particleCount: 55,
        spread: 55,
        origin: { y: 0.65 },
        disableForReducedMotion: true,
      });
      playClear();
      toast.success(t('matrix.clearedToast', { quadrant: t(meta.titleKey) }), {
        action: undoAction,
      });
      return;
    }
    toast.success(t('matrix.completedToast'), { action: undoAction });
  }

  function handleDelegateConfirm(task: Task, email: string) {
    updateTask.mutate({
      taskId: task.id,
      patch: {
        delegatedTo: { email, at: new Date() },
        ...(task.quadrant !== 'delegate'
          ? { quadrant: 'delegate', rank: nextRankForQuadrant(grouped.delegate) }
          : {}),
      },
    });
    toast.success(t('matrix.delegatedToast'));
  }

  function handleDelete(task: Task) {
    deleteTask.mutate({ taskId: task.id, goalId: task.goalId });
    toast(t('matrix.deletedToast'), {
      action: { label: t('matrix.undo'), onClick: () => restoreDeletedTask.mutate(task) },
    });
  }

  function handleRestore(task: Task) {
    completeTask.mutate({ taskId: task.id, completed: false, quadrant: task.quadrant });
    toast.success(t('matrix.restoredToast'));
  }

  function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event;
    if (!over) return;
    const move = computeTaskMove(tasks, String(active.id), String(over.id));
    if (move) moveTask.mutate(move);
  }

  if (isLoading && tasks.length === 0) {
    return (
      <p role="status" className="text-muted-foreground m-auto text-sm">
        {t('matrix.loading')}
      </p>
    );
  }

  return (
    <section
      aria-label={t('matrix.title')}
      className="flex min-h-0 flex-1 flex-col gap-2 overflow-hidden"
    >
      {error ? (
        <p
          role="alert"
          className="text-destructive bg-destructive/10 rounded-md px-3 py-1.5 text-xs"
        >
          {t('matrix.loadError')}
        </p>
      ) : null}

      {todayTasks.length > 0 ? (
        <div
          aria-label={t('today.stripLabel')}
          className="bg-card border-border flex shrink-0 flex-wrap items-center gap-x-4 gap-y-1.5 rounded-lg border px-3 py-1.5"
        >
          <span className="text-primary inline-flex items-center gap-1 text-[11px] font-semibold">
            <Sun aria-hidden="true" className="size-3.5" />
            {t('today.badge')}
          </span>
          {todayTasks.map((item) => (
            <label key={item.id} className="flex min-w-0 items-center gap-1.5 text-xs">
              <Checkbox
                checked={false}
                onCheckedChange={() => handleComplete(item)}
                aria-label={t('matrix.completeLabel', { title: item.title })}
              />
              <span className="max-w-48 truncate">{item.title}</span>
            </label>
          ))}
        </div>
      ) : null}

      {filterOpen && labels.length > 0 ? (
        <div
          role="group"
          aria-label={t('taxonomy.filterLabel')}
          className="flex shrink-0 flex-wrap items-center gap-1"
        >
          <button
            type="button"
            aria-pressed={labelFilterId === null}
            onClick={() => setLabelFilterId(null)}
            className={cn(
              'rounded-full px-2.5 py-0.5 text-[11px] font-medium transition-colors',
              labelFilterId === null
                ? 'bg-primary text-primary-foreground'
                : 'bg-muted text-muted-foreground hover:text-foreground',
            )}
          >
            {t('taxonomy.filterAll')}
          </button>
          {labels.map((label) => {
            const active = labelFilterId === label.id;
            return (
              <button
                key={label.id}
                type="button"
                aria-pressed={active}
                onClick={() => setLabelFilterId(active ? null : label.id)}
                className={cn(
                  'rounded-full border px-2.5 py-0.5 text-[11px] font-medium transition-opacity',
                  active ? 'text-white' : 'text-muted-foreground hover:text-foreground',
                )}
                style={
                  active
                    ? { backgroundColor: label.color, borderColor: label.color }
                    : { borderColor: label.color }
                }
              >
                {label.name}
              </button>
            );
          })}
        </div>
      ) : null}

      <KanbanProvider<MatrixKanbanItem, (typeof columns)[number]>
        columns={columns}
        data={kanbanData}
        onDragEnd={handleDragEnd}
        className="min-h-0 flex-1 grid-flow-row grid-cols-1 grid-rows-1 gap-2 md:grid-cols-2 md:grid-rows-2 md:gap-3"
      >
        {(col) => (
          <QuadrantCard
            key={col.id}
            meta={col.meta}
            tasks={grouped[col.id]}
            labels={labels}
            className={activeQuadrant === col.id ? 'flex' : 'hidden md:flex'}
            selectedTaskId={selectedTaskId}
            editTrigger={editTrigger}
            addInputRef={(el) => {
              addInputRefs.current[col.id] = el;
            }}
            onSelect={setSelectedTaskId}
            onAdd={handleAdd}
            onRename={handleRename}
            onComplete={handleComplete}
            onSchedule={setScheduleTask}
            onDelegate={setDelegateTask}
            onDetails={setDetailsTask}
            onToggleToday={handleToggleToday}
            onMoveTo={handleMoveTo}
            onDelete={handleDelete}
            onRestore={handleRestore}
          />
        )}
      </KanbanProvider>

      <div
        role="group"
        aria-label={t('matrix.switcherLabel')}
        className="bg-card border-border grid h-[130px] shrink-0 grid-cols-2 gap-1.5 rounded-xl border p-1.5 shadow-sm md:hidden"
      >
        {QUADRANTS.map((meta) => {
          const isActive = activeQuadrant === meta.id;
          return (
            <button
              key={meta.id}
              type="button"
              aria-pressed={isActive}
              data-quadrant={meta.id}
              onClick={() => selectActiveQuadrant(meta.id)}
              className={cn(
                'focus-visible:ring-ring flex items-center justify-between rounded-lg px-3 py-2 text-left text-xs font-semibold tracking-wide uppercase transition-colors outline-none focus-visible:ring-2',
                isActive
                  ? cn('border-border bg-white border dark:bg-card', meta.textClass)
                  : meta.headerBgClass,
              )}
            >
              <span className="truncate">{t(meta.titleKey)}</span>
              <span
                className={cn(
                  'rounded-full px-2 py-0.5 text-[11px] font-medium tabular-nums',
                  isActive ? cn('bg-muted', meta.textClass) : cn('bg-white/95', meta.textClass),
                )}
              >
                {t('matrix.taskCount', { count: grouped[meta.id].length })}
              </span>
            </button>
          );
        })}
      </div>

      <button
        type="button"
        onClick={() => setInboxOpen(true)}
        aria-label={t('inbox.openTab', { count: inboxCount })}
        title={t('inbox.railLabel')}
        className="bg-card border-border text-foreground/80 hover:text-foreground hover:bg-accent focus-visible:ring-ring fixed top-1/2 left-0 z-30 flex -translate-y-1/2 flex-col items-center gap-1 rounded-r-md border border-l-0 px-1 py-2.5 shadow-sm transition-colors outline-none focus-visible:ring-2 lg:top-[3.75rem] lg:bottom-0 lg:w-7 lg:translate-y-0 lg:justify-between lg:rounded-none lg:border-y-0 lg:border-r lg:border-l-0 lg:py-4 lg:shadow-none"
      >
        <ChevronRight aria-hidden="true" className="hidden size-3.5 opacity-60 lg:block" />
        <Inbox aria-hidden="true" className="size-3.5 lg:hidden" />
        <span className="font-heading hidden text-[11px] font-bold tracking-wide [writing-mode:vertical-rl] lg:block">
          {t('inbox.railLabel')}
        </span>
        {inboxCount > 0 ? (
          <span className="bg-primary text-primary-foreground rounded-full px-1 text-[10px] font-medium tabular-nums">
            {inboxCount}
          </span>
        ) : (
          <span className="hidden lg:block" />
        )}
      </button>

      <Suspense fallback={null}>
        {inboxOpen ? (
          <InboxSheet
            open={inboxOpen}
            onOpenChange={setInboxOpen}
            tasks={tasks}
            grouped={grouped}
          />
        ) : null}
        {scheduleTask ? (
          <ScheduleDialog
            key={scheduleTask.id}
            task={scheduleTask}
            onOpenChange={(open) => !open && setScheduleTask(null)}
          />
        ) : null}
        {delegateTask ? (
          <DelegateDialog
            task={delegateTask}
            onOpenChange={(open) => !open && setDelegateTask(null)}
            onDelegate={handleDelegateConfirm}
          />
        ) : null}
        {detailsTask ? (
          <TaskDetailsSheet
            task={detailsTask}
            onOpenChange={(open) => !open && setDetailsTask(null)}
            onSave={(taskId, patch) =>
              updateTask.mutate({ taskId, patch, prevGoalId: detailsTask.goalId })
            }
          />
        ) : null}
        {paletteOpen ? (
          <CommandPalette
            open={paletteOpen}
            onOpenChange={setPaletteOpen}
            tasks={orderedTasks}
            onOpenShortcuts={() => setShortcutsOpen(true)}
          />
        ) : null}
      </Suspense>
      <ShortcutsDialog open={shortcutsOpen} onOpenChange={setShortcutsOpen} />
    </section>
  );
}

export default MatrixPage;
