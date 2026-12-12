const CACHE = 'nexo-v3';
const ASSETS = [
  '/networth-dashboard/',
  '/networth-dashboard/index.html',
  '/networth-dashboard/manifest.json',
  '/networth-dashboard/icon.png',
];

self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(CACHE).then(c => c.addAll(ASSETS)).catch(() => {})
  );
  self.skipWaiting();
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys().then(keys =>
      Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', e => {
  if(e.request.url.includes('supabase') || e.request.url.includes('googleapis') || e.request.url.includes('er-api')) {
    return;
  }
  // 網頁本身先抓網路上的新版，離線時才用快取；圖示等其他檔案沿用快取優先
  const isPage = e.request.mode === 'navigate' || e.request.url.endsWith('/index.html') || e.request.url.endsWith('/networth-dashboard/');
  if(isPage){
    e.respondWith(
      fetch(e.request).then(res => {
        const copy = res.clone();
        caches.open(CACHE).then(c => c.put(e.request, copy)).catch(() => {});
        return res;
      }).catch(() => caches.match(e.request).then(c => c || caches.match('/networth-dashboard/index.html')))
    );
    return;
  }
  e.respondWith(
    caches.match(e.request).then(cached => cached || fetch(e.request).catch(() => cached))
  );
});
