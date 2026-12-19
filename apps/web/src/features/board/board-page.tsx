import type { Task } from '@app/shared';
import { limit, onSnapshot, orderBy, query, where } from 'firebase/firestore';
import { ChevronLeft, ChevronRight, PanelLeftClose, PanelLeftOpen } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  KanbanBoard,
  KanbanCard,
  KanbanCards,
  KanbanHeader,
  KanbanProvider,
  type DragEndEvent,
} from '@/components/kibo-ui/kanban';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { useAuth } from '@/features/auth/auth-context';
import { Gate } from '@/features/billing/gate';
import { QUADRANTS } from '@/features/matrix/quadrants';
import { formatPlainDate, isOverdue } from '@/features/tasks/dates';
import { parseTaskDoc, tasksCollection } from '@/features/tasks/tasks-query';
import { LabelBadges } from '@/features/tasks/taxonomy-pickers';
import { useTaskMutations } from '@/features/tasks/use-task-mutations';
import { useLabels, useStatuses } from '@/features/tasks/use-taxonomy';
import { useTasks } from '@/features/tasks/use-tasks';
import { getFirebaseServices, readFirebaseConfig } from '@/lib/firebase';
import { cn } from '@/lib/utils';
import { computeBoardMove, groupTasksByStatus, INBOX_COLUMN_ID } from './board-dnd';

interface BoardItem extends Record<string, unknown> {
  id: string;
  name: string;
  column: string;
  task: Task;
}

const QUADRANT_COLOR = new Map(QUADRANTS.map((q) => [q.id, q.headerBgClass]));

