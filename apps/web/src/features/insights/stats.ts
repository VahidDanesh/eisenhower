import type { QuadrantId } from '@app/shared';
import { Temporal } from 'temporal-polyfill';

export interface DailyStats {
  created?: number;
  focusSec?: number;
  completed?: Partial<Record<QuadrantId, number>>;
}

export interface InsightsSummary {
  dates: string[];
  created: number[];
  completed: number[];
  byQuadrant: Record<QuadrantId, number>;
  focusMinutes: number;
  streak: number;
  doFirstShare: number;
  hasData: boolean;
}

export function buildLastNDaysKeys(days: number, todayIso: string): string[] {
  const end = Temporal.PlainDate.from(todayIso);
  const keys: string[] = [];
  for (let i = days - 1; i >= 0; i -= 1) {
    keys.push(end.subtract({ days: i }).toString());
  }
  return keys;
}

export function summarizeInsights(
  byDate: Record<string, DailyStats>,
  todayIso: string,
  days = 30,
): InsightsSummary {
  const dates = buildLastNDaysKeys(days, todayIso);
  const created: number[] = [];
  const completed: number[] = [];
  const byQuadrant: Record<QuadrantId, number> = {
    doFirst: 0,
    schedule: 0,
    delegate: 0,
    dontDo: 0,
  };
  let focusSec = 0;
  let totalCreated = 0;
  let totalCompleted = 0;

  for (const key of dates) {
    const entry = byDate[key] ?? {};
    const c = Number(entry.created ?? 0);
    const comp = entry.completed ?? {};
    const df = Number(comp.doFirst ?? 0);
    const sc = Number(comp.schedule ?? 0);
    const dl = Number(comp.delegate ?? 0);
    const dd = Number(comp.dontDo ?? 0);
    const dayDone = df + sc + dl + dd;

    created.push(c);
    completed.push(dayDone);
    byQuadrant.doFirst += df;
    byQuadrant.schedule += sc;
    byQuadrant.delegate += dl;
    byQuadrant.dontDo += dd;
    focusSec += Number(entry.focusSec ?? 0);
    totalCreated += c;
    totalCompleted += dayDone;
  }

  // Current streak ending today (or yesterday if today has 0 completions yet)
  let streak = 0;
  let idx = completed.length - 1;
  if (completed[idx] === 0) idx -= 1;
  while (idx >= 0 && completed[idx] > 0) {
    streak += 1;
    idx -= 1;
  }

  const focusTotal = byQuadrant.doFirst + byQuadrant.schedule;
  const doFirstShare = focusTotal === 0 ? 0 : Math.round((byQuadrant.doFirst / focusTotal) * 100);

  return {
    dates,
    created,
    completed,
    byQuadrant,
    focusMinutes: Math.round(focusSec / 60),
    streak,
    doFirstShare,
    hasData: totalCreated > 0 || totalCompleted > 0 || focusSec > 0,
  };
}

export function computeStatsStartKey(todayIso: string): string {
  const todayDate = Temporal.PlainDate.from(todayIso);
  const last30 = buildLastNDaysKeys(30, todayIso)[0];
  const monthStart = `${todayIso.slice(0, 7)}-01`;
  const weekStart = todayDate.subtract({ days: todayDate.dayOfWeek - 1 }).toString();
  return [last30, monthStart, weekStart].sort()[0];
}

export function summarizeBrief(
  byDate: Record<string, DailyStats>,
  todayIso: string,
): { today: number; week: number; month: number } {
  const todayDate = Temporal.PlainDate.from(todayIso);
  const weekStart = todayDate.subtract({ days: todayDate.dayOfWeek - 1 }).toString();
  const monthStart = `${todayIso.slice(0, 7)}-01`;
  let today = 0;
  let week = 0;
  let month = 0;
  for (const [key, entry] of Object.entries(byDate)) {
    const comp = entry.completed ?? {};
    const count =
      Number(comp.doFirst ?? 0) +
      Number(comp.schedule ?? 0) +
      Number(comp.delegate ?? 0) +
      Number(comp.dontDo ?? 0);
    if (key === todayIso) today += count;
    if (key >= weekStart && key <= todayIso) week += count;
    if (key >= monthStart && key <= todayIso) month += count;
  }
  return { today, week, month };
}
