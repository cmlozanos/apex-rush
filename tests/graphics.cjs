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
    p.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
    await p.goto(url);await unlock();
    const snap=async name=>{if(process.env.SNAP)await p.screenshot({path:process.env.SNAP+'/'+name+'.png'})};
    async function adults(){
      await p.tap('#adults');assert.equal(await p.isVisible('#quality'),false);
      const [a,b]=(await p.textContent('#gate-label')).match(/\d+/g).map(Number);
      await p.fill('#answer',String(a*b));await p.press('#answer','Enter');
      await p.waitForSelector('#quality');
    }
    await adults();await snap('settings');await p.tap('#close');
    await p.tap('#garage');
    const pictures=new Set();
    for(let i=0;i<20;i++){
      pictures.add(require('crypto').createHash('sha256').update(await p.locator('#view').screenshot()).digest('hex'));
      await snap('model'+i);await p.tap('#next');
    }
    assert.equal(pictures.size,20);await p.tap('#select');await p.tap('#tracks');
    for(let i=0;i<24;i++){await snap('world'+i);await p.tap('#next');}
    await p.tap('#select');
    await p.setViewportSize({width:1600,height:1000});
    for(const profile of ['0','1','2','3','auto']){
      await adults();await p.selectOption('#quality',profile);await p.tap('#close');
      await p.tap('#auto');
      const sample=await p.evaluate(async()=>{
        const el=document.querySelector('#view'),gl=el.getContext('webgl');
        const t=[];for(let i=0;i<90;i++)t.push(await new Promise(requestAnimationFrame));
        const a=t.slice(30).map((v,i)=>v-t[i+29]).sort((a,b)=>a-b);
        return [el.width,el.height,gl.getContextAttributes().antialias,gl.getError(),a[29].toFixed(1),a[56].toFixed(1)];
      });
      await snap("quality"+profile);
      console.log(browser.version(),profile,sample);assert.equal(sample[3],0);
      if(profile!=='auto')assert.ok(Math.abs(sample[0]*sample[1]-[320000,576000,921600,1440000][profile])<3000);
      await p.tap('#home');
    }
    await p.setViewportSize({width:1024,height:600});await p.tap('#auto');
    const cdp=await context.newCDPSession(p);
    for(const [type,x] of [['touchStart',520],['touchMove',360],['touchEnd',0]]){
      await cdp.send('Input.dispatchTouchEvent',{type,touchPoints:x?[{x,y:300}]:[]});
    }
    await p.waitForSelector('#draft',{timeout:6500});
    await p.waitForSelector('#reserve',{timeout:3000});
    const charge=await p.textContent('#reserve');assert.ok(parseInt(charge)>100);
    await p.keyboard.press('Space');
    await p.waitForFunction(n=>parseInt(document.querySelector('#reserve').textContent)>n&&document.querySelector('#cue').textContent.includes('Nitro'),parseInt(charge),{timeout:2500});
    console.log('Turbo in wake:',charge,'→',await p.textContent('#reserve'));
    await snap('draft');
    await p.waitForSelector('#draft',{state:'hidden'});
    assert.deepEqual(errors,[]);console.log('PASS profiles, models and wake');
  }finally{await browser.close()}
})();
