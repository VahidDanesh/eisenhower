import { QueryClient } from '@tanstack/react-query';
import { todayDateKey } from '@app/shared';
import { describe, expect, it } from 'vitest';
import { bumpInsightsCompleted } from '@/features/tasks/use-task-mutations';
import { computeStatsStartKey, summarizeBrief, summarizeInsights } from './stats';

describe('summarizeInsights', () => {
  it('computes totals, streak, focus minutes, and Do first share', () => {
    const summary = summarizeInsights(
      {
        '2026-12-16': { created: 2, completed: { doFirst: 2 } },
        '2026-12-17': { created: 3, completed: { doFirst: 1, schedule: 1 }, focusSec: 1500 },
        '2026-12-18': { created: 1, completed: { delegate: 1 }, focusSec: 300 },
      },
      '2026-12-18',
      5,
    );

    expect(summary.streak).toBe(3);
    expect(summary.focusMinutes).toBe(30);
    expect(summary.doFirstShare).toBe(75);
    expect(summary.byQuadrant).toEqual({
      doFirst: 3,
      schedule: 1,
      delegate: 1,
      dontDo: 0,
    });
    expect(summary.hasData).toBe(true);
  });

  it('handles empty stats without NaN', () => {
    const summary = summarizeInsights({}, '2026-12-18', 7);
    expect(summary.streak).toBe(0);
    expect(summary.doFirstShare).toBe(0);
    expect(summary.focusMinutes).toBe(0);
    expect(summary.hasData).toBe(false);
  });

  it('includes the 1st of the month on a 31-day month', () => {
    expect(computeStatsStartKey('2026-12-31')).toBe('2026-12-01');
  });

  it('updates cached Completed counts live via bumpInsightsCompleted', () => {
    const qc = new QueryClient();
    const today = todayDateKey();
    qc.setQueryData(['insights', 'u1', '2026-12-01'], {});
    bumpInsightsCompleted(qc, 'u1', 'doFirst', 1, today);
    const data = qc.getQueryData<Record<string, { completed?: { doFirst?: number } }>>([
      'insights',
      'u1',
      '2026-12-01',
    ])!;
    expect(summarizeBrief(data, today).today).toBe(1);
    bumpInsightsCompleted(qc, 'u1', 'doFirst', -1, today);
    expect(
      summarizeBrief(qc.getQueryData(['insights', 'u1', '2026-12-01']) ?? {}, today).today,
    ).toBe(0);
  });
});
