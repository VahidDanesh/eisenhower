import type { Task } from '@app/shared';
import { useTranslation } from 'react-i18next';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import type { GroupedTasks } from '@/features/matrix/quadrants';
import { InboxPanel } from './inbox-panel';

interface InboxSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  tasks: Task[];
  grouped: GroupedTasks;
}

export function InboxSheet({ open, onOpenChange, tasks, grouped }: InboxSheetProps) {
  const { t } = useTranslation();

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="left" className="flex w-full flex-col overflow-y-auto sm:max-w-md">
        <SheetHeader>
          <SheetTitle>{t('inbox.title')}</SheetTitle>
          <SheetDescription>{t('inbox.description')}</SheetDescription>
        </SheetHeader>
        <div className="flex flex-1 flex-col px-4 pb-6">
          <InboxPanel tasks={tasks} grouped={grouped} />
        </div>
      </SheetContent>
    </Sheet>
  );
}
