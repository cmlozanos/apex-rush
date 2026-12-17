// Pointer capture keeps every contact independent, even outside its starting control.
export function controls(running,pause){
  const pad=document.getElementById('pad');
  const wheel=document.getElementById('wheel');
  const lever=pad.querySelector('[data-key=nitro]');
  const buttons=Array.from(pad.querySelectorAll('button'));
  const keys={ArrowLeft:'left',ArrowRight:'right',ArrowUp:'gas',ArrowDown:'brake',Space:'nitro'};
  const held=new Map(),taps=new Set();
  let steering=null,turbo=null,value=0;
  function turn(amount){
    value=Math.max(-1,Math.min(1,amount));
    wheel.style.setProperty('--turn',`${value*110}deg`);
    wheel.setAttribute('aria-valuenow',Math.round(value*100));
  }
  function refresh(){
    const down=new Set(held.values());
    for(const b of buttons)b.classList.toggle('down',down.has(b.dataset.key));
    if(!turbo)lever.style.setProperty('--lever',down.has('nitro')?'0%':'145%');
  }
  function press(id,key){held.set(id,key);taps.add(key);refresh();}
  function release(id,cancel=false){
    if(steering?.id===id){steering=null;if(cancel)turn(0);}
    if(turbo?.id===id)turbo=null;
    if(cancel)taps.delete(held.get(id));
    held.delete(id);refresh();
  }
  function reset(){
    steering=turbo=null;held.clear();taps.clear();turn(0);refresh();
  }
  for(const button of buttons){
    button.oncontextmenu=e=>e.preventDefault();
    button.onpointerdown=e=>{
      if(!running()||e.button!==0)return;
      e.preventDefault();
      const id=e.pointerId;
      button.setPointerCapture(id);
      if(button===wheel){
        if(steering)return;
        const r=wheel.getBoundingClientRect();
        const x=r.x+r.width/2,y=r.y+r.height/2;
        const dx=e.clientX-x,dy=e.clientY-y;
        steering={id,x,y,from:e.clientX,initial:value,radius:r.width/2,
          linear:Math.hypot(dx,dy)<r.width*.22,angle:Math.atan2(dy,dx)};
      }else if(button===lever){
        if(!turbo)turbo={id,y:e.clientY,travel:lever.clientHeight*.39,fired:false};
      }else press(id,button.dataset.key);
    };
    button.onpointerup=e=>release(e.pointerId);
    button.onpointercancel=button.onlostpointercapture=e=>release(e.pointerId,true);
  }
  wheel.onpointermove=e=>{
    const s=steering;
    if(!s||s.id!==e.pointerId)return;
    if(s.linear){turn(s.initial+(e.clientX-s.from)/s.radius);return;}
    const dx=e.clientX-s.x,dy=e.clientY-s.y;
    if(Math.hypot(dx,dy)<s.radius*.16)return;
    const angle=Math.atan2(dy,dx),delta=angle-s.angle;
    turn(value+Math.atan2(Math.sin(delta),Math.cos(delta))*180/(110*Math.PI));s.angle=angle;
  };
  lever.onpointermove=e=>{
    if(!turbo||turbo.id!==e.pointerId)return;
    const progress=Math.min(1,Math.max(0,(turbo.y-e.clientY)/turbo.travel));
    lever.style.setProperty('--lever',`${145*(1-progress)}%`);
    if(progress>=.55&&!turbo.fired){turbo.fired=true;press(e.pointerId,'nitro');}
  };
  window.addEventListener('keydown',e=>{
    if(!running()||e.repeat)return;
    const key=keys[e.code];
    if(key){e.preventDefault();press(e.code,key);}
    if(e.code==='Escape'){e.preventDefault();pause();}
  });
  window.addEventListener('keyup',e=>release(e.code));
  function sample(){
    const input={};
    held.forEach(key=>input[key]=true);taps.forEach(key=>input[key]=true);taps.clear();
    if(!wheel.hidden){
      if(input.left||input.right)turn(Number(!!input.right)-Number(!!input.left));
      else if(!steering&&value)turn(Math.sign(value)*Math.max(0,Math.abs(value)-.085));
      input.steer=value;
    }
    return input;
  }
  function mode(assisted){
    pad.classList.toggle('assisted',assisted);
    wheel.hidden=pad.querySelector('[data-key=gas]').hidden=assisted;
  }
  return {mode,sample,reset,braking:()=>pad.querySelector('[data-key=brake]').classList.contains('down')};
}
