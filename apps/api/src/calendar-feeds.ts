import { FieldValue } from 'firebase-admin/firestore';
import ical from 'ical-generator';
import ICAL from 'ical.js';
import { getAdminServices } from './firebase';
import { generateApiToken, hashApiToken, isPresidentUser } from './tokens';

export const ALLOWED_CALENDAR_HOSTS = new Set([
  'calendar.google.com',
  'outlook.live.com',
  'outlook.office365.com',
  'outlook.office.com',
]);

const MAX_BYTES = 2 * 1024 * 1024;
const MAX_RANGE_MS = 120 * 24 * 60 * 60 * 1000;
const FETCH_TIMEOUT_MS = 8000;
const MAX_OCCURRENCES = 500;
const APP_ORIGIN = 'https://eisenhower-planning.web.app';

export interface ExternalCalendarEvent {
  id: string;
  title: string;
  start: string;
  end: string;
  allDay: boolean;
  source: string;
}

export function normalizeAllowedFeedUrl(raw: string): string | null {
  try {
    const trimmed = raw.trim().replace(/^webcal:\/\//i, 'https://');
    const url = new URL(trimmed);
    if (url.protocol !== 'https:' || url.username || url.password) return null;
    if (!ALLOWED_CALENDAR_HOSTS.has(url.hostname.toLowerCase())) return null;
    return url.toString();
  } catch {
    return null;
  }
}

async function fetchIcs(url: string): Promise<string> {
  const res = await fetch(url, {
    signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    redirect: 'error',
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const len = Number(res.headers.get('content-length') ?? 0);
  if (len > MAX_BYTES) throw new Error('Feed too large');
  const buf = await res.arrayBuffer();
  if (buf.byteLength > MAX_BYTES) throw new Error('Feed too large');
  return new TextDecoder('utf-8').decode(buf);
}

function formatIcalTime(t: ICAL.Time): string {
  return t.isDate ? t.toString() : t.toJSDate().toISOString();
}

export function parseIcsEvents(
  icsText: string,
  fromIso: string,
  toIso: string,
  source: string,
): ExternalCalendarEvent[] {
  const rangeStartMs = Date.parse(fromIso);
  const rawEndMs = Date.parse(toIso);
  if (!Number.isFinite(rangeStartMs) || !Number.isFinite(rawEndMs)) return [];
  const rangeEndMs = Math.min(rawEndMs, rangeStartMs + MAX_RANGE_MS);
  const comp = new ICAL.Component(ICAL.parse(icsText));
  const out: ExternalCalendarEvent[] = [];

  for (const vevent of comp.getAllSubcomponents('vevent')) {
    const ev = new ICAL.Event(vevent);
    const title = ev.summary || '(No title)';
    const allDay = ev.startDate.isDate;
    const duration = ev.duration;

    if (ev.isRecurring()) {
      const iter = ev.iterator();
      let seen = 0;
      let next = iter.next();
      while (next && seen < MAX_OCCURRENCES) {
        const startMs = next.toJSDate().getTime();
        if (startMs > rangeEndMs) break;
        const end = next.clone();
        end.addDuration(duration);
        if (end.toJSDate().getTime() >= rangeStartMs) {
          out.push({
            id: `${ev.uid}:${next.toString()}`,
            title,
            start: formatIcalTime(next),
            end: formatIcalTime(end),
            allDay,
            source,
          });
          seen += 1;
        }
        next = iter.next();
      }
      continue;
    }

    const startMs = ev.startDate.toJSDate().getTime();
    const endMs = ev.endDate.toJSDate().getTime();
    if (endMs >= rangeStartMs && startMs <= rangeEndMs) {
      out.push({
        id: ev.uid || `${source}:${startMs}`,
        title,
        start: formatIcalTime(ev.startDate),
        end: formatIcalTime(ev.endDate),
        allDay,
        source,
      });
    }
  }
  return out;
}

export async function loadExternalEvents(
  uid: string,
  fromIso: string,
  toIso: string,
): Promise<{ events: ExternalCalendarEvent[]; failed: boolean }> {
  const { db } = getAdminServices();
  const snap = await db.doc(`users/${uid}/private/calendar`).get();
  const urls = Array.isArray(snap.data()?.feedUrls) ? (snap.data()?.feedUrls as unknown[]) : [];
  const events: ExternalCalendarEvent[] = [];
  let failed = false;

  await Promise.all(
    urls.slice(0, 3).map(async (raw) => {
      if (typeof raw !== 'string') return;
      const safeUrl = normalizeAllowedFeedUrl(raw);
      if (!safeUrl) {
        failed = true;
        return;
      }
      try {
        const text = await fetchIcs(safeUrl);
        events.push(...parseIcsEvents(text, fromIso, toIso, new URL(safeUrl).hostname));
      } catch {
        failed = true;
      }
    }),
  );
  return { events, failed };
}

export async function createOrRotateFeedLink(uid: string, origin: string): Promise<string> {
  const { db } = getAdminServices();
  const { raw, hash } = generateApiToken();
  const existing = await db.collection('calendarFeeds').where('uid', '==', uid).get();
  const batch = db.batch();
  for (const docSnap of existing.docs) batch.delete(docSnap.ref);
  batch.set(db.doc(`calendarFeeds/${hash}`), { uid, createdAt: FieldValue.serverTimestamp() });
  await batch.commit();
  return `${origin}/v1/calendar/feed/${raw}.ics`;
}

export function buildTasksIcs(
  tasks: Array<{ id: string; title: string; dueDate?: string | null; completedAt?: unknown }>,
): string {
  const cal = ical({ name: 'Eisenhower Tasks' });
  for (const task of tasks) {
    if (task.completedAt || !task.dueDate) continue;
    cal.createEvent({
      id: `${task.id}@eisenhower`,
      summary: task.title,
      allDay: true,
      start: new Date(`${task.dueDate}T00:00:00Z`),
      url: `${APP_ORIGIN}/now?task=${encodeURIComponent(task.id)}`,
    });
  }
  return cal.toString();
}

export async function getFeedIcsForToken(rawToken: string): Promise<string | null> {
  const { db } = getAdminServices();
  const snap = await db.doc(`calendarFeeds/${hashApiToken(rawToken)}`).get();
  if (!snap.exists) return null;
  const uid = String(snap.data()?.uid ?? '');
  if (!uid || !(await isPresidentUser(uid))) return null;
  const tasksSnap = await db
    .collection(`users/${uid}/tasks`)
    .where('completedAt', '==', null)
    .get();
  const tasks = tasksSnap.docs.map((d) => ({
    id: d.id,
    title: String(d.data().title ?? ''),
    dueDate: typeof d.data().dueDate === 'string' ? d.data().dueDate : null,
    completedAt: d.data().completedAt ?? null,
  }));
  return buildTasksIcs(tasks);
}
