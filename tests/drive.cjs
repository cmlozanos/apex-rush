const {chromium}=require('playwright');
const assert=require('node:assert/strict');
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROME95_PATH||undefined});
  try{
    const url='http://127.0.0.1:4196/prototype/';
    const context=await browser.newContext({viewport:{width:1024,height:600},hasTouch:true});
    await context.addCookies([{name:'family-learning-profile',url,value:encodeURIComponent(JSON.stringify({version:2,level:'learner',reading:false,challenges:['addition'],expiresAt:Date.now()+600000}))}]);
    const p=await context.newPage(),errors=[];
    p.setDefaultTimeout(15000);
    p.on('pageerror',e=>{console.error(e);errors.push(e.message)});
    async function unlock(){
      const [a,b]=(await p.locator('#gate-prompt').textContent()).match(/\d+/g).map(Number);
      await p.tap(`[data-gate-key="${a+b}"]`);
      await p.waitForSelector('#learning-gate',{state:'detached'});
    }
    await p.goto(url);await unlock();
    console.log(browser.version(),'unlocked');
    const shot=async name=>{if(process.env.SNAP)await p.screenshot({path:`${process.env.SNAP}/${name}.png`});};
    await p.waitForFunction(()=>navigator.serviceWorker.controller?.scriptURL.endsWith('/prototype/sw.js'));
    await context.setOffline(true);await p.reload();await unlock();await shot('grid');
    await p.tap('#auto');await p.waitForTimeout(850);await shot('go');
    await p.tap('#pause');await p.tap('#resume');
    const turbo=await p.locator('[data-key=nitro]').boundingBox();
    const startX=turbo.x+turbo.width/2;
    await p.mouse.move(startX,turbo.y+turbo.height*.6);await p.mouse.down();
    await p.mouse.move(startX,turbo.y+5);await p.mouse.up();
    await p.waitForFunction(()=>document.querySelector("#cue").textContent.includes("Nitro ahora"));await p.keyboard.press('Space');
    await p.waitForSelector('#cue:text("Perfecto")');await shot('nitro');
    await p.tap('#adults');const stopped=await p.textContent('#speed');await p.waitForTimeout(400);
    assert.equal(stopped,await p.textContent('#speed'));await p.tap('#close');
    await p.waitForSelector('#cue:text("Rampa")');
    console.log('frame intervals ms',await p.evaluate(async()=>{
      const times=[];
      for(let i=0;i<60;i++)times.push(await new Promise(requestAnimationFrame));
      const intervals=times.slice(1).map((n,i)=>n-times[i]).sort((a,b)=>a-b);
      return [intervals[29],intervals[56]];
    }));
    await shot('ramp');
    await p.waitForSelector('#cue:text("Desvío")');const cdp=await context.newCDPSession(p);
    for(const [type,x] of [['touchStart',520],['touchMove',380],['touchEnd',0]]){
      await cdp.send('Input.dispatchTouchEvent',{type,touchPoints:x?[{x,y:300}]:[]});
    }
    await p.waitForFunction(()=>document.querySelector('#cue').textContent==='Desvío');await shot('fork');
    await p.waitForSelector('#summary:text("Meta")',{timeout:65000});
    console.log(await p.textContent('#summary'));assert.equal(await p.textContent('#points'),'10');
    await p.tap('#manual');await p.keyboard.down('ArrowUp');await p.waitForTimeout(2200);await p.keyboard.up('ArrowUp');
    await p.keyboard.press('ArrowDown');await p.waitForTimeout(110);await p.keyboard.press('ArrowDown');
    await p.waitForSelector('#cue:text("360")');await p.tap('#home');await p.waitForSelector('#auto');
    // Tiburón starts behind Cometa. One ordinary swipe, no steering or tricks.
    await p.tap('#garage');
    for(let i=0;i<6;i++)await p.tap('#next');
    assert.equal(await p.textContent('#name'),'Tiburón');
    await p.tap('#select');await p.tap('#auto');
    await p.waitForFunction(()=>parseFloat(document.querySelector('#route div').style.transform.split('(')[1])>=.5,null,{timeout:50000});
    assert.match(await p.textContent('#rank'),/^2º/);
    for(const [type,y] of [['touchStart',.65],['touchMove',.12],['touchEnd',0]]){
      const touchPoints=y?[{x:startX,y:turbo.y+turbo.height*y}]:[];
      await cdp.send('Input.dispatchTouchEvent',{type,touchPoints});
    }
    await p.waitForSelector('#rank:text("1º")',{timeout:20000});await shot('pass');
    await p.waitForSelector('#summary:text("Meta")',{timeout:40000});
    assert.match(await p.textContent('#summary'),/1º/);
    console.log('Tiburón vs Cometa:',await p.textContent('#summary'));
    assert.deepEqual(errors,[]);console.log('PASS offline + nitro + adults + finish + manual + 360');
  }finally{await browser.close()}
})();
