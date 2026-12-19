import { describe, expect, it, vi } from 'vitest';
import { sendDueReminders, verifyCronSecret } from './reminders';

const mockSendEachForMulticast = vi.fn();
const mockUpdate = vi.fn();

vi.mock('./firebase', () => ({
  getAdminServices: () => ({
    db: {
      collectionGroup: () => ({
        where: function () {
          return this;
        },
        get: async () => ({
          size: 1,
          docs: [
            {
              id: 'task-1',
              ref: { parent: { parent: { id: 'uid-1' } }, update: mockUpdate },
              data: () => ({ title: 'Take meds' }),
            },
          ],
        }),
      }),
      collection: () => ({
        get: async () => ({ docs: [{ id: 'tok-1' }] }),
      }),
      doc: () => ({ delete: vi.fn() }),
    },
    messaging: { sendEachForMulticast: mockSendEachForMulticast },
  }),
}));

describe('verifyCronSecret', () => {
  it('accepts only exact matches using constant-time comparison', () => {
    expect(verifyCronSecret('super-secret', 'super-secret')).toBe(true);
    expect(verifyCronSecret('super-secreX', 'super-secret')).toBe(false);
    expect(verifyCronSecret('short', 'super-secret')).toBe(false);
    expect(verifyCronSecret(undefined, 'super-secret')).toBe(false);
    expect(verifyCronSecret('super-secret', undefined)).toBe(false);
    expect(verifyCronSecret('', '')).toBe(false);
  });
});

describe('sendDueReminders', () => {
  it('sends notification and data.url without relative webpush.fcmOptions.link', async () => {
    mockSendEachForMulticast.mockResolvedValue({ successCount: 1, responses: [{ success: true }] });
    mockUpdate.mockResolvedValue(undefined);

    const result = await sendDueReminders();
    expect(result).toEqual({ processed: 1, sent: 1 });
    expect(mockSendEachForMulticast).toHaveBeenCalledTimes(1);
    const message = mockSendEachForMulticast.mock.calls[0][0] as Record<string, unknown>;
    expect(message).toMatchObject({
      tokens: ['tok-1'],
      notification: { title: 'Eisenhower', body: 'Take meds' },
      data: { taskId: 'task-1', url: '/now?task=task-1' },
    });
    expect(message).not.toHaveProperty('webpush.fcmOptions.link');
    expect(mockUpdate).toHaveBeenCalledTimes(1);
  });
});
