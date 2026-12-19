import {atmosphere,contactShadow} from './surfaces.js';
import {minimap} from './minimap.js';
import {dunes} from './dunes.js';
import {hub} from './hub.js';
import {options,createRun,monitor,hud} from './events.js';
import {updates} from './updates.js';
import {edges} from './edges.js';
import {support,suspension,detail} from './ride.js';
import {wake,sand} from './wake.js';
import {controls} from './controls.js';
import {preferences,display,save,tracks} from './selection.js';
import {quality} from './quality.js';
import * as T from './three.module.js';
import {car} from './car.js';
import {world,point} from './world.js';

const $=id=>document.getElementById(id);
const canvas=$('view');
const gl=canvas.getContext('webgl',{antialias:false,alpha:false});
function unavailable(){
  $('menu').hidden=$('race').hidden=$('pause').hidden=true;
  $('error').hidden=false;
}
if(!gl)unavailable();else init();

function init(){
  const applyUpdate=updates(()=>mode==='menu'&&!frozen);
  const selection={...preferences(),track:0};
  let angle=0,drag=null,boostView=0;
  const adaptive=quality(sizeBuffer);
  $('quality').onchange=e=>{adaptive.select(e.target.value);draw();};
  const renderer=new T.WebGLRenderer({canvas,context:gl});
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(55,1,.2,330);
  scene.fog=new T.Fog(0xffd4b0,85,310);
  const light=atmosphere(T),sky=light.sky;
  const render=edges(T,renderer);
  const drawWake=wake(scene);
  const drawMap=minimap($('minimap'),$('route'));
  let drawSand,explore;
  let scenery,layoutKey,session,ghost,ghostMesh,shift=false;
  const app=hub(selection,preview,start,home);
  const sessionId=crypto.getRandomValues(new Uint32Array(3)).join('-');
  const trackGroup=new T.Group(),vehicleGroup=new T.Group();
  scene.add(sky,trackGroup,vehicleGroup);
  let fleet=[],state,mode='menu',locked=true,frozen=false,last=0,frame,credit=0,run=0;
  function clear(group){
    const materials=new Set();
    group.traverse(node=>{
      if(node.geometry)node.geometry.dispose();
      if(node.material)materials.add(node.material);
    });
    materials.forEach(mat=>mat.dispose());group.clear();
  }
  function loadTrack(event={}){
    if(explore){
      clear(trackGroup);explore=null;layoutKey=null;
      camera.far=330;camera.near=.2;
    }
    const drag=event.kind==='drag',series=event.kind==='dunes'?'raid':event.series||'';
    const key=selection.track+':'+drag+':'+series;
    if(layoutKey===key)return;
    layoutKey=key;
    clear(trackGroup);
    Drive.setTrack(selection.track,drag,series);
    scenery=world(trackGroup,selection.track,drag,series);
    const [name]=tracks[selection.track];
    canvas.setAttribute('aria-label',name+' en 3D');document.title='Apex Rush 3D · '+name;
  }
  function vehicles(){
    for(const entry of fleet)for(const mesh of entry.variants.values())mesh.userData.flames.visible=true;
    clear(vehicleGroup);
    ghostMesh=null;
    if(ghost){
      ghostMesh=car(T,0x80faff,selection.model,-1);
      ghostMesh.traverse(o=>{if(o.material){o.material.transparent=true;o.material.opacity=.34;o.material.depthWrite=false;}});
      vehicleGroup.add(ghostMesh);
    }
    const grid=mode==='race'?[state,...state.rivals]:[state];
    fleet=grid.map((r,i)=>{
      const model=i?r.model:selection.model;
      const shadow=contactShadow(T,model);
      vehicleGroup.add(shadow);
      return {model,raid:r.raid,shadow,variants:new Map(),ride:suspension()};
    });
  }
  function vehicle(entry,level,player){
    if(entry.level===level)return entry.body;
    if(entry.body)entry.body.visible=false;
    if(!entry.variants.has(level)){
      const colors=[0xff5837,0x247bff,0xffdb2b,0xc05bff,0x27cc87];
      const paint=state.series&&!entry.raid?colors[fleet.indexOf(entry)-1]:Drive.cars[entry.model].color;
      const body=car(T,player?selection.paint:paint,entry.model,level,player?app.store.data.style[entry.model]:{number:entry.raid?.number});
      entry.variants.set(level,body);vehicleGroup.add(body);
    }
    entry.level=level;entry.body=entry.variants.get(level);
    return entry.body;
  }
  const cockpit=controls(running,()=>show('pause'));
  const lateralLimit=s=>s.series==='raid'||s.series==='formula'?Drive.limit():0;
  let swipe=null,launchTime=0,flyover=0,zoom=0,menuFrame=0;
  const grid=$('gridStart');
  const lamps=Array.from({length:5},()=>grid.querySelector('i').appendChild(document.createElement('b')));
  function signalCount(){
    return launchTime?Math.max(0,6-Math.ceil(launchTime/300)):0;
  }
  function stage(ms,fly=0){
    launchTime=ms;flyover=fly;grid.hidden=!ms;
    if(!ms)return;
    const event=session.event;
    grid.querySelector('strong').textContent=fly?tracks[event.track][0]:'Continuar';
    grid.querySelector('span').textContent=fly?`${session.goal} · ${(session.length/1000).toFixed(1)} km`:Drive.cars[state.model].name;
    lamps.forEach(l=>l.classList.remove('lit'));
  }
  grid.onclick=()=>{if(running()){stage(0);last=0;canvas.focus();draw();}};
  function animateMenu(){
    cancelAnimationFrame(menuFrame);
    $('menu').classList.toggle('motion',FamilyV2.motionAllowed());
    zoom=0;
    if(!FamilyV2.motionAllowed()||locked||frozen)return;
    const start=performance.now();
    function step(now){
      if(mode==='race'||mode==='pause'||locked||frozen||document.hidden)return;
      zoom=FamilyV2.motionAllowed()?Math.pow(Math.max(0,1-(now-start)/320),2):0;
      draw();if(zoom)menuFrame=requestAnimationFrame(step);
    }
    menuFrame=requestAnimationFrame(step);
  }
  function running(){return mode==='race'&&!locked&&!frozen&&!document.hidden&&$('error').hidden;}
  function reset(){shift=false;swipe=null;aim=null;cockpit.reset();last=credit=0;adaptive.reset();drag=null;}
  function draw(){
    if(!state||!fleet.length)return;
    const s=state, motion=FamilyV2.motionAllowed();
    const dark=FamilyV2.theme()==='dark';
    light.update(selection.track,tracks[selection.track],dark);
    scene.fog.color.copy(light.low);
    const level=adaptive.level;
    if(explore){
      if(camera.view?.enabled)camera.clearViewOffset();
      explore.draw(camera,level,motion,light);
      sky.position.copy(camera.position);
      render(scene,camera,level);
      const car=explore.state;
      $('speed').textContent=Math.round(Math.abs(car.v)*3.6)+' km/h';
      $('cue').textContent=car.rollover?'¡Vuelco!':car.air>.25?'¡Salto!':'';
      return;
    }
    scenery(s.d,level,motion?s.time:0,signalCount());
    drawWake(s,level,motion&&mode==='race');
    let ghostGap;
    if(ghostMesh){
      const frame=s.time*5,base=Math.floor(frame),sample=ghost[base];ghostMesh.visible=!!sample;
      if(sample){
        const ahead=ghost[base+1]||sample;
        const [d,x,branch,air]=sample.map((v,i)=>i===2?v:v+(ahead[i]-v)*(frame-base));
        ghostGap=Math.round(s.d-d/10);
        ghostMesh.userData.setWheels(d/10,0);
        ghostMesh.position.copy(point(d/10,x/10,air/10+.06,branch));
        const next=point(d/10+1,x/10,0,branch);
        ghostMesh.rotation.y=-Math.atan2(next.x-ghostMesh.position.x,ghostMesh.position.z-next.z);
      }
    }
    fleet.forEach((entry,i)=>{
      const r=i?s.rivals[i-1]:s, distance=Drive.gapTo(s,r);
      const {shadow}=entry;
      if(r.out||r.done||distance<=-14||distance>=260){
        shadow.visible=false;if(entry.body)entry.body.visible=false;return;
      }
      const body=vehicle(entry,i?detail(distance,level,entry.level):level,!i);
      body.visible=true;
      body.userData.setEnvironment(light.high,light.low,light.sun);
      body.userData.setWheels(r.wheelMetres||0,r.steering||0);
      const p=point(r.d,r.x,0,r.branch),next=point(r.d+1,r.x,0,r.branch);
      const yaw=Math.atan2(next.x-p.x,p.z-next.z);
      const slide=!i&&s.drift?s.yaw*.8:0;
      const heading=i?(r.yaw||0):s.yaw+s.spin+slide-(mode==='garage'?angle:0);
      const ground=support(r,body.userData.axle,body.userData.trackHalf,heading);
      shadow.visible=distance<60+level*20;
      shadow.material.uniforms.lift.value=r.flight?r.air:0;
      shadow.position.copy(p);shadow.position.y+=ground.lift+.05;
      shadow.rotation.set(ground.pitch,-yaw-heading,ground.bank,'YXZ');
      body.position.copy(p);body.position.y+=(i?Math.max(ground.lift,r.air||0):entry.ride(s,ground))+.055;
      if(!i&&s.barrel)body.position.y+=.66*(1-Math.cos(s.roll));
      const flying=!i&&s.flight;
      body.rotation.set(flying?s.vertical*.038:ground.pitch,-yaw-heading,
        (flying?0:ground.bank)+(i?0:s.roll),'YXZ');
      if(!i){
        body.userData.setBrake(cockpit.braking());
        const skid=selection.track===0&&s.model===0&&!s.series&&!s.drag&&s.drift&&level>0;
        const active=(s.series==='raid'||skid)&&(mode==='race'||mode==='pause');
        if(active&&!drawSand)drawSand=sand(scene);
        if(drawSand)drawSand(s,body.userData,heading,level,active,motion,canvas.height);
      }
      body.userData.flames.visible=!!r.boost;
    });
    const menu=mode!=='race'&&mode!=='pause';
    const portrait=camera.aspect<=1;
    const pull=motion?Math.min(1,s.v/80):0;
    const back=menu?(portrait?10:8):9.5+pull*.75;
    const wide=lateralLimit(s)>0;
    const lateral=menu?4:wide?s.x:s.x*.84-(motion?s.yaw*2:0);
    camera.position.copy(point(s.d-back,lateral,menu?2.35:3.3+s.air*.64,s.branch));
    const target=point(s.d+(menu?0:10),menu?(portrait?0:-3.2):wide?s.x:s.x*.72,menu?(portrait?-1.75:.86):.6+s.air*.43,s.branch);
    camera.fov=(menu?38:48+pull*9+(motion?boostView*2:0))+Math.max(0,1-camera.aspect)*43;
    const showcase=mode==='menu'||mode==='finish'||(mode==='panel'&&$('activities').classList.contains('lineup'));
    if(showcase){
      const w=canvas.clientWidth,h=canvas.clientHeight;
      const y=portrait?(mode==='panel'?-.105:-.06):h<=400?.135:.115;
      if(!portrait&&h<=400)camera.fov=42;
      camera.setViewOffset(w,h,!portrait&&h<=540?-w*.075:0,h*y,w,h);
    }else if(camera.view?.enabled)camera.clearViewOffset();
    if(menu){
      if(motion)camera.fov+=zoom*4;
      if(mode==='garage')camera.position.lerp(target,.08);
      if(motion&&(mode==='finish'||(mode==='panel'&&$('activities').classList.contains('result')))){
        camera.position.lerp(point(s.d-5,6,1.65,s.branch),zoom*.65);
      }
    }
    if(mode==='race'&&flyover&&launchTime>1500&&motion){
      const t=Math.max(0,(launchTime-1500)/flyover);
      camera.position.lerp(point(26,-3,9),t);
      target.lerp(point(48,0,1),t);
    }
    camera.updateProjectionMatrix();camera.lookAt(target);
    if(!menu&&motion)camera.rotateZ(-Drive.curve(s.d)*s.v*.15-s.yaw*.1);
    sky.position.copy(camera.position);
    render(scene,camera,level);
    if(menu)return;
    if(mode==='race')drawMap(s);
    const cue=s.crash?'¡Recuperando!':s.barrel?'¡Tirabuzón!':s.flight?'¡Salto!':s.spin?'360°':s.syncWindow?'¡Nitro ahora!':s.boost?['','Nitro','¡Perfecto!','¡Explosivo!','¡Sobrecarga!'][s.boost]:s.drift?'¡Derrape!':
      trackCue(s);
    const count=s.rivals.filter(o=>!o.out).length;
    const rank=count?`${s.rank}º / ${count+1}`:'';
    let objective=session&&session.event.kind!=='quick'?hud(session,s):'';
    if(session?.event.kind==='time'){
      if(session.best)objective+=` · Récord ${session.best.toFixed(1)} s`;
      if(ghostGap!==undefined)objective+=` · ${ghostGap>=0?'+':''}${ghostGap} m`;
    }
    for(const [id,value] of [['rank',rank],['speed',Math.round(s.v*3.6)+' km/h'],['cue',cue],['objective',objective]]){
      if($(id).textContent!==value)$(id).textContent=value;
    }
    $('route').firstElementChild.style.transform=`scaleX(${(s.d%Drive.course().length)/Drive.course().length})`;
    const percent=Math.round(s.nitro*100);
    $('pad').style.setProperty('--tank',Math.min(100,percent)+'%');
    const reserve=$('reserve');
    reserve.hidden=percent<=100;
    if(!reserve.hidden&&reserve.textContent!==percent+'%')reserve.textContent=percent+'%';
    $('pad').querySelector('[data-key=nitro]').classList.toggle('perfect',s.syncWindow);
  }
  function trackCue(s){
    const {first,second,split,length}=Drive.course();
    if(session?.event.kind==='free')return '';
    if(s.d>length*Drive.course().laps-140)return '¡Meta!';
    if(Drive.course().laps>1){
      if(s.d<length&&s.d>length-100)return 'Última vuelta ▸';
      if(session.lapTimes.length&&s.d<length+150)return `Vuelta 1 · ${session.lapTimes[0].toFixed(2)} s`;
      return '';
    }
    if(s.drag||s.series==='raid')return '';
    if(s.series==='street')return s.d>split-150&&s.d<split?'Elige tu trazada':'';
    const wide=lateralLimit(s)>0;
    if(!wide&&s.d>split-150&&s.d<split)return '◀ Desvío · Vía rápida ▶';
    if(!wide&&s.branch&&s.d<split+70)return s.branch<0?'Desvío':'Vía rápida';
    if(s.d>first-135&&s.d<first+30)return 'Rampa ▶';
    if(s.d>second-140&&s.d<second+30)return '◀ Tirabuzón';
    return '';
  }
  function sizeBuffer(){
    const w=canvas.clientWidth,h=canvas.clientHeight;
    if(!w||!h)return;
    const k=adaptive.scale(w,h);
    camera.aspect=w/h;
    if(canvas.width!==Math.floor(w*k)||canvas.height!==Math.floor(h*k))renderer.setSize(w*k,h*k,false);
  }
  function resize(){
    reset();sizeBuffer();draw();
  }
  function tick(now){
    if(!running())return;
    if(launchTime){
      if(!FamilyV2.motionAllowed())launchTime=0;
      else if(last)launchTime=Math.max(0,launchTime-Math.min(200,now-last));
      last=now;
      const count=signalCount();
      lamps.forEach((l,i)=>l.classList.toggle('lit',i<count));
      if(!launchTime){stage(0);canvas.focus();}
      draw();frame=requestAnimationFrame(tick);return;
    }
    if(last){adaptive.frame(now-last);credit+=Math.min(.2,(now-last)/1000);}
    last=now;
    while(credit>=1/60&&!state.finished){
      const input=cockpit.sample();
      if(explore){explore.step(input,1/60);credit-=1/60;continue;}
      if(state.assisted&&lateralLimit(state)){
        if(input.left||input.right)aim=null;
        else if(aim){
          const error=aim.x-state.x-state.yaw*state.v/7;
          if(Math.abs(error)<.35)aim.end=Math.min(aim.end,state.d+60);
          if(state.d>=aim.end)aim=null;
          // Zero hands steering back to assisted centering, even at the target.
          else input.steer=Math.max(-1,Math.min(1,error*.6))||.0001;
        }
      }else if(state.assisted&&aim&&state.d<aim.end&&!input.left&&!input.right){
        const error=aim.x-state.x-state.yaw*state.v/7;
        input.left=error<-.25;input.right=error>.25;
      }
      input.shift=shift;shift=false;
      Drive.step(state,input,1/60);
      monitor(session,state,input,1/60);
      // Ease the lens on the simulation clock, independent of rendering FPS.
      boostView+=((state.boost||0)-boostView)*(state.boost ? .16 : .045);
      credit-=1/60;
    }
    if(state.finished){
      if(!session.eliminated)FamilyV2.award('3d-'+run,10);
      show('finish');app.results(session,state);return;
    }
    draw();frame=requestAnimationFrame(tick);
  }
  function sync(){cancelAnimationFrame(frame);reset();if(running())frame=requestAnimationFrame(tick);}
  function show(next){
    mode=next;
    if(next==='race'||next==='pause')cancelAnimationFrame(menuFrame);
    else animateMenu();
    $('menu').hidden=next==='race';$('race').hidden=$('pause').hidden=next!=='race';
    $('library').hidden=$('quick').hidden=next==='pause';
    $('menu').dataset.screen=next;
    $('shift').hidden=next!=='race'||!state.drag||state.assisted;
    $('pauseActions').hidden=next!=='pause';
    $('summary').textContent=next==='finish'?`¡Meta! ${state.rank}º · ${state.time.toFixed(2)} s · +10 ★`:'';
    if(next==='pause'){
      const place=explore?'Dunas':tracks[selection.track][0];
      const help=state.assisted?(explore?'Automático · Gira el volante':'Automático · Desliza para girar'):'Manual · Usa Gas y el volante';
      $('summary').textContent=`Pausa · ${place}\n${Drive.cars[state.model].name} · ${help}`;
      if(session.event.round!==undefined)$('summary').textContent+='\nSalir conserva las etapas terminadas.';
      $('exitRace').querySelector('use').setAttribute('href',session.event.kind==='quick'?'#homeIcon':'#backIcon');
      $('resume').focus({preventScroll:true});
    }
    if(next==='race'){
      $('race').dataset.kind=session.event.kind;
      cockpit.mode(state.assisted);
      $('pad').classList.toggle('sport',!state.arcade);
      $('pad').classList.toggle('explore',!!explore);
      $('pad').querySelector('[data-key=nitro]').hidden=!state.arcade;
      $('minimap').hidden=$('route').hidden=!!explore;
      $('recover').hidden=!explore;
      if(explore){
        $('wheel').hidden=false;
        $('rank').textContent='';$('objective').textContent='';
        $('reserve').hidden=$('draft').hidden=true;
      }
      (launchTime?grid:canvas).focus();
    }else display(selection,mode);
    sync();draw();
    if(next==='menu')window.dispatchEvent(new Event('apex-3d:menu'));
  }
  let aim=null;
  function preview(event){
    mode='panel';animateMenu();$('menu').dataset.screen=mode;sync();ghost=null;
    $('menu').hidden=false;$('race').hidden=$('pause').hidden=$('rotate').hidden=true;
    $('lobby').hidden=$('picker').hidden=true;
    loadTrack(event||{});
    state=Drive.create(selection.help,selection.model);vehicles();draw();
  }
  function home(){
    stage(0);app.clear();session=ghost=null;mode='menu';angle=0;aim=null;loadTrack();
    state=Drive.create(selection.help,selection.model);vehicles();show(mode);
  }
  function start(help,event={kind:'quick',track:selection.track}){
    selection.help=help;save({...app.preferences(),help});aim=null;angle=0;boostView=0;
    loadTrack(event);
    const setup=options(event,help,app.store.data,selection.model);
    state=Drive.create(help,selection.model,setup);
    session=createRun(event,setup,state);session.id=sessionId+'-'+(++run);
    if(event.kind==='time')session.best=app.best(event,state);
    ghost=app.ghost(event,state);mode='race';vehicles();
    if(event.kind==='dunes'){
      clear(trackGroup);clear(vehicleGroup);
      drawWake(state,0,false);
      if(drawSand)drawSand(state,null,0,0,false,false,0);
      canvas.setAttribute('aria-label','Dunas en 3D');document.title='Apex Rush 3D · Dunas';
      explore=dunes(trackGroup,state.model,selection.paint,app.store.data.style[state.model]||{},help);
    }
    const competitive=!['quick','free','dunes'].includes(event.kind)&&!event.lesson;
    stage(competitive&&FamilyV2.motionAllowed()?2300:0,800);
    show('race');
  }
  $('recover').onclick=()=>{if(running()&&explore)explore.reset();};
  $('shift').onclick=()=>{if(running())shift=true;};
  window.addEventListener('keydown',e=>{if(running()&&e.code==='KeyE'&&!e.repeat)shift=true;});
  function browse(step){
    if(mode==='garage'){
      selection.model=(selection.model+step+Drive.cars.length)%Drive.cars.length;
      selection.paint=Drive.cars[selection.model].color;angle=0;vehicles();
    }else{
      selection.track=(selection.track+step+tracks.length)%tracks.length;loadTrack();
    }
    animateMenu();display(selection,mode);draw();
  }
  let beforePicker;
  function openPicker(next){
    beforePicker={...selection};
    mode=next;state=Drive.create(selection.help,selection.model);vehicles();show(next);
  }
  $('garage').onclick=()=>openPicker('garage');
  $('tracks').onclick=()=>openPicker('tracks');
  $('pickerBack').onclick=()=>{Object.assign(selection,beforePicker);home();};
  $('prev').onclick=()=>browse(-1);$('next').onclick=()=>browse(1);
  $('select').onclick=()=>{save(selection);home();};
  $('paints').onclick=e=>{
    if(!e.target.dataset.color)return;
    selection.paint=Number(e.target.dataset.color);vehicles();display(selection,mode);draw();
    $('paints').querySelector('[aria-pressed=true]').focus({preventScroll:true});
  };
  $('rotate').querySelectorAll('button').forEach((button,i)=>button.onclick=()=>{angle+=i?Math.PI/4:-Math.PI/4;draw();});
  canvas.onpointerdown=e=>{
    if(frozen||locked||!['garage','tracks'].includes(mode))return;
    drag={id:e.pointerId,x:e.clientX,angle};canvas.setPointerCapture(e.pointerId);
  };
  canvas.onpointermove=e=>{
    if(drag&&drag.id===e.pointerId&&mode==='garage'){angle=drag.angle+(e.clientX-drag.x)*.015;draw();}
  };
  canvas.onpointerup=e=>{
    if(drag&&mode==='tracks'&&Math.abs(e.clientX-drag.x)>35)browse(e.clientX<drag.x?1:-1);
    drag=null;
  };
  canvas.onpointercancel=()=>{drag=null;};
  $('carousel').onpointerdown=e=>{if(!e.target.closest('button')){drag={id:e.pointerId,x:e.clientX};$('carousel').setPointerCapture(e.pointerId);}};
  $('carousel').onpointerup=e=>{
    if(drag&&drag.id===e.pointerId&&Math.abs(e.clientX-drag.x)>32)browse(e.clientX<drag.x?1:-1);
    drag=null;
  };
  $('auto').onclick=()=>start(true);$('manual').onclick=()=>start(false);
  $('pause').onclick=()=>show('pause');$('resume').onclick=()=>{
    if(!launchTime&&!explore&&session.event.kind!=='quick'&&FamilyV2.motionAllowed())stage(1500);
    show('race');
  };
  $('exitRace').onclick=()=>{
    if(mode!=='pause'||locked||frozen)return;
    const event=session.event;
    stage(0);session=ghost=null;
    app.leave(event);
  };
  window.addEventListener('keydown',e=>{
    if(e.code!=='Escape'||e.repeat||e.defaultPrevented||locked||frozen)return;
    if(mode==='pause')$('resume').click();
    else if(mode==='panel')$('return').click();
    else if(mode==='garage'||mode==='tracks')$('pickerBack').click();
    else if(mode==='finish')home();
    else return;
    e.preventDefault();
  });
  $('race').onpointerdown=e=>{
    if(!running()||launchTime||explore||!state.assisted||e.target.closest('#pad,#shift'))return;
    swipe={id:e.pointerId,x:e.clientX};$('race').setPointerCapture(e.pointerId);
  };
  $('race').onpointermove=e=>{
    if(swipe&&swipe.id===e.pointerId&&Math.abs(e.clientX-swipe.x)>32){
      const side=Math.sign(e.clientX-swipe.x);swipe=null;
      const limit=lateralLimit(state);
      if(limit){
        const x=(aim?.x??state.x)+side*3;
        const target=Math.max(-limit,Math.min(limit,x));
        aim={x:target,end:state.d+60+Math.abs(target-state.x)*8};
        return;
      }
      const {first,second,split}=Drive.course();
      if(!state.drag&&state.d>=split-150&&state.d<split)aim={x:side*2.6,end:split};
      else{
        const end=state.d>=first-135&&state.d<first+30?first+31:state.d>=second-140&&state.d<second+30?second+31:state.d+60;
        aim={x:side*3,end};
      }
    }
  };
  $('race').onpointercancel=$('race').onpointerup=()=>{swipe=null;};
  window.addEventListener('blur',reset);
  window.addEventListener('resize',resize);
  window.visualViewport?.addEventListener('resize',resize);
  window.addEventListener('familyv2:appearance',draw);
  canvas.addEventListener('webglcontextlost',()=>{cancelAnimationFrame(frame);unavailable();});
  FamilyV2.register({home,pause(){frozen=true;sync();},resume(){frozen=false;applyUpdate();sync();if(running())canvas.focus();}});
  LearningGate.mount({gameId:'apex-rush',onLock(){locked=true;sync();},onUnlock(){locked=false;sync();}});
  loadTrack();sizeBuffer();home();
}
