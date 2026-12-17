const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const url='http://127.0.0.1:4196/prototype/';
const sizes=[[600,320],[800,480],[960,540],[1024,600],[1024,768],[1280,800],[1366,1024],[1920,1080],[2560,1600],[600,960],[768,1024],[800,1280],[1080,1920],[390,844]];
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROME95_PATH||undefined});
  try{
    const ctx=await browser.newContext({hasTouch:true,deviceScaleFactor:1});
    const profile={version:2,level:'learner',reading:false,challenges:['addition'],expiresAt:Date.now()+600000};
    await ctx.addCookies([{name:'family-learning-profile',url,value:encodeURIComponent(JSON.stringify(profile))}]);
    const page=await ctx.newPage(),errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.on('console',e=>{if(e.type()==='error')errors.push(e.text())});
    page.setDefaultTimeout(8000);
    async function open(){
      await page.goto(url);
      const [a,b]=(await page.textContent('#gate-prompt')).match(/\d+/g).map(Number);
      await page.tap(`[data-gate-key="${a+b}"]`);await page.waitForSelector('#learning-gate',{state:'detached'});
      await page.evaluate(()=>document.fonts.ready);
    }
    async function check(label){
      const bad=await page.evaluate(()=>{
        const controls=[...document.querySelectorAll('main button,#rotate button,#pad button,#pause')];
        return controls.filter(b=>{
          const r=b.getBoundingClientRect();if(!r.width)return false;
          if(b.scrollWidth>b.clientWidth+1)return true;
          return r.width<43.9||r.height<43.9||r.left<0||r.right>innerWidth+.1||r.top<0||r.bottom>innerHeight+.1||!b.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
        }).map(b=>[b.id||b.dataset.key||b.ariaLabel,b.getBoundingClientRect().toJSON()]);
      });
      if(bad.length)errors.push([label,page.viewportSize(),bad]);
      if(process.env.SNAP)await page.screenshot({path:`${process.env.SNAP}/${label}-${page.viewportSize().width}x${page.viewportSize().height}.png`});
    }
    console.log(browser.version());await open();
    await page.waitForFunction(()=>navigator.serviceWorker.controller?.scriptURL.endsWith('/prototype/sw.js'));
    await ctx.setOffline(true);
    const models=new Set(),tracks=new Set();
    for(const [width,height] of sizes){
      await page.setViewportSize({width,height});await page.waitForTimeout(80);
      await check('menu');await page.tap('#garage');await page.tap('#next');
      models.add(await page.textContent('#name'));await check('garage');
      await page.tap('#rotate button');await page.tap('#paints button:nth-child(3)');
      await page.tap('#select');await page.tap('#tracks');await page.tap('#next');
      tracks.add(await page.textContent('#name'));await check('track');await page.tap('#select');
      await page.tap('#manual');await check('manual');
      await page.keyboard.down('ArrowUp');
      const stats=await page.evaluate(async()=>{
        const t=[];
        for(let i=0;i<(innerWidth===2560?260:150);i++)t.push(await new Promise(requestAnimationFrame));
        const a=t.slice(-79).map((v,i)=>v-t[t.length-80+i]).sort((x,y)=>x-y);
        const c=document.getElementById('view');return [c.width,c.height,a[39].toFixed(1),a[75].toFixed(1)];
      });
      console.log(width,height,...stats);await page.keyboard.up('ArrowUp');
      assert.ok(parseInt(await page.textContent('#speed'))>0);
      await page.tap('#home');await page.tap('#auto');await check('assisted');await page.tap('#home');
    }
    assert.equal(models.size,sizes.length);assert.equal(tracks.size,sizes.length);
    const model=await page.textContent('#model');await page.tap('#manual');await page.tap('#home');
    await open();assert.equal(await page.textContent('#model'),model);
    assert.equal(await page.getAttribute('#manual','aria-pressed'),'true');
    await page.tap('#garage');assert.equal(await page.getAttribute('#paints button:nth-child(3)','aria-pressed'),'true');
    console.log(JSON.stringify(errors));assert.equal(errors.length,0);
  }finally{await browser.close();}
})();
