import { todayDateKey, type Task } from '@app/shared';
import { AddToCalendarButton } from 'add-to-calendar-button-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Calendar } from '@/components/ui/calendar';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useEntitlement } from '@/features/billing/use-entitlements';
import { plainDateToDate } from '@/features/tasks/dates';

interface ScheduleDialogProps {
  task: Task | null;
  onOpenChange: (open: boolean) => void;
  onSaveDate: (taskId: string, dueDate: string) => void;
}

function addOneHour(date: Date, time: string): { endDate: string; endTime: string } {
  const [h = 9, m = 0] = time.split(':').map(Number);
  const end = new Date(date.getFullYear(), date.getMonth(), date.getDate(), h + 1, m);
  return {
    endDate: todayDateKey(end),
    endTime: `${String(end.getHours()).padStart(2, '0')}:${String(end.getMinutes()).padStart(2, '0')}`,
  };
}

export function ScheduleDialog({ task, onOpenChange, onSaveDate }: ScheduleDialogProps) {
  const { t } = useTranslation();
  const canSetDueDate = useEntitlement('taskDetails');
  const [date, setDate] = useState<Date>(() =>
    task?.dueDate ? plainDateToDate(task.dueDate) : new Date(),
  );
  const [time, setTime] = useState('09:00');

  if (!task) {
    return null;
  }

  const startDate = todayDateKey(date);
  const { endDate, endTime } = addOneHour(date, time);
  const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  const taskUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/focus/${task.id}`
      : `/focus/${task.id}`;

  return (
    <Dialog open onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{t('matrix.scheduleTitle')}</DialogTitle>
          <DialogDescription className="truncate">{task.title}</DialogDescription>
        </DialogHeader>

        <div className="flex flex-col items-center gap-4">
          <Calendar
            mode="single"
            selected={date}
            onSelect={(next) => next && setDate(next)}
            className="rounded-md border"
          />

          {canSetDueDate ? (
            <Button
              type="button"
              className="w-full"
              onClick={() => {
                onSaveDate(task.id, startDate);
                onOpenChange(false);
              }}
            >
              {t('matrix.saveDate')}
            </Button>
          ) : null}

          <div className="flex w-full items-center gap-3">
            <Label htmlFor="schedule-time" className="shrink-0">
              {t('matrix.scheduleTime')}
            </Label>
            <Input
              id="schedule-time"
              type="time"
              value={time}
              onChange={(event) => setTime(event.target.value)}
              className="w-36"
            />
            <span className="text-muted-foreground ml-auto truncate text-xs">{timeZone}</span>
          </div>

          <div className="flex w-full justify-center pt-1">
            <AddToCalendarButton
              name={task.title}
              description={taskUrl}
              startDate={startDate}
              endDate={endDate}
              startTime={time}
              endTime={endTime}
              timeZone={timeZone}
              options={['Google', 'Outlook.com', 'Apple', 'Yahoo', 'iCal']}
              buttonStyle="round"
              size="3"
              hideCheckmark
              label={t('matrix.addToCalendar')}
            />
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
