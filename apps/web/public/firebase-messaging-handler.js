/* global self, clients */
self.addEventListener('push', (event) => {
  let payload = {};
  try {
    payload = event.data ? event.data.json() : {};
  } catch {
    payload = {};
  }
  const notification = payload.notification || {};
  const data = payload.data || {};
  const title = notification.title || data.title || 'Waymark';
  const body = notification.body || data.body || '';
  const url = data.url || (data.taskId ? `/now?task=${encodeURIComponent(data.taskId)}` : '/now');
  event.waitUntil(
    self.registration.showNotification(title, {
      body,
      icon: '/pwa-192x192.png',
      badge: '/pwa-64x64.png',
      data: { url },
    }),
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const targetUrl = (event.notification.data && event.notification.data.url) || '/now';
  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windowClients) => {
      for (const client of windowClients) {
        if ('focus' in client) {
          return client.navigate(targetUrl).then((c) => (c ? c.focus() : client.focus()));
        }
      }
      return clients.openWindow(targetUrl);
    }),
  );
});
