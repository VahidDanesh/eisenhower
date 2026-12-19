import { useTranslation } from 'react-i18next';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { SHORTCUTS } from './shortcuts';

const GROUPS = [
  {
    labelKey: 'shortcutGroups.navigation',
    ids: ['nextTask', 'prevTask', 'inbox', 'palette', 'help'],
  },
  { labelKey: 'shortcutGroups.move', ids: ['move1', 'move2', 'move3', 'move4'] },
  {
    labelKey: 'shortcutGroups.createEdit',
    ids: ['newTask', 'capture', 'today', 'complete', 'edit', 'focus', 'delete'],
  },
] as const;

interface ShortcutsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function ShortcutsDialog({ open, onOpenChange }: ShortcutsDialogProps) {
  const { t } = useTranslation();
  const byId = new Map(SHORTCUTS.map((item) => [item.id, item]));

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[85dvh] overflow-y-auto sm:max-w-md">
        <DialogHeader className="border-border border-b pb-3">
          <DialogTitle className="font-heading text-lg font-bold">
            {t('shortcuts.title')}
          </DialogTitle>
          <DialogDescription>{t('shortcutGroups.intro')}</DialogDescription>
        </DialogHeader>
        <div className="space-y-5 pt-2">
          {GROUPS.map((group) => (
            <section key={group.labelKey}>
              <h3 className="text-muted-foreground mb-1 font-sans text-[11px] font-semibold tracking-wider uppercase">
                {t(group.labelKey)}
              </h3>
              <ul className="divide-border/70 divide-y text-sm">
                {group.ids.map((id) => {
                  const item = byId.get(id);
                  if (!item) return null;
                  return (
                    <li key={item.id} className="flex items-center justify-between gap-4 py-2">
                      <span>{t(item.labelKey)}</span>
                      <kbd className="bg-muted/80 border-border text-foreground min-w-7 rounded border px-2 py-0.5 text-center font-mono text-xs shadow-[0_1px_0_var(--border)]">
                        {item.displayKey}
                      </kbd>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}
