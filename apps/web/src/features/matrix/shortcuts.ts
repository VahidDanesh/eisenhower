export interface ShortcutDef {
  id: string;
  keys: string;
  displayKey: string;
  labelKey: string;
}

export const SHORTCUTS: readonly ShortcutDef[] = [
  { id: 'newTask', keys: 'n', displayKey: 'N', labelKey: 'shortcuts.newTask' },
  { id: 'nextTask', keys: 'j, ArrowDown', displayKey: 'J / ↓', labelKey: 'shortcuts.nextTask' },
  { id: 'prevTask', keys: 'k, ArrowUp', displayKey: 'K / ↑', labelKey: 'shortcuts.prevTask' },
  { id: 'move1', keys: '1', displayKey: '1', labelKey: 'shortcuts.move1' },
  { id: 'move2', keys: '2', displayKey: '2', labelKey: 'shortcuts.move2' },
  { id: 'move3', keys: '3', displayKey: '3', labelKey: 'shortcuts.move3' },
  { id: 'move4', keys: '4', displayKey: '4', labelKey: 'shortcuts.move4' },
  { id: 'complete', keys: 'x', displayKey: 'X', labelKey: 'shortcuts.complete' },
  { id: 'edit', keys: 'e', displayKey: 'E', labelKey: 'shortcuts.edit' },
  { id: 'focus', keys: 'f', displayKey: 'F', labelKey: 'shortcuts.focus' },
  { id: 'capture', keys: 'c', displayKey: 'C', labelKey: 'shortcuts.capture' },
  { id: 'today', keys: 't', displayKey: 'T', labelKey: 'shortcuts.today' },
  { id: 'inbox', keys: 'i', displayKey: 'I', labelKey: 'shortcuts.inbox' },
  {
    id: 'delete',
    keys: 'delete, backspace',
    displayKey: 'Del',
    labelKey: 'shortcuts.delete',
  },
  { id: 'palette', keys: 'mod+k', displayKey: 'Ctrl/⌘ K', labelKey: 'shortcuts.palette' },
  { id: 'help', keys: 'shift+slash', displayKey: '?', labelKey: 'shortcuts.help' },
] as const;

/** Keys must not act on the page behind an open dialog. */
export const isDialogOpen = () => document.querySelector('[role="dialog"]') !== null;

export function moveSelectionIndex(currentId: string | null, orderedIds: string[], delta: 1 | -1) {
  if (orderedIds.length === 0) return null;
  if (!currentId) return delta === 1 ? orderedIds[0] : orderedIds[orderedIds.length - 1];
  const idx = orderedIds.indexOf(currentId);
  if (idx === -1) return orderedIds[0];
  const nextIdx = (idx + delta + orderedIds.length) % orderedIds.length;
  return orderedIds[nextIdx];
}
