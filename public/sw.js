const VERSAO = 'taskly-v1';
const ESTATICOS = [
  '/',
  '/manifest.webmanifest',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
  '/textura.jpg'
];
 
self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(VERSAO)
      
      .then(cache => Promise.allSettled(ESTATICOS.map(url => cache.add(url))))
      .then(() => self.skipWaiting())
  );
});
 
self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(chaves => Promise.all(chaves.filter(c => c !== VERSAO).map(c => caches.delete(c))))
      .then(() => self.clients.claim())
  );
});
 
self.addEventListener('fetch', event => {
  const req = event.request;
  const url = new URL(req.url);
 
  
  if (req.method !== 'GET' || url.origin !== self.location.origin) return;
  if (url.pathname.startsWith('/api/')) return;
 
  
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then(resp => {
          const copia = resp.clone();
          caches.open(VERSAO).then(c => c.put('/', copia));
          return resp;
        })
        .catch(() => caches.match('/'))
    );
    return;
  }
 
  
  event.respondWith(
    caches.match(req).then(guardado => {
      const rede = fetch(req)
        .then(resp => {
          if (resp.ok) {
            const copia = resp.clone();
            caches.open(VERSAO).then(c => c.put(req, copia));
          }
          return resp;
        })
        .catch(() => guardado);
      return guardado || rede;
    })
  );
});
 