import { useQuery, useQueryClient } from '@tanstack/react-query';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { CalendarSync, Copy, Link2, Plus, X } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useAuth } from '@/features/auth/auth-context';
import { Gate } from '@/features/billing/gate';
import { getFirebaseServices, readFirebaseConfig } from '@/lib/firebase';

const apiUrl = () => (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/$/, '') ?? '';

function hostLabel(raw: string): string {
  try {
    return new URL(raw.replace(/^webcal:\/\//i, 'https://')).hostname;
  } catch {
    return raw.slice(0, 32);
  }
}

export function CalendarConnectionsSection() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const qc = useQueryClient();
  const [draft, setDraft] = useState('');
  const [feedLink, setFeedLink] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const base = apiUrl();
  const queryKey = ['calendarFeeds', user?.uid ?? '__signed_out__'];

  const feedsQuery = useQuery<string[]>({
    queryKey,
    enabled: Boolean(user && readFirebaseConfig().apiKey),
    queryFn: async () => {
      if (!user) return [];
      const snap = await getDoc(
        doc(getFirebaseServices().db, 'users', user.uid, 'private', 'calendar'),
      );
      const list = snap.exists() ? snap.data()?.feedUrls : [];
      return Array.isArray(list) ? list.filter((u): u is string => typeof u === 'string') : [];
    },
  });
  const feedUrls = feedsQuery.data ?? [];

  async function saveFeedUrls(next: string[]) {
    if (!user) return;
    await setDoc(doc(getFirebaseServices().db, 'users', user.uid, 'private', 'calendar'), {
      feedUrls: next,
    });
    qc.setQueryData(queryKey, next);
    void qc.invalidateQueries({ queryKey: ['externalCalendar', user.uid] });
  }

  async function handleAddFeed(e: FormEvent) {
    e.preventDefault();
    const url = draft.trim();
    if (!url || feedUrls.length >= 3 || feedUrls.includes(url)) return;
    try {
      await saveFeedUrls([...feedUrls, url]);
      setDraft('');
    } catch {
      toast.error(t('calendarSync.saveError'));
    }
  }

  async function handleCreateLink() {
    if (!user || !base || busy) return;
    setBusy(true);
    try {
      const idToken = await user.getIdToken();
      const res = await fetch(`${base}/v1/calendar/feed-link`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${idToken}` },
      });
      if (!res.ok) throw new Error('Request failed');
      const data = (await res.json()) as { url: string };
      setFeedLink(data.url);
    } catch {
      toast.error(t('calendarSync.linkError'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Gate feature="calendarView">
      <div className="divide-border divide-y">
        <div className="space-y-3 py-4">
          <div className="flex items-start gap-3">
            <CalendarSync
              aria-hidden="true"
              className="text-muted-foreground mt-0.5 size-4 shrink-0"
            />
            <div className="min-w-0 flex-1 space-y-2">
              <div>
                <p className="text-sm font-medium">{t('calendarSync.importTitle')}</p>
                <p className="text-muted-foreground text-xs">{t('calendarSync.importHint')}</p>
              </div>
              {feedUrls.length > 0 ? (
                <ul className="space-y-1.5">
                  {feedUrls.map((url, idx) => (
                    <li
                      key={url}
                      className="bg-muted/50 flex items-center justify-between gap-2 rounded-md px-2.5 py-1.5 text-xs"
                    >
                      <span className="truncate">{hostLabel(url)}</span>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-xs"
                        aria-label={t('calendarSync.removeFeed', { index: idx + 1 })}
                        onClick={() => void saveFeedUrls(feedUrls.filter((u) => u !== url))}
                      >
                        <X aria-hidden="true" className="size-3.5" />
                      </Button>
                    </li>
                  ))}
                </ul>
              ) : null}
              {feedUrls.length < 3 ? (
                <form onSubmit={(e) => void handleAddFeed(e)} className="flex gap-2">
                  <Input
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    placeholder={t('calendarSync.importPlaceholder')}
                    aria-label={t('calendarSync.importTitle')}
                    maxLength={2048}
                    className="h-8 text-xs"
                  />
                  <Button type="submit" size="sm" variant="outline" disabled={!draft.trim()}>
                    <Plus aria-hidden="true" className="size-3.5" />
                    {t('taxonomy.add')}
                  </Button>
                </form>
              ) : null}
            </div>
          </div>
        </div>

        <div className="space-y-2.5 py-4">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <Link2 aria-hidden="true" className="text-muted-foreground size-4 shrink-0" />
              <div>
                <p className="text-sm font-medium">{t('calendarSync.exportTitle')}</p>
                <p className="text-muted-foreground text-xs">{t('calendarSync.exportHint')}</p>
              </div>
            </div>
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={!base || busy}
              onClick={() => void handleCreateLink()}
            >
              {t(feedLink ? 'calendarSync.resetLink' : 'calendarSync.createLink')}
            </Button>
          </div>
          {!base ? (
            <p className="text-muted-foreground pl-7 text-xs">{t('apiTokens.unconfigured')}</p>
          ) : feedLink ? (
            <div className="bg-muted ml-7 flex items-center gap-2 rounded-md border p-2 text-xs">
              <code className="min-w-0 flex-1 truncate">{feedLink}</code>
              <Button
                type="button"
                size="icon-xs"
                variant="outline"
                aria-label={t('calendarSync.copyLink')}
                onClick={() => void navigator.clipboard?.writeText(feedLink)}
              >
                <Copy aria-hidden="true" className="size-3" />
              </Button>
            </div>
          ) : null}
        </div>
      </div>
    </Gate>
  );
}
