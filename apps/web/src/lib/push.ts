import { deleteDoc, doc } from 'firebase/firestore';
import { deleteToken, getMessaging, getToken, isSupported } from 'firebase/messaging';
import { getFirebaseServices } from './firebase';

/** Stops reminders for this user on this device. */
export async function removePushToken(uid: string) {
  const vapidKey = import.meta.env.VITE_FIREBASE_VAPID_KEY;
  if (!vapidKey || !(await isSupported()) || Notification.permission !== 'granted') return;
  const serviceWorkerRegistration = await navigator.serviceWorker.getRegistration();
  if (!serviceWorkerRegistration) return;
  const { app, db } = getFirebaseServices();
  const messaging = getMessaging(app);
  const token = await getToken(messaging, { vapidKey, serviceWorkerRegistration });
  await Promise.all([
    deleteDoc(doc(db, 'users', uid, 'pushTokens', token)),
    deleteToken(messaging),
  ]);
}
