import { FieldValue } from 'firebase-admin/firestore';
import ical from 'ical-generator';
import ICAL from 'ical.js';
import { getAdminServices } from './firebase';
import { generateApiToken, hashApiToken, isPresidentUser } from './tokens';

const ALLOWED_HOSTS = new Set([
  'calendar.google.com',
  'outlook.live.com',
  'outlook.office365.com',
  'outlook.office.com',
]);
const MAX_BYTES = 2 * 1024 * 1024;
const MAX_RANGE_MS = 120 * 86_400_000;
const MAX_OCCURRENCES = 500;
const MAX_ITERATIONS = 5000;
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
    const url = new URL(raw.trim().replace(/^webcal:\/\//i, 'https://'));
    if (url.protocol !== 'https:' || url.username || url.password) return null;
    return ALLOWED_HOSTS.has(url.hostname.toLowerCase()) ? url.toString() : null;
  } catch {
    return null;
  }
}

async function fetchIcs(url: string): Promise<string> {
  const res = await fetch(url, { signal: AbortSignal.timeout(8000), redirect: 'error' });
  if (!res.ok || Number(res.headers.get('content-length') ?? 0) > MAX_BYTES) throw new Error();
  const buf = await res.arrayBuffer();
  if (buf.byteLength > MAX_BYTES) throw new Error();
  return new TextDecoder('utf-8').decode(buf);
}

const fmtTime = (t: ICAL.Time) => (t.isDate ? t.toString() : t.toJSDate().toISOString());

export function parseIcsEvents(icsText: string, fromIso: string, toIso: string, source: string) {
  const startBound = Date.parse(fromIso);
  const endBound = Math.min(Date.parse(toIso), startBound + MAX_RANGE_MS);
  if (!Number.isFinite(startBound) || !Number.isFinite(endBound)) return [];
  const out: ExternalCalendarEvent[] = [];
  const push = (id: string, title: string, s: ICAL.Time, e: ICAL.Time) => {
    let end = e;
    if (s.isDate && e.compare(s) > 0) {
      end = e.clone();
      end.adjust(-1, 0, 0, 0);
      if (end.compare(s) < 0) end = s;
    }
    out.push({
      id,
      title: title || '(No title)',
      start: fmtTime(s),
      end: fmtTime(end),
      allDay: s.isDate,
      source,
    });
  };

  const all = new ICAL.Component(ICAL.parse(icsText))
    .getAllSubcomponents('vevent')
    .map((v) => new ICAL.Event(v));
  const parents = new Map<string, ICAL.Event>();
  const exceptions: ICAL.Event[] = [];
  for (const ev of all) {
    if (ev.isRecurrenceException()) exceptions.push(ev);
    else if (ev.uid) parents.set(ev.uid, ev);
  }
  const events: ICAL.Event[] = all.filter((ev) => !ev.isRecurrenceException());
  for (const ex of exceptions) {
    const parent = parents.get(ex.uid);
    if (parent) parent.relateException(ex);
    else events.push(ex);
  }

  for (const ev of events) {
    if (!ev.isRecurring()) {
      if (
        ev.endDate.toJSDate().getTime() >= startBound &&
        ev.startDate.toJSDate().getTime() <= endBound
      ) {
        push(
          ev.uid || `${source}:${ev.startDate.toJSDate().getTime()}`,
          ev.summary,
          ev.startDate,
          ev.endDate,
        );
      }
      continue;
    }
    const iter = ev.iterator();
    for (
      let next = iter.next(), seen = 0, steps = 0;
      next && seen < MAX_OCCURRENCES && steps < MAX_ITERATIONS;
      next = iter.next(), steps += 1
    ) {
      const occ = ev.getOccurrenceDetails(next);
      const startMs = occ.startDate.toJSDate().getTime();
      const endMs = occ.endDate.toJSDate().getTime();
      if (next.toJSDate().getTime() > endBound && startMs > endBound) break;
      if (endMs >= startBound && startMs <= endBound) {
        push(`${ev.uid}:${next.toString()}`, occ.item.summary, occ.startDate, occ.endDate);
        seen += 1;
      }
    }
  }
  return out;
}

export async function loadExternalEvents(uid: string, fromIso: string, toIso: string) {
  const snap = await getAdminServices().db.doc(`users/${uid}/private/calendar`).get();
  const urls = Array.isArray(snap.data()?.feedUrls) ? (snap.data()?.feedUrls as unknown[]) : [];
  const events: ExternalCalendarEvent[] = [];
  let failed = false;
  await Promise.all(
    urls.slice(0, 3).map(async (raw) => {
      const safe = typeof raw === 'string' ? normalizeAllowedFeedUrl(raw) : null;
      if (!safe) return void (failed = true);
      try {
        events.push(
          ...parseIcsEvents(await fetchIcs(safe), fromIso, toIso, new URL(safe).hostname),
        );
      } catch {
        failed = true;
      }
    }),
  );
  return { events, failed };
}

export async function hasFeedLink(uid: string): Promise<boolean> {
  const { db } = getAdminServices();
  const snap = await db.collection('calendarFeeds').where('uid', '==', uid).limit(1).get();
  return !snap.empty;
}

export async function createOrRotateFeedLink(uid: string, origin: string): Promise<string> {
  const { db } = getAdminServices();
  const { raw, hash } = generateApiToken();
  const existing = await db.collection('calendarFeeds').where('uid', '==', uid).get();
  const batch = db.batch();
  for (const d of existing.docs) batch.delete(d.ref);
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
  const uid = snap.exists ? String(snap.data()?.uid ?? '') : '';
  if (!uid || !(await isPresidentUser(uid))) return null;
  const tasksSnap = await db
    .collection(`users/${uid}/tasks`)
    .where('completedAt', '==', null)
    .get();
  return buildTasksIcs(
    tasksSnap.docs.map((d) => ({
      id: d.id,
      title: String(d.data().title ?? ''),
      dueDate: typeof d.data().dueDate === 'string' ? d.data().dueDate : null,
      completedAt: d.data().completedAt ?? null,
    })),
  );
}
