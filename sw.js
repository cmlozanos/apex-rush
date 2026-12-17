const cacheName='apex-rush-v1';
importScripts('./reading-words.js');
const files=['./','index.html','style.css','manifest.webmanifest','icon-192.png','icon-512.png',
  'family-v2/family.css','family-v2/family.js','family-v2/playwrite-es.ttf','family-v2/OFL.txt',
  'learning-gate.js','learning-profile.js','reading-words.js','READING_ASSETS.md','READING_WORDS.md',
  'src/race.js','src/coast.js','src/cars.js','src/main.js'];
for(const item of self.LearningWords)files.push('reading-images/'+item.id+'.png');
self.addEventListener('install',event=>event.waitUntil(caches.open(cacheName).then(cache=>cache.addAll(files))));
self.addEventListener('activate',event=>event.waitUntil(self.clients.claim()));
self.addEventListener('fetch',event=>{
  if(event.request.method!=='GET'||!event.request.url.startsWith(self.registration.scope))return;
  event.respondWith(caches.open(cacheName).then(async cache=>{
    const cached=await cache.match(event.request,{ignoreSearch:event.request.mode==='navigate'});
    return cached||fetch(event.request);
  }));
});
