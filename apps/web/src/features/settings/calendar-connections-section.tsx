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
const hostOf = (raw: string) => {
  try {
    return new URL(raw.replace(/^webcal:\/\//i, 'https://')).hostname;
  } catch {
    return raw.slice(0, 32);
  }
};

export function CalendarConnectionsSection() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const qc = useQueryClient();
  const [draft, setDraft] = useState('');
  const [feedLink, setFeedLink] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const base = apiUrl();
  const key = ['calendarFeeds', user?.uid ?? '__signed_out__'];

  const { data: feedUrls = [] } = useQuery<string[]>({
    queryKey: key,
    enabled: Boolean(user && readFirebaseConfig().apiKey),
    queryFn: async () => {
      const snap = await getDoc(
        doc(getFirebaseServices().db, 'users', user!.uid, 'private', 'calendar'),
      );
      const list = snap.exists() ? snap.data()?.feedUrls : [];
      return Array.isArray(list) ? list.filter((u): u is string => typeof u === 'string') : [];
    },
  });

  const saveFeeds = async (next: string[]) => {
    if (!user) return;
    await setDoc(doc(getFirebaseServices().db, 'users', user.uid, 'private', 'calendar'), {
      feedUrls: next,
    });
    qc.setQueryData(key, next);
    void qc.invalidateQueries({ queryKey: ['externalCalendar', user.uid] });
  };

  async function onAdd(e: FormEvent) {
    e.preventDefault();
    const url = draft.trim();
    if (!url || feedUrls.length >= 3 || feedUrls.includes(url)) return;
    try {
      await saveFeeds([...feedUrls, url]);
      setDraft('');
    } catch {
      toast.error(t('calendarSync.saveError'));
    }
  }

  async function onCreateLink() {
    if (!user || !base || busy) return;
    setBusy(true);
    try {
      const res = await fetch(`${base}/v1/calendar/feed-link`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${await user.getIdToken()}` },
      });
      if (!res.ok) throw new Error();
      setFeedLink(((await res.json()) as { url: string }).url);
    } catch {
      toast.error(t('calendarSync.linkError'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Gate feature="calendarView">
      <div className="divide-border divide-y">
        <div className="flex items-start gap-3 py-4">
          <CalendarSync
            aria-hidden="true"
            className="text-muted-foreground mt-0.5 size-4 shrink-0"
          />
          <div className="min-w-0 flex-1 space-y-2">
            <p className="text-sm font-medium">{t('calendarSync.importTitle')}</p>
            <p className="text-muted-foreground text-xs">{t('calendarSync.importHint')}</p>
            {feedUrls.map((url, idx) => (
              <div
                key={url}
                className="bg-muted/50 flex items-center justify-between gap-2 rounded-md px-2.5 py-1.5 text-xs"
              >
                <span className="truncate">{hostOf(url)}</span>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-xs"
                  aria-label={t('calendarSync.removeFeed', { index: idx + 1 })}
                  onClick={() => void saveFeeds(feedUrls.filter((u) => u !== url))}
                >
                  <X aria-hidden="true" className="size-3.5" />
                </Button>
              </div>
            ))}
            {feedUrls.length < 3 ? (
              <form onSubmit={(e) => void onAdd(e)} className="flex gap-2">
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
              onClick={() => void onCreateLink()}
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
