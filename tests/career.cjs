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
    p.on('pageerror',e=>{console.error(e);errors.push(e.message)});
    await p.goto(url);
    const [a,b]=(await p.textContent('#gate-prompt')).match(/\d+/g).map(Number);
    await p.tap(`[data-gate-key="${a+b}"]`);await p.waitForSelector('#learning-gate',{state:'detached'});
    return p;
  }
  let p=await open();
  await p.waitForFunction(()=>navigator.serviceWorker.controller?.scriptURL.endsWith('/prototype/sw.js'));
  await ctx.setOffline(true);await p.tap('#career');assert.ok(await p.isDisabled('#level2'));
  await p.tap('#continue');await p.tap('#goAuto');
  await p.waitForSelector('#advance',{timeout:105000});
  console.log(browser.version(),await p.innerText('#activities'));
  if(process.env.SNAP)await p.screenshot({path:process.env.SNAP+'/result.png'});
  await p.tap('#advance');await p.waitForSelector('#panelTitle:text("Fase 2")');
  assert.ok(await p.isHidden('#race'));await p.tap('#goAuto');await p.waitForSelector('#objective:text("Fase 2")');
  await p.close();p=await open();await p.tap('#career');
  assert.ok(await p.isEnabled('#level2'));assert.ok(await p.isDisabled('#level3'));
  await p.tap('#home');await p.tap('#workshop');await p.tap('#part-engine');
  await p.waitForSelector('#part-engine:text("1/3")');await p.tap('#home');
  for(const [mode,first] of [['raid',12],['formula',14]]){
    await p.tap('#'+mode);await p.tap('#vehicle'+(first+1));await p.tap('#goAuto');
    await p.waitForSelector(mode==='raid'?'#objective:text("Baliza")':'#objective:text("Sector")');
    await p.waitForFunction(()=>parseInt(document.querySelector('#speed').textContent)>55);
    await p.tap('#home');
  }
  await p.tap('#events');assert.equal(await p.locator('#choices button').count(),17);
  await p.tap('#event-free');await p.tap('#goManual');await p.waitForTimeout(300);
  assert.equal(await p.textContent('#speed'),'0 km/h');await p.tap('#home');
  assert.deepEqual(errors,[]);console.log('PASS offline progress/advance/reopen, tuning, raid, formula and free');
 }finally{await browser.close()}
})();