export function BoardPage() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const { tasks } = useTasks();
  const { labels } = useLabels();
  const { statuses, seedDefaultStatuses, moveStatus } = useStatuses();
  const { updateTask, completeTask } = useTaskMutations();
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});
  const [completed, setCompleted] = useState<Task[]>([]);

  useEffect(() => {
    if (!user || !readFirebaseConfig().apiKey) return;
    const { db } = getFirebaseServices();
    const q = query(
      tasksCollection(db, user.uid),
      where('completedAt', '!=', null),
      orderBy('completedAt', 'desc'),
      limit(20),
    );
    return onSnapshot(
      q,
      (snap) => {
        const items: Task[] = [];
        for (const docSnap of snap.docs) {
          const parsed = parseTaskDoc(docSnap.id, docSnap.data({ serverTimestamps: 'estimate' }));
          if (parsed) items.push(parsed);
        }
        setCompleted(items);
      },
      () => {},
    );
  }, [user]);

  const doneStatusId = useMemo(() => statuses.find((s) => s.kind === 'done')?.id ?? null, [statuses]);
  const allTasks = useMemo(() => {
    const seen = new Set(tasks.map((task) => task.id));
    const extras = completed
      .filter((task) => !seen.has(task.id))
      .map((task) => (doneStatusId ? { ...task, statusId: doneStatusId } : task));
    return [...tasks, ...extras];
  }, [tasks, completed, doneStatusId]);

  const grouped = useMemo(() => groupTasksByStatus(allTasks, statuses), [allTasks, statuses]);
  const columns = useMemo(
    () => [
      { id: INBOX_COLUMN_ID, name: t('board.inboxColumn'), color: '#64748b', isInbox: true },
      ...statuses.map((s) => ({ id: s.id, name: s.name, color: s.color, isInbox: false })),
    ],
    [statuses, t],
  );
  const kanbanData = useMemo<BoardItem[]>(
    () =>
      Object.entries(grouped).flatMap(([colId, items]) =>
        items.map((task) => ({ id: task.id, name: task.title, column: colId, task })),
      ),
    [grouped],
  );

  function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event;
    if (!over) return;
    const move = computeBoardMove(allTasks, statuses, String(active.id), String(over.id));
    if (!move) return;
    updateTask.mutate({
      taskId: move.taskId,
      patch: { statusId: move.statusId, boardRank: move.boardRank },
    });
    if (move.shouldComplete !== null) {
      const task = allTasks.find((item) => item.id === move.taskId);
      completeTask.mutate({
        taskId: move.taskId,
        completed: move.shouldComplete,
        quadrant: task?.quadrant,
      });
    }
  }

  return (
    <section
      aria-label={t('board.title')}
      className="flex min-h-0 flex-1 flex-col gap-3 overflow-hidden"
    >
      <Gate feature="board">
        {statuses.length === 0 ? (
          <div className="bg-card flex flex-col items-center gap-3 rounded-lg border p-6 text-center">
            <p className="text-muted-foreground text-sm">{t('board.setupStatuses')}</p>
            <Button type="button" onClick={seedDefaultStatuses}>
              {t('taxonomy.seedDefaults')}
            </Button>
          </div>
        ) : (
          <div className="min-h-0 flex-1 overflow-x-auto">
            <KanbanProvider<BoardItem, (typeof columns)[number]>
              columns={columns}
              data={kanbanData}
              onDragEnd={handleDragEnd}
              className="flex h-full min-h-0 gap-3"
            >
              {(col) => {
                const isCollapsed = Boolean(collapsed[col.id]);
                const statusIdx = statuses.findIndex((s) => s.id === col.id);
                const colTasks = grouped[col.id] ?? [];
                return (
                  <KanbanBoard
                    key={col.id}
                    id={col.id}
                    className={cn(
                      'bg-card flex h-full min-h-0 shrink-0 flex-col overflow-hidden rounded-lg border shadow-none transition-all',
                      isCollapsed ? 'w-14' : 'w-72',
                    )}
                  >
                    <KanbanHeader
                      className="flex shrink-0 items-center justify-between gap-1 px-2.5 py-2 text-white"
                      style={{ backgroundColor: col.color }}
                    >
                      {!isCollapsed ? (
                        <span className="truncate text-xs font-semibold tracking-wide uppercase">
                          {col.name} ({colTasks.length})
                        </span>
                      ) : null}
                      <div className="flex items-center gap-0.5">
                        {!col.isInbox && !isCollapsed ? (
                          <>
                            <button
                              type="button"
                              disabled={statusIdx <= 0}
                              aria-label={t('board.moveLeft')}
                              onClick={() => moveStatus(col.id, -1)}
                              className="rounded p-0.5 hover:bg-white/20 disabled:opacity-40"
                            >
                              <ChevronLeft aria-hidden="true" className="size-3.5" />
                            </button>
                            <button
                              type="button"
                              disabled={statusIdx === statuses.length - 1}
                              aria-label={t('board.moveRight')}
                              onClick={() => moveStatus(col.id, 1)}
                              className="rounded p-0.5 hover:bg-white/20 disabled:opacity-40"
                            >
                              <ChevronRight aria-hidden="true" className="size-3.5" />
                            </button>
                          </>
                        ) : null}
                        <button
                          type="button"
                          aria-label={t(
                            isCollapsed ? 'board.expandColumn' : 'board.collapseColumn',
                          )}
                          onClick={() =>
                            setCollapsed((prev) => ({ ...prev, [col.id]: !prev[col.id] }))
                          }
                          className="rounded p-0.5 hover:bg-white/20"
                        >
                          {isCollapsed ? (
                            <PanelLeftOpen aria-hidden="true" className="size-3.5" />
                          ) : (
                            <PanelLeftClose aria-hidden="true" className="size-3.5" />
                          )}
                        </button>
                      </div>
                    </KanbanHeader>

                    {!isCollapsed ? (
                      <div className="min-h-0 flex-1 overflow-y-auto p-2">
                        <KanbanCards<BoardItem> id={col.id} className="flex flex-col gap-2">
                          {(item) => (
                            <KanbanCard<BoardItem>
                              key={item.id}
                              {...item}
                              className="bg-background rounded-md border p-2.5 shadow-xs"
                              renderContent={(handle) => (
                                <div
                                  {...handle?.attributes}
                                  {...handle?.listeners}
                                  className="space-y-1.5"
                                >
                                  <div className="flex items-start gap-2">
                                    <Checkbox
                                      checked={Boolean(item.task.completedAt)}
                                      onCheckedChange={() =>
                                        completeTask.mutate({
                                          taskId: item.task.id,
                                          completed: !item.task.completedAt,
                                          quadrant: item.task.quadrant,
                                        })
                                      }
                                      aria-label={t('matrix.completeLabel', {
                                        title: item.task.title,
                                      })}
                                      className="mt-0.5"
                                    />
                                    <span className="min-w-0 flex-1 text-xs font-medium">
                                      {item.task.title}
                                    </span>
                                  </div>
                                  <div className="flex flex-wrap items-center gap-1 pl-6">
                                    {item.task.quadrant ? (
                                      <span
                                        className={cn(
                                          'size-2 rounded-full',
                                          QUADRANT_COLOR.get(item.task.quadrant),
                                        )}
                                        title={t(`matrix.quadrants.${item.task.quadrant}.title`)}
                                      />
                                    ) : null}
                                    {item.task.dueDate ? (
                                      <Badge
                                        variant={
                                          isOverdue(item.task.dueDate) ? 'destructive' : 'outline'
                                        }
                                        className="text-[10px]"
                                      >
                                        {formatPlainDate(item.task.dueDate)}
                                      </Badge>
                                    ) : null}
                                    <LabelBadges ids={item.task.labelIds} labels={labels} />
                                  </div>
                                </div>
                              )}
                            />
                          )}
                        </KanbanCards>
                        {colTasks.length === 0 ? (
                          <p className="text-muted-foreground py-6 text-center text-xs">
                            {t('board.empty')}
                          </p>
                        ) : null}
                      </div>
                    ) : null}
                  </KanbanBoard>
                );
              }}
            </KanbanProvider>
          </div>
        )}
      </Gate>
    </section>
  );
}

export default BoardPage;
