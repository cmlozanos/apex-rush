(function(){
  'use strict';
  const $=id=>document.getElementById(id);
  const cars=Array.from(document.querySelectorAll('#cars button'));
  const pedals=Array.from(document.querySelectorAll('[data-key]'));
  const keys={ArrowLeft:'left',ArrowRight:'right',ArrowDown:'brake',Space:'nitro'};
  const pressed=new Map();
  let selected=0,state=Race.create(0),mode='garage',locked=true,frozen=false,last=0,frame=0,run=0;
  function driving(){return mode==='race'&&!locked&&!frozen&&!document.hidden;}
  function input(){
    const held={};
    pressed.forEach(key=>held[key]=true);
    for(const b of pedals)b.classList.toggle('down',!!held[b.dataset.key]);
    return held;
  }
  function release(){pressed.clear();input();last=0;}
  function paint(){
    drawCoast(state,mode==='garage');
    if(mode==='garage')return;
    const d=state.d;
    const hint=state.air>0?'¡Salto!':state.onShortcut?'¡Atajo!':d>1060&&d<1400?'Atajo ▶':state.boost?'¡Nitro!':state.drift?'¡Derrape!':d>2520?'¡Meta!':Race.track(d+40).ramp?'Rampa ↑':'';
    for(const [id,value] of [['rank',state.rank+'º / 6'],['speed',Math.round(state.speed)+' km/h'],['hint',hint]]){
      if($(id).textContent!==value)$(id).textContent=value;
    }
    $('progress').firstElementChild.style.transform='scaleX('+d/Race.length+')';
    $('controls').style.setProperty('--tank',Math.round(state.nitro*100)+'%');
  }
  function tick(now){
    if(!driving())return;
    if(last)Race.step(state,input(),Math.min(.2,(now-last)/1000));
    last=now;
    if(state.finished){
      FamilyV2.award('finish-'+run,10);
      show('finish');return;
    }
    paint();frame=requestAnimationFrame(tick);
  }
  function sync(){
    cancelAnimationFrame(frame);release();
    if(driving())frame=requestAnimationFrame(tick);
  }
  function show(next){
    mode=next;
    $('garage').hidden=next!=='garage';$('race').hidden=next!=='race';$('pause').hidden=next!=='race';
    $('overlay').hidden=next==='race'||next==='garage';
    $('title').textContent=next==='finish'?'¡Meta!':'Pausa';
    $('result').textContent=next==='finish'?state.rank+'º de 6 · '+state.time.toFixed(2)+' s · +10 ★':'';
    $('again').textContent=next==='finish'?'Otra carrera':'Continuar';
    sync();paint();
  }
  function start(){state=Race.create(selected);run++;show('race');}
  function home(){state=Race.create(selected);show('garage');}
  cars.forEach((button,i)=>{
    drawCar(button.firstElementChild.getContext('2d'),i,240,248,470,0,false);
    button.onclick=()=>{
      selected=i;cars.forEach((b,j)=>b.setAttribute('aria-pressed',String(i===j)));
    };
  });
  $('start').onclick=start;
  $('pause').onclick=()=>show('pause');
  $('again').onclick=()=>mode==='pause'?show('race'):start();
  $('back').onclick=home;
  for(const button of pedals){
    button.onpointerdown=e=>{
      if(!driving())return;
      e.preventDefault();button.setPointerCapture(e.pointerId);pressed.set(e.pointerId,button.dataset.key);input();
    };
    button.onpointerup=button.onpointercancel=button.onlostpointercapture=e=>{pressed.delete(e.pointerId);input();};
    button.oncontextmenu=e=>e.preventDefault();
  }
  window.addEventListener('keydown',e=>{
    if(!driving())return;
    if(e.code==='Escape')show('pause');
    if(keys[e.code]){e.preventDefault();pressed.set(e.code,keys[e.code]);}
  });
  window.addEventListener('keyup',e=>pressed.delete(e.code));
  window.addEventListener('blur',release);
  window.addEventListener('resize',paint);
  window.addEventListener('familyv2:appearance',paint);
  FamilyV2.register({home,pause(){frozen=true;sync();},resume(){frozen=false;sync();if(driving())$('coast').focus();}});
  LearningGate.mount({gameId:'apex-rush',onLock(){locked=true;sync();},onUnlock(){locked=false;sync();}});
  home();
  if('serviceWorker' in navigator)navigator.serviceWorker.register('./sw.js');
})();
