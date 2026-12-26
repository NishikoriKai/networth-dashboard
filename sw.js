const CACHE = 'nexo-v6';
const ASSETS = [
  '/networth-dashboard/',
  '/networth-dashboard/index.html',
  '/networth-dashboard/manifest.json',
  '/networth-dashboard/icon.png',
];

self.addEventListener('install', e => {
  e.waitUntil(
    // cache:'reload' 略過瀏覽器的 HTTP 快取，確保存進去的是伺服器上的最新檔案
    caches.open(CACHE).then(c => c.addAll(ASSETS.map(u => new Request(u, {cache:'reload'})))).catch(() => {})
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
      // no-cache：每次都向伺服器確認有沒有新版，不用手機裡暫存的舊網頁；遇到轉址就照原本的請求走
      fetch(e.request.url, {cache:'no-cache', credentials:'same-origin'})
        .then(res => res.redirected ? fetch(e.request) : res)
        .then(res => {
        if(res && res.ok){
          const copy = res.clone();
          caches.open(CACHE).then(c => c.put(e.request, copy)).catch(() => {});
        }
        return res;
      }).catch(() => caches.match(e.request).then(c => c || caches.match('/networth-dashboard/index.html')))
    );
    return;
  }
  e.respondWith(
    caches.match(e.request).then(cached => cached || fetch(e.request).catch(() => cached))
  );
});
