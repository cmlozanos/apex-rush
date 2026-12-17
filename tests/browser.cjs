const {chromium}=require('playwright');
const assert=require('node:assert/strict');
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROME95_PATH||undefined});
  try{
    const url='http://127.0.0.1:4196/';
    const context=await browser.newContext({viewport:{width:1024,height:600},hasTouch:true});
    await context.addCookies([{name:'family-learning-profile',url,value:encodeURIComponent(JSON.stringify({version:2,level:'learner',reading:false,challenges:['addition'],expiresAt:Date.now()+600000}))}]);
    const p=await context.newPage(),errors=[];
    p.setDefaultTimeout(8000);
    p.on('pageerror',e=>{console.error(e);errors.push(e.message)});
    async function unlock(){
      const [a,b]=(await p.locator('#gate-prompt').textContent()).match(/\d+/g).map(Number);
      await p.tap(`[data-gate-key="${a+b}"]`);
      await p.waitForSelector('#learning-gate',{state:'detached'});
    }
    await p.goto(url);await unlock();
    console.log(browser.version(),'unlocked');
    await p.waitForFunction(()=>navigator.serviceWorker.controller);
    await context.setOffline(true);await p.reload();await unlock();
    console.log('offline reload OK');
    for(const [width,height] of [[600,320],[360,640],[1024,600]]){
      await p.setViewportSize({width,height});
      for(const b of await p.locator('#cars button,#start').all()){
        const r=await b.boundingBox();assert(r.y>=0&&r.y+r.height<=height,JSON.stringify(r));
      }
    }
    async function snap(name){if(process.env.SNAP)await p.screenshot({path:process.env.SNAP+'/'+name+'.png'});}
    await snap('garage');await p.locator('#cars button').nth(1).tap();await p.tap('#start');
    await p.waitForFunction(()=>parseInt(document.querySelector('#speed').textContent)>40);
    await snap('road');await p.tap('#pause');await p.tap('#again');
    const cdp=await context.newCDPSession(p);
    const points=[];
    for(const key of ['right','nitro']){
      const box=await p.locator(`[data-key=${key}]`).boundingBox();
      points.push({x:box.x+box.width/2,y:box.y+box.height/2,id:points.length+1});
    }
    await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:points});
    await p.waitForFunction(()=>document.querySelectorAll('.down').length===2&&document.querySelector('#hint').textContent.includes('Nitro'));
    await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    await p.waitForFunction(()=>!document.querySelector('.down'));
    await p.locator('#adults').tap();const speed=await p.textContent('#speed');
    await p.waitForTimeout(350);assert.equal(await p.textContent('#speed'),speed);
    await p.locator('#close').tap();console.log('pause, multitouch, adult OK');
    await p.waitForSelector('#hint:text("Salto")',{timeout:22000});await snap('jump');
    await p.waitForSelector('#hint:text("Atajo")',{timeout:22000});await p.keyboard.down('ArrowRight');
    await p.waitForSelector('#hint:text("¡Atajo!")');await p.keyboard.up('ArrowRight');
    await p.waitForTimeout(11500);await snap('tunnel');
    await p.waitForSelector('#title:text("¡Meta!")',{timeout:44000});
    console.log(await p.textContent('#result'));assert.equal(await p.locator('#points').textContent(),'10');
    await p.tap('#again');await p.tap('#home');await p.waitForSelector('#garage');
    assert.deepEqual(errors,[]);console.log('PASS');
  }finally{await browser.close()}
})();
