const assert=require('node:assert/strict');
const {chromium}=require('playwright');
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROME95_PATH||undefined});
  try{
    const url='http://127.0.0.1:4196/prototype/';
    const ctx=await browser.newContext({viewport:{width:1024,height:600},hasTouch:true});
    await ctx.addCookies([{name:'family-learning-profile',url,value:encodeURIComponent(JSON.stringify({version:2,level:'learner',reading:false,challenges:['addition'],expiresAt:Date.now()+600000}))}]);
    const p=await ctx.newPage(),errors=[];
    p.on('pageerror',e=>errors.push(e.message));
    p.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
    await p.goto(url);
    const [a,b]=(await p.textContent('#gate-prompt')).match(/\d+/g).map(Number);
    await p.tap(`[data-gate-key="${a+b}"]`);await p.waitForSelector('#learning-gate',{state:'detached'});
    await p.waitForFunction(()=>navigator.serviceWorker.controller?.scriptURL.endsWith('/prototype/sw.js'));
    await ctx.setOffline(true);
    const result=await p.evaluate(async()=>{
      const T=await import('./three.module.js'),{car}=await import('./car.js');
      const canvas=document.createElement('canvas'),context=canvas.getContext('webgl');
      const renderer=new T.WebGLRenderer({canvas,context});renderer.setSize(420,240);
      const scene=new T.Scene(),camera=new T.PerspectiveCamera(34,420/240,.1,30);
      camera.position.set(5,1.6,-3);camera.lookAt(0,.6,0);
      const failures=[];
      for(let m=0;m<20;m++){
        const model=car(T,Drive.cars[m].color,m,1);scene.add(model);
        model.userData.flames.visible=false;
        function render(distance,turn){
          model.userData.setWheels(distance,turn);renderer.render(scene,camera);
          if(renderer.info.render.calls!==1||context.getError())throw Error('Unexpected WebGL batch');
          return canvas.toDataURL();
        }
        const still=render(0,0),moving=render(.09,0),reverse=render(-.09,0),turn=render(0,1);
        if(new Set([still,moving,reverse,turn]).size!==4||still!==render(0,0))failures.push(m);
        scene.remove(model);model.userData.flames.visible=true;
        model.traverse(o=>{o.geometry?.dispose();o.material?.dispose()});
      }
      renderer.dispose();return failures;
    });
    assert.deepEqual(result,[]);
    await p.tap('#formula');await p.tap('#goAuto');
    await p.waitForSelector('#minimap');await p.waitForSelector('#route i');
    assert.equal(await p.locator('#route i:visible').count(),5);
    const map=()=>p.evaluate(()=>document.querySelector('#minimap').toDataURL());
    const initial=await map();await p.waitForTimeout(3200);assert.notEqual(await map(),initial);
    if(process.env.SNAP)await p.screenshot({path:process.env.SNAP+'/map.png'});
    await p.tap('#pause');const paused=await map();await p.waitForTimeout(350);assert.equal(await map(),paused);
    await p.tap('#home');await p.tap('#raid');await p.tap('#goManual');
    for(const [width,height] of [[600,320],[800,480],[960,540],[1024,600],[1024,768],[1280,800],[1366,1024],[1920,1080],[2560,1600],[600,960],[768,1024],[800,1280],[1080,1920],[390,844]]){
      await p.setViewportSize({width,height});
      // Chromium can deliver resize after setViewportSize resolves. Check the
      // actual Family layout, not a mixture of two different screen sizes.
      await p.waitForFunction(()=>document.getElementById('race').clientHeight===innerHeight);
      const conflicts=await p.evaluate(()=>{
        const map=document.getElementById('minimap').getBoundingClientRect();
        return [...document.querySelectorAll('#stats,#objective,#pause,#pad button,header')].filter(el=>{
          const r=el.getBoundingClientRect();
          return r.width&&r.left<map.right&&r.right>map.left&&r.bottom>map.top&&r.top<map.bottom;
        }).map(el=>el.id||el.dataset.key);
      });
      assert.deepEqual(conflicts,[],`${width}x${height}: ${conflicts}`);
      if(process.env.SNAP&&width===600&&height===320)await p.screenshot({path:process.env.SNAP+'/compact.png'});
    }
    await p.tap('#home');await p.tap('#dunes');await p.tap('#goManual');assert.ok(await p.isHidden('#minimap'));
    assert.deepEqual(errors,[]);console.log(browser.version(),'PASS 20 WebGL1 wheel renders, map motion, pause and dunes');
  }finally{await browser.close()}
})();
