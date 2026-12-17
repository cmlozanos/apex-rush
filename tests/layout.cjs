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
        const controls=[...document.querySelectorAll('main button,#rotate button,#pad button,#pause,#recover')];
        return controls.filter(b=>{
          const r=b.getBoundingClientRect();if(!r.width)return false;
          if(b.scrollWidth>b.clientWidth+1)return true;
          return r.width<43.9||r.height<43.9||r.left<0||r.right>innerWidth+.1||r.top<0||r.bottom>innerHeight+.1||!b.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
        }).map(b=>[b.id||b.dataset.key||b.ariaLabel,b.getBoundingClientRect().toJSON()]);
      });
      if(bad.length)errors.push([label,page.viewportSize(),bad]);
      if(process.env.SNAP&&[600,1024,390,768].includes(page.viewportSize().width))await page.screenshot({path:`${process.env.SNAP}/${label}-${page.viewportSize().width}x${page.viewportSize().height}.png`});
    }
    console.log(browser.version());await open();
    await page.waitForFunction(()=>navigator.serviceWorker.controller?.scriptURL.endsWith('/prototype/sw.js'));
    await ctx.setOffline(true);await open();
    assert.ok(await page.evaluate(()=>[...document.querySelectorAll('#disciplines img')].every(i=>i.naturalWidth>0)));
    for(const [width,height] of sizes){
      await page.setViewportSize({width,height});await page.waitForTimeout(90);
      await check('menu');await page.tap('#raid');
      for(const id of [12,13,16,17,18]){
        const b=page.locator('#vehicle'+id);
        await b.tap();assert.equal(await b.getAttribute('aria-pressed'),'true');
        assert.equal(await page.textContent('#spec h3'),await page.evaluate(i=>Drive.cars[i].name,id));
        const overflow=await page.locator('#activities').evaluate(el=>[el.scrollHeight-el.clientHeight,el.scrollWidth-el.clientWidth]);
        if(overflow.some(n=>n))errors.push([width,id,overflow]);
        await check('raid');
      }
      await page.tap('#goManual');await check('drive');
      await page.tap('#pause');await check('pause');await page.tap('#resume');
      await page.tap('#home');console.log(width,height,errors.length);
    }
    for(const [width,height] of [[600,320],[768,1024]]){
      await page.setViewportSize({width,height});
      for(const id of [12,13,16,17,18])for(const auto of [true,false]){
        await page.tap('#raid');await page.tap('#vehicle'+id);
        const name=await page.textContent('#spec h3');
        await page.tap(auto?'#goAuto':'#goManual');
        assert.equal(await page.isVisible('[data-key=gas]'),!auto);
        assert.equal(await page.isVisible('#wheel'),!auto);
        assert.ok(await page.isHidden('[data-key=nitro]'));
        await page.tap('#pause');assert.ok((await page.textContent('#summary')).includes(name));
        await page.tap('#resume');await page.tap('#home');
      }
      for(const kind of ['formula','street','kart','dunes']){
        await page.tap('#'+kind);await check('select-'+kind);await page.tap('#goManual');
        await check(kind);
        assert.equal(await page.isVisible('[data-key=nitro]'),kind==='street');
        assert.equal(await page.isVisible('#recover'),kind==='dunes');
        await page.tap('#home');
      }
    }
    console.log(JSON.stringify(errors));assert.equal(errors.length,0);
  }finally{await browser.close();}
})();
