import { todayDateKey, type Task } from '@app/shared';
import { fireEvent, render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import '@/i18n';
import { ScheduleDialog } from './schedule-dialog';

let mockEntitled = true;
vi.mock('@/features/billing/use-entitlements', () => ({ useEntitlement: () => mockEntitled }));
vi.mock('add-to-calendar-button-react', () => ({ AddToCalendarButton: () => null }));

const task = { id: 't1', title: 'Book dentist', dueDate: null } as Task;

it('saves the chosen date on the task and closes', () => {
  mockEntitled = true;
  const onSaveDate = vi.fn();
  const onOpenChange = vi.fn();
  render(<ScheduleDialog task={task} onOpenChange={onOpenChange} onSaveDate={onSaveDate} />);
  fireEvent.click(screen.getByRole('button', { name: 'Save date' }));
  expect(onSaveDate).toHaveBeenCalledWith('t1', todayDateKey());
  expect(onOpenChange).toHaveBeenCalledWith(false);
});

it('hides Save date when the plan has no due dates', () => {
  mockEntitled = false;
  render(<ScheduleDialog task={task} onOpenChange={vi.fn()} onSaveDate={vi.fn()} />);
  expect(screen.queryByRole('button', { name: 'Save date' })).not.toBeInTheDocument();
});
