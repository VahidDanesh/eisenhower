import { expect, it } from 'vitest';
import { createTaskBody, updateTaskBody } from './task-schemas';

it('turns an ISO reminder time into a Date and rejects anything else', () => {
  const remindAt = '2026-12-23T09:00:00-05:00';
  expect(createTaskBody.parse({ title: 'Call', remindAt }).remindAt).toEqual(new Date(remindAt));
  expect(updateTaskBody.parse({ remindAt: null }).remindAt).toBeNull();
  expect(updateTaskBody.parse({ title: 'Call' })).not.toHaveProperty('remindAt');
  expect(createTaskBody.safeParse({ title: 'Call', remindAt: 'tomorrow' }).success).toBe(false);
});
