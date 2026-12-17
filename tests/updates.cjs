const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const http=require('node:http');
const fs=require('node:fs');
const version=fs.readFileSync('prototype/sw.js','utf8').match(/const version='([a-f0-9]+)'/)[1];
let revision='previous',broken=false;
const server=http.createServer((req,res)=>{
  const file=new URL(req.url,'http://localhost').pathname.slice(1).replace(/\/$/,'/index.html');
  if(!/^[\w./-]+$/.test(file)||file.split('/').some(s=>s.startsWith('.'))||!fs.existsSync(file)||!fs.statSync(file).isFile()||broken&&file==='prototype/edges.js'){
    res.writeHead(404);res.end();return;
  }
  const type={js:'text/javascript',html:'text/html',css:'text/css',png:'image/png',webmanifest:'application/manifest+json'}[file.split('.').pop()];
  let bytes=fs.readFileSync(file);
  if(file==='prototype/sw.js'||file==='prototype/index.html')bytes=bytes.toString().replace(version,revision);
  if(file==='prototype/edges.js')bytes=`globalThis.edgeRevision='${revision}';\n`+bytes;
  res.writeHead(200,{'Content-Type':type||'application/octet-stream','Cache-Control':'max-age=86400'});res.end(bytes);
});
(async()=>{
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const browser=await chromium.launch({executablePath:process.env.CHROME95_PATH||undefined});
  try{
    const url=`http://127.0.0.1:${server.address().port}/prototype/`;
    const p=await browser.newPage();p.setDefaultTimeout(12000);
    const profile={version:2,level:'learner',reading:false,challenges:['addition'],expiresAt:Date.now()+600000};
    await p.context().addCookies([{name:'family-learning-profile',url,value:encodeURIComponent(JSON.stringify(profile))}]);
    await p.goto(url);await p.waitForFunction(()=>navigator.serviceWorker.controller);
    const [a,b]=(await p.textContent('#gate-prompt')).match(/\d+/g).map(Number);
    await p.click(`[data-gate-key="${a+b}"]`);
    await p.evaluate(async()=>{localStorage.setItem('test','keep');await caches.open('other-game');});
    assert.equal(await p.evaluate(()=>window.edgeRevision),'previous');
    await p.click('#auto');
    revision='incomplete';broken=true;
    const check=()=>p.evaluate(async()=>{
      const reg=await navigator.serviceWorker.ready;await reg.update();
      const worker=reg.installing;
      if(!worker)return reg.active.state;
      return new Promise(resolve=>worker.onstatechange=()=>{
        if(['activated','redundant'].includes(worker.state))resolve(worker.state);
      });
    });
    assert.equal(await check(),'redundant');
    assert.equal(await p.evaluate(()=>window.edgeRevision),'previous');
    revision=version;broken=false;
    assert.equal(await check(),'activated');
    await p.waitForTimeout(400);assert.equal(await p.evaluate(()=>window.edgeRevision),'previous');
    await p.click('#home');
    await p.waitForFunction(v=>window.edgeRevision===v,version);
    assert.equal(await p.evaluate(()=>localStorage.getItem('test')),'keep');
    assert.ok(await p.evaluate(()=>caches.has('other-game')));
    revision='next';
    await p.evaluate(()=>window.dispatchEvent(new Event('focus')));
    await p.waitForFunction(()=>window.edgeRevision==='next');
    await p.context().setOffline(true);await p.reload();
    await p.waitForFunction(()=>window.edgeRevision==='next');
    console.log(browser.version(),'PASS failed bundle, deferred switch, versioned nested module, offline, storage isolation');
  }finally{await browser.close();server.close();}
})().catch(e=>{server.close();console.error(e);process.exitCode=1;});
