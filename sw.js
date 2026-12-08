const CACHE='groupes-foot-v31';
const ASSETS=["./","./index.html","./app.js","./sync.js","./style.css","./manifest.webmanifest","./icon-192.png","./icon-512.png","./icon-192-maskable.png","./icon-512-maskable.png","./icon.svg"];
// Installation : on force le rechargement réseau (jamais le cache HTTP du navigateur) pour ne pas figer d'anciens fichiers.
self.addEventListener('install',e=>e.waitUntil(
  caches.open(CACHE)
    .then(c=>Promise.all(ASSETS.map(u=>fetch(u,{cache:'reload'}).then(r=>{if(!r.ok)throw new Error(u);return c.put(u,r)}))))
    .then(()=>self.skipWaiting())
));
self.addEventListener('activate',e=>e.waitUntil(
  caches.keys().then(keys=>Promise.all(keys.filter(k=>k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())
));
// Réseau d'abord (toujours la dernière version en ligne), cache en secours hors ligne ou si le réseau est trop lent (4 s).
self.addEventListener('fetch',e=>{
  const req=e.request;
  if(req.method!=='GET'||new URL(req.url).origin!==location.origin)return;
  const net=fetch(req.url,{cache:'no-cache'}).then(res=>{
    if(res&&res.ok){const copy=res.clone();caches.open(CACHE).then(c=>c.put(req,copy))}
    return res;
  });
  const slow=new Promise((_,rej)=>setTimeout(()=>rej(new Error('lent')),4000));
  e.respondWith(Promise.race([net,slow]).catch(()=>caches.match(req,{ignoreSearch:true}).then(r=>r||net.catch(()=>caches.match('./index.html')))));
});
