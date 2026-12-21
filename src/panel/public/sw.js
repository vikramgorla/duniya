// The panel's service worker (102): shows a notification the server sent and opens the panel when it is tapped. It never
// touches the panel's requests, so nothing is cached here.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('push', (e) => {
  const { title = 'Duniya', body = '', url = '/' } = e.data?.json() || {};
  e.waitUntil(self.registration.showNotification(title, { body, icon: '/icons/icon-192.png', badge: '/icons/icon-192.png', data: { url } }));
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const url = new URL(e.notification.data?.url || '/', self.location.origin);
  if (url.origin !== self.location.origin) return;
  e.waitUntil(self.clients.matchAll({ type: 'window' }).then(async (open) => {
    if (!open.length) return self.clients.openWindow(url.href);
    const panel = await open[0].focus();
    return panel.navigate(url.href);
  }));
});
