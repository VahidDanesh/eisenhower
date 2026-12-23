import { generateNKeysBetween } from 'fractional-indexing';

/**
 * Ranks to write so `activeId` lands where `overId` is in the sorted `column` (or on top when
 * `overId` is not a card). The first entry is the moved one. Cards below it follow only if they
 * share the rank above it, because no key fits between equal ranks.
 */
export function computeRankUpdates<F extends 'rank' | 'boardRank'>(
  column: ({ id: string } & Record<F, string>)[],
  activeId: string,
  overId: string,
  field: F,
): { taskId: string; rank: string }[] {
  const rest = column.filter((task) => task.id !== activeId);
  const index = Math.max(
    0,
    column.findIndex((task) => task.id === overId),
  );
  const prev = index > 0 ? rest[index - 1][field] : null;
  let end = index;
  while (end < rest.length && rest[end][field] === prev) end += 1;
  const next = end < rest.length ? rest[end][field] : null;
  const ids = [activeId, ...rest.slice(index, end).map((task) => task.id)];
  return generateNKeysBetween(prev, next, ids.length).map((rank, i) => ({ taskId: ids[i], rank }));
}
