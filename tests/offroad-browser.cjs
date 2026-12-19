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
  for(const [series,model] of [['raid',12],['formula',15]]){
    await p.tap('#'+series);await p.tap('#vehicle'+model);await p.tap('#goAuto');
    await p.waitForSelector('#gridStart',{state:'hidden'});
    const cdp=await ctx.newCDPSession(p);
    for(let n=0;n<4;n++)for(const [type,x] of [['touchStart',380],['touchMove',500],['touchEnd',0]]){
      await cdp.send('Input.dispatchTouchEvent',{type,touchPoints:x?[{x,y:300}]:[]});
    }
    await p.waitForSelector(series==='raid'?'#objective:text("tierra")':'#objective:text("grava")',{timeout:13000});
    console.log(series,await p.innerText('#objective'),await p.innerText('#speed'));
    if(process.env.SNAP)await p.screenshot({path:`${process.env.SNAP}/${series}-offroad.png`});
    await p.waitForSelector(series==='raid'?'#objective:text("arena")':'#objective:text("asfalto")');
    assert.equal(await p.evaluate(()=>document.getElementById('view').getContext('webgl').getError()),0);
    await cdp.detach();await p.tap('#home');
  }
  assert.deepEqual(errors,[]);console.log('PASS offroad gestures and recovery');
 }finally{await browser.close()}
})();
