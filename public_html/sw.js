/* DENTIK — سرویس‌ورکر برای نصب به‌صورت وب‌اپلیکیشن. چیزی کش نمی‌شود: همهٔ درخواست‌ها مستقیم به سرور می‌روند (داده همیشه تازه). */
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
