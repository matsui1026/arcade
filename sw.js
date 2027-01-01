/* 電波がなくても遊べるようにする。いつも通信を先に試し、つながらない時（または 5 秒待っても返らない時）だけ、
   前に開いた時の写しを使う。だから新しい版を出せば、次に開いた時にそのまま新しくなる。 */
const C='arcade-15';
const CORE=['./','index.html','shared/apple.css','shared/kit.js','shared/sync.js','shared/party.js','shared/avatar.js','shared/cup.js','shared/net.js','shared/room.js','shared/link.js','shared/stage3d.js','shared/versus.js','shared/board.js','shared/world.js','shared/human.js','shared/cute.js','shared/arena.js','shared/diamond.js','shared/court.js','shared/race.js','shared/trail.js','shared/oval.js','shared/bike.js','shared/vendor/three.min.js','shared/vendor/cannon.min.js','assets/icon-192.png','manifest.webmanifest'];
self.addEventListener('install',e=>{self.skipWaiting();e.waitUntil(caches.open(C).then(c=>Promise.all(CORE.map(u=>c.add(u).catch(()=>{})))))});
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(L=>Promise.all(L.filter(k=>k.startsWith('arcade-')&&k!==C).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{const r=e.request,u=new URL(r.url);if(r.method!=='GET'||u.origin!==location.origin||!u.href.startsWith(self.registration.scope))return;
  e.respondWith((async()=>{const c=await caches.open(C);const net=fetch(r).then(q=>{if(q.ok&&q.status===200)c.put(r,q.clone()).catch(()=>{});return q});
    try{return await Promise.race([net,new Promise((_,no)=>setTimeout(()=>no(new Error('slow')),5000))])}
    catch(x){const h=await c.match(r,{ignoreSearch:true});if(h){net.catch(()=>{});return h}return net}})())});
