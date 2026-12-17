importScripts('../reading-words.js');
const name='apex-3d-5';
const paths=['./','index.html','race.css','main.js','controls.js','selection.js','quality.js','edges.js','ride.js','wake.js','world.js','physics.js','car.js','three.module.js','THREE-LICENSE.txt','manifest.webmanifest',
  '../learning-gate.js','../learning-profile.js','../reading-words.js','../READING_ASSETS.md','../READING_WORDS.md','../icon-192.png','../icon-512.png',
  '../family-v2/family.js','../family-v2/family.css','../family-v2/playwrite-es.ttf','../family-v2/OFL.txt',
  ...self.LearningWords.map(w=>'../reading-images/'+w.id+'.png')];
const urls=new Set(paths.map(path=>new URL(path,self.location).href));
self.addEventListener('install',e=>e.waitUntil(caches.open(name).then(cache=>cache.addAll([...urls]))));
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
self.addEventListener('fetch',e=>{
  if(e.request.method==='GET'&&urls.has(e.request.url))e.respondWith(caches.open(name).then(async cache=>(await cache.match(e.request))||fetch(e.request)));
});
