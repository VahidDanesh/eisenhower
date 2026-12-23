import { useQuery, useQueryClient } from '@tanstack/react-query';
import { arrayRemove, arrayUnion, doc, getDoc, setDoc } from 'firebase/firestore';
import { CalendarSync, Copy, Link2, Plus, X } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Button, buttonVariants } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useAuth } from '@/features/auth/auth-context';
import { Gate } from '@/features/billing/gate';
import { apiUrl } from '@/lib/api';
import { getFirebaseServices, readFirebaseConfig } from '@/lib/firebase';

const hostOf = (raw: string) => {
  try {
    return new URL(raw.replace(/^webcal:\/\//i, 'https://')).hostname;
  } catch {
    return raw.slice(0, 32);
  }
};

function buildCalendarSubscribeLinks(feedUrl: string) {
  const webcal = feedUrl.replace(/^https:\/\//i, 'webcal://');
  const outlookUrl = encodeURIComponent(feedUrl);
  const name = encodeURIComponent('Eisenhower Tasks');
  return {
    google: `https://calendar.google.com/calendar/r?cid=${encodeURIComponent(webcal)}`,
    outlook: `https://outlook.live.com/calendar/0/addfromweb?url=${outlookUrl}&name=${name}`,
    outlookWork: `https://outlook.office.com/calendar/0/addfromweb?url=${outlookUrl}&name=${name}`,
    apple: webcal,
  };
}

export function CalendarConnectionsSection() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const qc = useQueryClient();
  const [draft, setDraft] = useState('');
  const [feedLink, setFeedLink] = useState<string | null>(null);
  const [showLink, setShowLink] = useState(false);
  const [busy, setBusy] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const base = apiUrl();
  const key = ['calendarFeeds', user?.uid ?? '__signed_out__'];
  const links = feedLink ? buildCalendarSubscribeLinks(feedLink) : null;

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

  const linkKey = ['calendarFeedLink', user?.uid ?? '__signed_out__'];
  const { data: hasLink } = useQuery<boolean>({
    queryKey: linkKey,
    enabled: Boolean(user && base),
    queryFn: async () => {
      const res = await fetch(`${base}/v1/calendar/feed-link`, {
        headers: { Authorization: `Bearer ${await user!.getIdToken()}` },
      });
      if (!res.ok) throw new Error('Could not check the calendar link');
      return ((await res.json()) as { exists: boolean }).exists;
    },
  });

  // Adds or removes one link, so links that are not loaded yet are never overwritten.
  const saveFeeds = async (change: ReturnType<typeof arrayUnion>) => {
    if (!user) return;
    await setDoc(
      doc(getFirebaseServices().db, 'users', user.uid, 'private', 'calendar'),
      { feedUrls: change },
      { merge: true },
    );
    void qc.invalidateQueries({ queryKey: key });
    void qc.invalidateQueries({ queryKey: ['externalCalendar', user.uid] });
  };

  async function onAdd(e: FormEvent) {
    e.preventDefault();
    const url = draft.trim();
    if (!url || feedUrls.length >= 3 || feedUrls.includes(url)) return;
    try {
      await saveFeeds(arrayUnion(url));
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
      setShowLink(false);
      qc.setQueryData(linkKey, true);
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
                  onClick={() =>
                    void saveFeeds(arrayRemove(url)).catch(() =>
                      toast.error(t('calendarSync.saveError')),
                    )
                  }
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
              // Also ask when it's not known yet whether a link is in use.
              onClick={() => (hasLink === false ? void onCreateLink() : setConfirmReset(true))}
            >
              {t(hasLink ? 'calendarSync.resetLink' : 'calendarSync.createLink')}
            </Button>
            <AlertDialog open={confirmReset} onOpenChange={setConfirmReset}>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>{t('calendarSync.resetTitle')}</AlertDialogTitle>
                  <AlertDialogDescription>{t('calendarSync.resetHint')}</AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>{t('calendarSync.resetCancel')}</AlertDialogCancel>
                  <AlertDialogAction onClick={() => void onCreateLink()}>
                    {t('calendarSync.resetConfirm')}
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </div>
          {!base ? (
            <p className="text-muted-foreground pl-7 text-xs">{t('apiTokens.unconfigured')}</p>
          ) : feedLink && links ? (
            <div className="ml-7 space-y-2">
              <div className="flex flex-wrap gap-2">
                {(
                  [
                    [links.google, 'calendarSync.addGoogle', true],
                    [links.outlook, 'calendarSync.addOutlook', true],
                    [links.apple, 'calendarSync.addApple', false],
                  ] as const
                ).map(([href, label, external]) => (
                  <a
                    key={label}
                    href={href}
                    {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
                    className={buttonVariants({ variant: 'outline', size: 'sm' })}
                  >
                    {t(label)}
                  </a>
                ))}
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    void navigator.clipboard?.writeText(feedLink);
                    toast.success(t('calendarSync.copied'));
                  }}
                >
                  <Copy aria-hidden="true" className="size-3.5" />
                  {t('calendarSync.copyLink')}
                </Button>
              </div>
              <div className="text-muted-foreground flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
                <a
                  href={links.outlookWork}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-foreground underline-offset-2 hover:underline"
                >
                  {t('calendarSync.addOutlookWork')}
                </a>
                <button
                  type="button"
                  className="hover:text-foreground underline-offset-2 hover:underline"
                  onClick={() => setShowLink((v) => !v)}
                >
                  {t(showLink ? 'calendarSync.hideLink' : 'calendarSync.showLink')}
                </button>
              </div>
              {showLink ? (
                <code className="bg-muted block truncate rounded-md border px-2.5 py-1.5 text-xs">
                  {feedLink}
                </code>
              ) : null}
            </div>
          ) : null}
        </div>
      </div>
    </Gate>
  );
}
