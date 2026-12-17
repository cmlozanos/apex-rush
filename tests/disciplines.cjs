const {chromium}=require('playwright');
const assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME95_PATH||undefined});
 try{
  const url='http://127.0.0.1:4196/prototype/';
  const ctx=await browser.newContext({viewport:{width:1024,height:600},hasTouch:true});
  await ctx.addCookies([{name:'family-learning-profile',url,value:encodeURIComponent(JSON.stringify({version:2,level:'learner',reading:false,challenges:['addition'],expiresAt:Date.now()+600000}))}]);
  const errors=[];
  async function open(){
    const p=await ctx.newPage();p.setDefaultTimeout(10000);
    p.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
    p.on('pageerror',e=>{console.error(e);errors.push(e.message)});
    await p.goto(url);
    const [a,b]=(await p.textContent('#gate-prompt')).match(/\d+/g).map(Number);
    await p.tap(`[data-gate-key="${a+b}"]`);await p.waitForSelector('#learning-gate',{state:'detached'});
    return p;
  }
  const p=await open();
  await p.waitForFunction(()=>navigator.serviceWorker.controller?.scriptURL.endsWith('/prototype/sw.js'));
  await ctx.setOffline(true);
  const snap=async name=>{if(process.env.SNAP)await p.screenshot({path:`${process.env.SNAP}/${name}.png`})};
  for(const kind of ['dunes','kart','street']){
    await p.tap('#events');await p.tap('#event-'+kind);
    if(kind==='dunes'){
      for(const model of [16,17,18]){await p.tap('#vehicle'+model);await snap('raid-'+model);}
      await p.tap('#prepare');
    }
    await p.tap('#goManual');
    assert.equal(await p.isVisible('[data-key=nitro]'),kind==='street');
    assert.equal(await p.textContent('#speed'),'0 km/h');
    await p.keyboard.down('ArrowUp');await p.keyboard.press('Space');
    await p.waitForFunction(()=>parseInt(document.querySelector('#speed').textContent)>42);
    if(kind==='dunes'){
      await p.keyboard.down('ArrowRight');await p.waitForTimeout(1200);await p.keyboard.up('ArrowRight');
      assert.ok(await p.isHidden('#route'));assert.ok(await p.isVisible('#recover'));
    }
    await snap(kind);await p.keyboard.up('ArrowUp');
    console.log(kind,await p.innerText('#objective'),await p.innerText('#speed'));
    await p.tap('#pause');await p.tap('#resume');
    if(kind==='dunes')await p.tap('#recover');
    await p.tap('#home');
  }
  await p.tap('#formula');await p.tap('#prepare');await p.tap('#goAuto');
  await p.waitForSelector('#objective:text("Vuelta 1/2")');await snap('formula');
  await p.tap('#home');assert.deepEqual(errors,[]);console.log(browser.version(),'PASS offline modes');
 }finally{await browser.close()}
})();
