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
  const selection={...preferences(),track:0};
  let angle=0,drag=null;
  const adaptive=quality(sizeBuffer);
  const renderer=new T.WebGLRenderer({canvas,context:gl});
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(55,1,.2,330);
  scene.fog=new T.Fog(0xffd4b0,85,310);
  const sky=new T.Mesh(new T.SphereGeometry(315,32,16),new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,uniforms:{dark:{value:0},high:{value:new T.Color()},low:{value:new T.Color()}},
    vertexShader:`varying vec3 v; void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec3 v;uniform float dark; uniform vec3 high,low;
    void main(){vec3 n=normalize(v);float a=smoothstep(0.,.5,n.y);
    vec3 col=mix(low,high,a);
    col=mix(col,mix(vec3(.55,.29,.53),vec3(.05,.06,.22),a),dark);
    float d=distance(n,normalize(vec3(.26,.17,-1.)));
    gl_FragColor=vec4(col+vec3(.3,.26,.12)*exp(-12.*d)+vec3(.5,.5,.38)*(1.-smoothstep(.089,.093,d)),1.);}`
  }));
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
  function loadTrack(){
    clear(trackGroup);
    Drive.setTrack(selection.track);
    world(trackGroup,selection.track);
    const [name,,low,high]=tracks[selection.track];
    canvas.setAttribute('aria-label',name+' en 3D');document.title='Apex Rush 3D · '+name;
    sky.material.uniforms.low.value.setHex(low).convertLinearToSRGB();
    sky.material.uniforms.high.value.setHex(high).convertLinearToSRGB();
  }
  function vehicles(){
    for(const {body} of fleet)body.userData.flames.visible=true;
    clear(vehicleGroup);
    const grid=mode==='garage'?[state]:[state,...state.rivals];
    fleet=grid.map((r,i)=>{
      const model=i?r.model:selection.model;
      const body=car(T,i?Drive.cars[model].color:selection.paint,model);
      const shadow=new T.Mesh(new T.CircleGeometry(1,16),new T.MeshBasicMaterial({color:0x111224}));
      shadow.geometry.rotateX(-Math.PI/2);shadow.scale.set(1.32,1,2.48);
      vehicleGroup.add(body,shadow);return {body,shadow};
    });
  }
  const buttons=Array.from(document.querySelectorAll('#pad button'));
  const keys={ArrowLeft:'left',ArrowRight:'right',ArrowUp:'gas',ArrowDown:'brake',Space:'nitro'};
  const held=new Map(),taps=new Set();
  let swipe=null;
  function running(){return mode==='race'&&!locked&&!frozen&&!document.hidden&&$('error').hidden;}
  function updateButtons(){
    const down=new Set(held.values());
    buttons.forEach(b=>b.classList.toggle('down',down.has(b.dataset.key)));
  }
  function press(id,key){held.set(id,key);taps.add(key);updateButtons();}
  function release(id){held.delete(id);updateButtons();}
  function reset(){swipe=null;aim=null;held.clear();taps.clear();updateButtons();last=credit=0;adaptive.reset();drag=null;}
  function draw(){
    if(!state||!fleet.length)return;
    const s=state, motion=FamilyV2.motionAllowed();
    const dark=FamilyV2.theme()==='dark';
    sky.material.uniforms.dark.value=dark?1:0;
    scene.fog.color.setHex(dark?0x8c4a87:tracks[selection.track][2]);
    fleet.forEach(({body,shadow},i)=>{
      const r=i?s.rivals[i-1]:s;
      shadow.visible=body.visible=r.d>s.d-14&&r.d<s.d+260;
      if(!body.visible)return;
      const ground=Drive.ramp(r.d,r.x),air=i?ground:s.air;
      const p=point(r.d,r.x,0,r.branch),next=point(r.d+1,r.x,0,r.branch);
      const yaw=Math.atan2(next.x-p.x,p.z-next.z);
      const pitch=Math.atan(next.y-p.y+(ground>0?1/12:0));
      shadow.position.copy(p);shadow.position.y+=ground+.045;
      shadow.rotation.set(pitch,-yaw,0,'YXZ');
      body.position.copy(p);body.position.y+=air+.055;
      // Rotate about the centre of the cockpit rather than the tyre contact patch.
      if(!i&&s.barrel)body.position.y+=.66*(1-Math.cos(s.roll));
      const slide=!i&&s.drift?s.yaw*.8:0;
      body.rotation.set(!i&&s.flight?s.vertical*.038:pitch,-yaw-(i?0:s.yaw+s.spin+slide)+(mode==='garage'?angle:0),i?0:s.roll,'YXZ');
      body.userData.flames.visible=!i&&!!s.boost;
    });
    const menu=mode!=='race'&&mode!=='pause';
    const portrait=camera.aspect<=1;
    const pull=motion?Math.min(1,s.v/80):0;
    const back=menu?(portrait?10:8):9.5+pull*.75;
    const lateral=menu?4:s.x*.84-(motion?s.yaw*2:0);
    camera.position.copy(point(s.d-back,lateral,menu?2.35:3.3+s.air*.64,s.branch));
    const target=point(s.d+(menu?0:10),menu?(portrait?0:-3.2):s.x*.72,menu?(portrait?-1.75:.86):.6+s.air*.43,s.branch);
    camera.fov=(menu?38:48+pull*9+(motion?s.boost*2:0))+Math.max(0,1-camera.aspect)*43;
    camera.updateProjectionMatrix();camera.lookAt(target);
    if(!menu&&motion)camera.rotateZ(-Drive.curve(s.d)*s.v*.15-s.yaw*.1);
    sky.position.copy(camera.position);
    renderer.render(scene,camera);
    if(menu)return;
    const cue=s.crash?'¡Recuperando!':s.barrel?'¡Tirabuzón!':s.flight?'¡Salto!':s.spin?'360°':s.syncWindow?'¡Nitro ahora!':s.boost?['','Nitro','¡Perfecto!','¡Explosivo!','¡Sobrecarga!'][s.boost]:s.drift?'¡Derrape!':
      s.d>265&&s.d<430?'Rampa ▶':s.d>650&&s.d<800?'◀ Desvío · Vía rápida ▶':s.branch&&s.d<870?(s.branch<0?'Desvío':'Vía rápida'):s.d>1410&&s.d<1580?'◀ Tirabuzón':s.d>2260?'¡Meta!':'';
    for(const [id,value] of [['rank',s.rank+'º / 6'],['speed',Math.round(s.v*3.6)+' km/h'],['cue',cue]]){
      if($(id).textContent!==value)$(id).textContent=value;
    }
    $('route').firstElementChild.style.transform=`scaleX(${s.d/2400})`;
    $('pad').style.setProperty('--tank',Math.round(s.nitro*100)+'%');
    $('pad').querySelector('[data-key=nitro]').classList.toggle('perfect',s.syncWindow);
  }
  function sizeBuffer(){
    const w=canvas.clientWidth,h=canvas.clientHeight;
    if(!w||!h)return;
    const k=adaptive.scale(w,h);
    camera.aspect=w/h;
    if(canvas.width!==Math.floor(w*k)||canvas.height!==Math.floor(h*k))renderer.setSize(w*k,h*k,false);
  }
  function resize(){
    adaptive.reset();sizeBuffer();draw();
  }
  function tick(now){
    if(!running())return;
    if(last){adaptive.frame(now-last);credit+=Math.min(.2,(now-last)/1000);}
    last=now;
    while(credit>=1/60&&!state.finished){
      const input={};
      held.forEach(key=>input[key]=true);taps.forEach(key=>input[key]=true);taps.clear();
      if(state.assisted&&aim&&state.d<aim.end&&!input.left&&!input.right){
        const error=aim.x-state.x-state.yaw*state.v/7;
        input.left=error<-.25;input.right=error>.25;
      }
      Drive.step(state,input,1/60);credit-=1/60;
    }
    if(state.finished){FamilyV2.award('3d-'+run,10);show('finish');return;}
    draw();frame=requestAnimationFrame(tick);
  }
  function sync(){cancelAnimationFrame(frame);reset();if(running())frame=requestAnimationFrame(tick);}
  function show(next){
    mode=next;
    $('menu').hidden=next==='race';$('race').hidden=$('pause').hidden=next!=='race';
    $('picks').hidden=$('modes').hidden=next==='pause';$('resume').hidden=next!=='pause';
    $('summary').textContent=next==='finish'?`¡Meta! ${state.rank}º · ${state.time.toFixed(2)} s · +10 ★`:next==='pause'?'Pausa':selection.help?'Acelera solo · desliza para girar':'Tú aceleras, giras y frenas';
    if(next==='race'){
      $('pad').classList.toggle('assisted',state.assisted);
      for(const b of buttons)b.hidden=b.dataset.key==='gas'?state.assisted:state.assisted&&['left','right'].includes(b.dataset.key);
      canvas.focus();
    }else display(selection,mode);
    sync();draw();
  }
  let aim=null;
  function home(){
    mode='menu';angle=0;aim=null;state=Drive.create(selection.help,selection.model);vehicles();show(mode);
  }
  function start(help){
    selection.help=help;save(selection);aim=null;angle=0;
    state=Drive.create(help,selection.model);run++;show('race');
  }
  function browse(step){
    if(mode==='garage'){
      selection.model=(selection.model+step+Drive.cars.length)%Drive.cars.length;
      selection.paint=Drive.cars[selection.model].color;angle=0;vehicles();
    }else{
      selection.track=(selection.track+step+tracks.length)%tracks.length;loadTrack();
    }
    display(selection,mode);draw();
  }
  $('garage').onclick=()=>{mode='garage';state=Drive.create(selection.help,selection.model);vehicles();show(mode);};
  $('tracks').onclick=()=>{state=Drive.create(selection.help,selection.model);show('tracks');};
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
  $('pause').onclick=()=>show('pause');$('resume').onclick=()=>show('race');
  for(const button of buttons){
    button.onpointerdown=e=>{
      if(!running())return;
      e.preventDefault();button.setPointerCapture(e.pointerId);press(e.pointerId,button.dataset.key);
    };
    button.onpointerup=button.onpointercancel=button.onlostpointercapture=e=>release(e.pointerId);
    button.oncontextmenu=e=>e.preventDefault();
  }
  $('race').onpointerdown=e=>{
    if(!running()||!state.assisted||e.target.closest('#pad'))return;
    swipe={id:e.pointerId,x:e.clientX};$('race').setPointerCapture(e.pointerId);
  };
  $('race').onpointermove=e=>{
    if(swipe&&swipe.id===e.pointerId&&Math.abs(e.clientX-swipe.x)>32){
      const side=Math.sign(e.clientX-swipe.x);swipe=null;
      if(state.d>=650&&state.d<800)aim={x:side*2.6,end:800};
      else{
        const end=state.d>=265&&state.d<430?431:state.d>=1410&&state.d<1580?1581:state.d+60;
        aim={x:side*3,end};
      }
    }
  };
  $('race').onpointercancel=$('race').onpointerup=()=>{swipe=null;};
  window.addEventListener('keydown',e=>{
    if(!running()||e.repeat)return;
    if(keys[e.code]){e.preventDefault();press(e.code,keys[e.code]);}
    if(e.code==='Escape')show('pause');
  });
  window.addEventListener('keyup',e=>release(e.code));
  window.addEventListener('blur',reset);
  window.addEventListener('resize',resize);
  window.visualViewport?.addEventListener('resize',resize);
  window.addEventListener('familyv2:appearance',draw);
  canvas.addEventListener('webglcontextlost',()=>{cancelAnimationFrame(frame);unavailable();});
  FamilyV2.register({home,pause(){frozen=true;sync();},resume(){frozen=false;sync();if(running())canvas.focus();}});
  LearningGate.mount({gameId:'apex-rush',onLock(){locked=true;sync();},onUnlock(){locked=false;sync();}});
  loadTrack();sizeBuffer();home();
  if('serviceWorker' in navigator)navigator.serviceWorker.register('./sw.js');
}
