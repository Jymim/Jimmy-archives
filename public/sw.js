// Old offline helper (Supabase era) retired: slides are now kept in Cache Storage by the app itself.
self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()))
