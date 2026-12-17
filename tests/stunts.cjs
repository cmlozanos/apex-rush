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
    await p.tap('#manual');
    await p.waitForTimeout(600);assert.equal(await p.textContent('#speed'),'0 km/h');
    await p.keyboard.down('ArrowUp');
    const cdp=await context.newCDPSession(p);
    const points=[];
    for(const key of ['steer','brake']){
      const b=await p.locator(`[data-key=${key}]`).boundingBox();
      points.push({x:b.x+b.width/2,y:b.y+b.height/2,id:points.length+1});
    }
    await p.waitForFunction(()=>parseInt(document.querySelector('#speed').textContent)>90);
    await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:points});
    points[0].x+=45;
    await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:points});
    await p.waitForFunction(()=>document.querySelector('#cue').textContent.includes('Derrape'));
    await shot('drift');await cdp.send('Input.dispatchTouchEvent',{type:'touchCancel',touchPoints:[]});
    assert.equal(await p.locator('.down:not([data-key=gas])').count(),0);
    assert.equal(await p.locator('[data-key=gas].down').count(),1);
    await p.keyboard.up('ArrowUp');await p.tap('#home');await p.tap('#manual');
    const contacts=[];
    for(const key of ['steer','gas','nitro']){
      const b=await p.locator(`[data-key=${key}]`).boundingBox();
      contacts.push({x:b.x+b.width/2,y:b.y+b.height/2,id:contacts.length+1});
    }
    const touch=type=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:contacts});
    await touch('touchStart');
    await p.waitForFunction(()=>parseInt(document.querySelector('#speed').textContent)>12);
    assert.equal(await p.textContent('#cue'),'');
    contacts[0].x+=20;contacts[2].y-=65;await touch('touchMove');
    await p.waitForFunction(()=>{
      const value=Number(document.querySelector('#wheel').getAttribute('aria-valuenow'));
      return value>0&&value<60;
    });
    await p.waitForFunction(()=>document.querySelector('#cue').textContent.includes('Nitro'));
    contacts[0].x+=100;await touch('touchMove');
    await p.waitForFunction(()=>document.querySelector('#wheel').getAttribute('aria-valuenow')==='100');
    await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    await p.waitForFunction(()=>document.querySelector('#wheel').getAttribute('aria-valuenow')==='0');
    assert.equal(await p.locator('.down').count(),0);
    await touch('touchStart');await p.waitForSelector('[data-key=gas].down');await p.setViewportSize({width:600,height:1024});
    await p.waitForFunction(()=>!document.querySelector('.down'));
    await cdp.send('Input.dispatchTouchEvent',{type:'touchCancel',touchPoints:[]});
    await p.setViewportSize({width:1024,height:600});
    await p.tap('#home');await p.tap('#auto');
    assert.equal(await p.locator('#pad button:visible').count(),2);
    console.log('Manual, wheel, pedals, turbo, cancellation and rotation OK');
    const waitD=d=>p.waitForFunction(d=>parseFloat(document.querySelector('#route div').style.transform.split('(')[1])*2400>d,d,{timeout:36000});
    for(const [d,key,word] of [[391,'ArrowRight','Salto'],[1539,'ArrowLeft','Tirabuzón']]){
      await waitD(d);const dx=key==='ArrowRight'?110:-110;
      for(const [type,x] of [['touchStart',500],['touchMove',500+dx],['touchEnd',0]]){
        await cdp.send('Input.dispatchTouchEvent',{type,touchPoints:x?[{x,y:300}]:[]});
      }
      await p.waitForFunction(word=>document.querySelector('#cue').textContent.includes(word),word,{timeout:2500});
      await p.waitForTimeout(620);await shot('jump'+d);console.log(word,'OK');
    }
    assert.deepEqual(errors,[]);
  }finally{await browser.close()}
})();
