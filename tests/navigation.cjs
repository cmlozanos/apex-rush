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
  const progress=()=>p.evaluate(()=>localStorage.getItem('apex-3d-progress'));
  const initial=await progress();
  const initialCar=await p.textContent('#model'),initialTrack=await p.textContent('#course');
  await snap('lobby');await p.tap('#garage');await snap('showroom');await p.tap('#pickerBack');
  await p.tap('#formula');await p.tap('#vehicle15');await snap('lineup');await p.tap('#goAuto');
  await p.waitForSelector('#gridStart .lit');
  assert.equal(await p.innerText('#speed'),'0 km/h');
  assert.match(await p.innerText('#objective'),/Sector 1.*0.0 s/);await snap('grid');
  await p.tap('#pause');await p.tap('#resume');await p.tap('#gridStart');
  await p.waitForFunction(()=>parseInt(document.querySelector('#speed').textContent)>5);
  await snap('race');await p.tap('#pause');await p.tap('#exitRace');await p.tap('#return');
  assert.equal(await p.textContent('#model'),initialCar);
  assert.equal(await p.textContent('#course'),initialTrack);
  for(const fromList of [false,true]){
    if(fromList)await p.tap('#events');
    await p.tap(fromList?'#event-street':'#street');
    assert.ok((await p.innerText('#intro')).includes(initialCar));
    await p.tap('#goAuto');await p.tap('#pause');await p.tap('#exitRace');
    if(fromList){await p.waitForSelector('#event-street');await p.tap('#return');}
    await p.waitForSelector('#garage');
  }
  await p.emulateMedia({reducedMotion:'reduce'});
  await p.tap('#kart');await p.tap('#goManual');assert.ok(await p.isHidden('#gridStart'));
  await p.tap('#home');await p.emulateMedia({reducedMotion:'no-preference'});
  const roster=[[12,'211','Cristina Gutiérrez','Marc Solà'],[13,'212','Laia Sanz','Maurizio Gerini'],
    [16,'225','Carlos Sainz','Daniel Oliveras'],[17,'214','Fernando Alonso','Marc Coma'],[18,'202','Henk Lategan','Brett Cummings']];
  for(const kind of ['raid','dunes']){
    await p.tap('#'+kind);
    assert.match(await p.innerText('#panelTitle'),/2027/);
    for(const [id,bib,pilot,nav] of roster){
      await p.tap('#vehicle'+id);
      const spec=await p.innerText('#spec');
      for(const expected of [bib,pilot,nav])assert.ok(spec.includes(expected),spec);
      if(kind==='raid')await snap('2027-'+id);
    }
    await p.tap('#vehicle17');await p.tap('#goManual');
    await p.keyboard.down('ArrowUp');await p.waitForFunction(()=>parseInt(document.querySelector('#speed').textContent)>20);
    await p.keyboard.press('Escape');await p.keyboard.up('ArrowUp');
    assert.ok(await p.isVisible('#exitRace'));await snap('pause-'+kind);
    await p.keyboard.press('Escape');assert.ok(await p.isVisible('#pause'));
    await p.tap('#pause');await p.tap('#exitRace');
    assert.ok(await p.isVisible('#vehicle17'));assert.equal(await p.getAttribute('#vehicle17','aria-pressed'),'true');
    await p.tap('#return');assert.equal(await progress(),initial);
  }
  await p.setViewportSize({width:600,height:320});
  for(const id of ['garage','tracks']){
    const el=id==='garage'?'#model':'#course';const old=await p.textContent(el);
    await p.tap('#'+id);await snap(id+'-back');await p.tap('#next');await p.tap('#pickerBack');
    assert.equal(await p.textContent(el),old);
  }
  await p.tap('#events');await p.tap('#event-raid');await p.tap('#return');
  assert.ok(await p.isVisible('#event-raid'));await p.keyboard.press('Escape');
  await p.tap('#career');await p.tap('#continue');await p.tap('#goAuto');
  await p.tap('#pause');await p.tap('#exitRace');await p.waitForSelector('#continue');
  await p.tap('#return');assert.equal(await progress(),initial);
  await p.tap('#manual');await p.tap('#pause');await p.tap('#exitRace');await p.waitForSelector('#garage');
  assert.deepEqual(errors,[]);console.log(browser.version(),'PASS crews, pause, escape, picker cancel, exit and no rewards');
 }finally{await browser.close()}
})();
