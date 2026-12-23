import type { Task } from '@app/shared';
import Fuse from 'fuse.js';

export function fuzzySearchTasks(
  tasks: Task[],
  query: string,
  labelNames: (ids: string[]) => string[],
): Task[] {
  const trimmed = query.trim();
  if (!trimmed) return tasks;
  const fuse = new Fuse(tasks, {
    keys: ['title', 'description', { name: 'labels', getFn: (task) => labelNames(task.labelIds) }],
    threshold: 0.4,
    ignoreLocation: true,
  });
  return fuse.search(trimmed).map((result) => result.item);
}
