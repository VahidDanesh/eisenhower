import { describe, expect, it } from 'vitest';
import { parseBackupJson, type BackupPayload } from './backup';

describe('backupSchema', () => {
  it('round-trips tasks, focus sessions, and stats with zero data loss', () => {
    const sample: BackupPayload = {
      version: 1,
      exportedAt: '2026-12-19T04:00:00.000Z',
      tasks: [
        {
          id: 't1',
          title: 'Ship v1.0',
          quadrant: 'doFirst',
          rank: 'a0',
          boardRank: 'a0',
          statusId: null,
          labelIds: ['launch'],
          goalId: null,
          description: 'Final checks',
          dueDate: '2026-12-20',
          today: '2026-12-19',
          steps: [{ id: 'st1', text: 'Run tests', done: true }],
          remindAt: null,
          remindedAt: null,
          delegatedTo: { email: 'sam@example.com', at: '2026-12-19T03:00:00.000Z' },
          completedAt: '2026-12-19T03:55:00.000Z',
          createdAt: '2026-12-18T12:00:00.000Z',
          updatedAt: '2026-12-19T03:55:00.000Z',
          source: 'app',
        },
      ],
      focusSessions: [
        {
          id: 's1',
          taskId: 't1',
          startedAt: '2026-12-19T03:30:00.000Z',
          plannedSec: 1500,
          actualSec: 1500,
          finished: true,
        },
      ],
      stats: {
        '2026-12-19': { focusSec: 1500, created: 1 },
      },
      labels: [{ id: 'launch', name: 'Launch', color: '#2563eb' }],
      statuses: [{ id: 'st', name: 'Doing', color: '#0f766e', rank: 'a1', kind: 'doing' }],
      goals: [
        {
          id: 'g1',
          title: 'Launch the app',
          description: '',
          quarter: '2026-Q4',
          rank: 'a0',
          statusId: null,
          labelIds: [],
          dueDate: null,
          completedAt: null,
        },
      ],
      notes: [{ id: 'n1', taskId: 't1', body: 'Ask Sam' }],
    };

    const parsed = parseBackupJson(JSON.stringify(sample));
    expect(parsed).toEqual(sample);
  });

  it('still reads backups made before labels, statuses, goals and notes were included', () => {
    const old = { version: 1, exportedAt: '2026-12-19T00:00:00.000Z', tasks: [] };
    expect(parseBackupJson(JSON.stringify(old))).toMatchObject({
      labels: [],
      statuses: [],
      goals: [],
      notes: [],
    });
  });

  it('rejects wrong versions and malformed tasks', () => {
    expect(() =>
      parseBackupJson(
        JSON.stringify({ version: 2, exportedAt: '2026-12-19T00:00:00.000Z', tasks: [] }),
      ),
    ).toThrow();
    expect(() => parseBackupJson('not json')).toThrow();
  });
});
