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
  await ctx.setOffline(true);
  for(const [series,model] of [['raid',12],['formula',15]]){
    await p.tap('#'+series);await p.tap('#vehicle'+model);await p.tap('#goAuto');
    assert.ok(await p.isHidden('[data-key=nitro]'));
    if(series==='formula'){
      await p.waitForSelector('#objective:text("Vuelta 2/2")',{timeout:95000});
      assert.equal(await p.locator('#advance').count(),0);
    }
    await p.waitForSelector('#advance',{timeout:125000});
    const board=await p.innerText('#activities');console.log(series,board);
    assert.ok(board.includes('puntos')&&board.includes('Copa:'));
    if(series==='raid')for(const pilot of ['Laia Sanz','Carlos Sainz','Fernando Alonso','Henk Lategan','Akira Miura'])assert.ok(board.includes(pilot),pilot);
    if(series==='formula')assert.match(board,/Vuelta 1:.*Vuelta 2:.*Mejor vuelta:/s);
    await p.close();p=await open();
    await p.tap('#'+series);await p.tap('#continueCup');await p.tap('#goAuto');
    await p.waitForSelector('#objective:text("2/3")');
    const saved=await p.evaluate(()=>localStorage.getItem('apex-3d-progress'));
    await p.tap('#pause');await p.tap('#exitRace');await p.waitForSelector('#continueCup');
    assert.equal(await p.evaluate(()=>localStorage.getItem('apex-3d-progress')),saved);
    await p.getByText('Abandonar la copa',{exact:false}).first().tap();
    await p.getByText('Cancelar',{exact:true}).tap();await p.waitForSelector('#continueCup');
    assert.equal(await p.evaluate(()=>localStorage.getItem('apex-3d-progress')),saved);
    await p.tap('#home');
  }
  await p.tap('#raid');await p.waitForSelector('#continueCup');
  assert.deepEqual(errors,[]);console.log('PASS independent offline standings');
 }finally{await browser.close()}
})();
