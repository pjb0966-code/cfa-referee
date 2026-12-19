// 앱 껍데기 캐시: 새 버전은 온라인일 때 바로 받아 오고, 끊기면 저장된 화면을 보여 줍니다.
const C='cfa-v5';
const SHELL=['./','index.html','config.js','fb.js','manifest.webmanifest','icon-192.png','icon-512.png','vendor/firebase-app-compat.js','vendor/firebase-auth-compat.js','vendor/firebase-firestore-compat.js'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(C).then(c=>c.addAll(SHELL)).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==C).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);if(e.request.method!=='GET'||u.origin!==location.origin)return;
  const save=r=>{if(r&&r.ok){const cp=r.clone();caches.open(C).then(c=>c.put(e.request,cp))}return r};
  // 라이브러리·아이콘은 바뀌지 않으니 저장본을 바로 씁니다(빠르게 열림)
  if(/\/vendor\/|\.png$|manifest/.test(u.pathname)){e.respondWith(caches.match(e.request).then(c=>c||fetch(e.request).then(save)));return}
  // 화면 코드는 항상 서버에서 새로 받습니다(브라우저 임시 저장 무시). 인터넷이 끊겼을 때만 저장본을 씁니다.
  e.respondWith(fetch(e.request.mode==='navigate'?u.href:e.request,{cache:'no-store',credentials:'same-origin'}).then(save).catch(()=>caches.match(e.request,{ignoreSearch:true}).then(c=>c||caches.match('index.html'))))});
