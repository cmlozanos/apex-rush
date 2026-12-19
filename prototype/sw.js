importScripts('../reading-words.js');
const version='e967542aa6e56a12';
const name='apex-3d-'+version;
const paths=['./','index.html','race.css','flow.css','covers/raid.webp','covers/formula.webp','covers/dunes.webp','covers/kart.webp','covers/street.webp','main.js','minimap.js','hub.js','progress.js','events.js','updates.js','controls.js','selection.js','quality.js','edges.js','ride.js','dunes.js','wake.js','world.js','surfaces.js','physics.js','car.js','three.module.js','THREE-LICENSE.txt','manifest.webmanifest',
  '../learning-gate.js','../learning-profile.js','../reading-words.js','../READING_ASSETS.md','../READING_WORDS.md','../icon-192.png','../icon-512.png',
  '../family-v2/family.js','../family-v2/family.css','../family-v2/playwrite-es.ttf','../family-v2/OFL.txt',
  ...self.LearningWords.map(w=>'../reading-images/'+w.id+'.png')];
const urls=new Set(paths.map(path=>new URL(path,self.location).href));
self.addEventListener('install',event=>event.waitUntil((async()=>{
  const cache=await caches.open(name);
  // Bypass the HTTP cache for the complete graph, including nested ES imports.
  await cache.addAll([...urls].map(url=>new Request(url,{cache:'reload'})));
  await self.skipWaiting();
})()));
self.addEventListener('activate',event=>event.waitUntil(self.clients.claim()));
self.addEventListener('message',event=>{
  if(event.data==='apex-3d:version')event.source?.postMessage({type:event.data,version});
});
self.addEventListener('fetch',event=>{
  const request=event.request;
  if(request.method!=='GET')return;
  const url=new URL(request.url);
  if(request.mode==='navigate')url.search='';
  if(!urls.has(url.href))return;
  event.respondWith(caches.open(name).then(async cache=>(await cache.match(url.href))||fetch(request)));
});
