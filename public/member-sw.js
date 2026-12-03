// Network-only: never cache member data, API responses or authenticated pages.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', event => event.waitUntil(self.clients.claim()));
self.addEventListener('fetch', event => {
  if (event.request.mode === 'navigate' && new URL(event.request.url).searchParams.has('member-app')) {
    event.respondWith(fetch(event.request).catch(() => new Response('<!doctype html><html lang="ar" dir="rtl"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>LIFE GYM</title><body style="background:#0A0D0B;color:white;font-family:sans-serif;text-align:center;padding:3rem"><h1>LIFE GYM</h1><p>يرجى الاتصال بالإنترنت ثم إعادة فتح التطبيق.</p></body></html>', {headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'}})));
  }
});