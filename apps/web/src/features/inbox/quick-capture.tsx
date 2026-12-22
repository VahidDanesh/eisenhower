import { parseQuickAdd, TASK_TITLE_MAX_LENGTH } from '@app/shared';
import { Plus } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useHotkeys } from 'react-hotkeys-hook';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { useEntitlement } from '@/features/billing/use-entitlements';
import { nextRankForQuadrant } from '@/features/matrix/quadrants';
import { useTaskMutations } from '@/features/tasks/use-task-mutations';
import { useTasks } from '@/features/tasks/use-tasks';
import { useLabels } from '@/features/tasks/use-taxonomy';
import { cn } from '@/lib/utils';

export function QuickCapture({ isMatrix }: { isMatrix: boolean }) {
  const { t } = useTranslation();
  const [searchParams, setSearchParams] = useSearchParams();
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState('');
  const { tasks } = useTasks();
  const { createTask } = useTaskMutations();
  const { labelIdsForTags } = useLabels();
  const canUseInbox = useEntitlement('inbox');

  const isOpen = open || searchParams.get('capture') === '1';

  useHotkeys('c', () => setOpen(true), { preventDefault: true });

  function handleOpenChange(nextOpen: boolean) {
    setOpen(nextOpen);
    if (!nextOpen && searchParams.get('capture') === '1') {
      const next = new URLSearchParams(searchParams);
      next.delete('capture');
      setSearchParams(next, { replace: true });
    }
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const parsed = parseQuickAdd(draft);
    if (!parsed.title) return;
    if (parsed.title.length > TASK_TITLE_MAX_LENGTH) {
      toast.error(t('matrix.addTooLong', { max: TASK_TITLE_MAX_LENGTH }));
      return;
    }
    const quadrant = canUseInbox ? (parsed.quadrant ?? null) : (parsed.quadrant ?? 'doFirst');
    const targetList = tasks.filter((item) => item.quadrant === quadrant);
    createTask.mutate({
      title: parsed.title,
      quadrant,
      rank: nextRankForQuadrant(targetList),
      dueDate: canUseInbox ? parsed.dueDate : null,
      labelIds: canUseInbox ? labelIdsForTags(parsed.labelIds) : [],
    });
    setDraft('');
    toast.success(t('capture.savedToast'));
  }

  return (
    <>
      <Button
        type="button"
        size="icon"
        aria-label={t('capture.title')}
        onClick={() => setOpen(true)}
        className={cn(
          'fixed right-4 z-30 size-12 rounded-full shadow-md md:hidden',
          isMatrix ? 'bottom-36' : 'bottom-4',
        )}
      >
        <Plus aria-hidden="true" className="size-5" />
      </Button>
      <Dialog open={isOpen} onOpenChange={handleOpenChange}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{t('capture.title')}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="flex gap-2">
            <Input
              autoFocus
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              placeholder={t('capture.placeholder')}
              aria-label={t('capture.title')}
              maxLength={TASK_TITLE_MAX_LENGTH}
            />
            <Button type="submit" disabled={!draft.trim()}>
              {t('capture.save')}
            </Button>
          </form>
          <p className="text-muted-foreground text-xs">{t('capture.hint')}</p>
        </DialogContent>
      </Dialog>
    </>
  );
}
