import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { getMessaging, getToken, isSupported } from 'firebase/messaging';
import { Bell } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useAuth } from '@/features/auth/auth-context';
import { getFirebaseServices } from '@/lib/firebase';

export function RemindersSection() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const vapidKey = import.meta.env.VITE_FIREBASE_VAPID_KEY;

  async function handleTurnOn() {
    if (!user) return;
    if (!vapidKey) {
      setStatus(t('reminders.unconfigured'));
      return;
    }
    setBusy(true);
    setStatus(null);
    try {
      const supported = await isSupported();
      if (!supported || typeof Notification === 'undefined' || !('serviceWorker' in navigator)) {
        setStatus(t('reminders.unsupported'));
        return;
      }
      const permission = await Notification.requestPermission();
      if (permission !== 'granted') {
        setStatus(t('reminders.denied'));
        return;
      }
      const registration = await navigator.serviceWorker.ready;
      const { app, db } = getFirebaseServices();
      const token = await getToken(getMessaging(app), {
        vapidKey,
        serviceWorkerRegistration: registration,
      });
      if (!token) {
        setStatus(t('reminders.error'));
        return;
      }
      await setDoc(doc(db, 'users', user.uid, 'pushTokens', token), {
        createdAt: serverTimestamp(),
      });
      setStatus(t('reminders.enabled'));
    } catch {
      setStatus(t('reminders.error'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">{t('reminders.heading')}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <p className="text-muted-foreground text-xs">{t('reminders.gentleHint')}</p>
        <p className="text-muted-foreground text-xs">{t('reminders.iphoneHint')}</p>
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={busy}
          onClick={() => void handleTurnOn()}
        >
          <Bell aria-hidden="true" className="size-4" />
          {t('reminders.turnOn')}
        </Button>
        {status ? (
          <p role="status" className="text-muted-foreground text-xs">
            {status}
          </p>
        ) : null}
      </CardContent>
    </Card>
  );
}
