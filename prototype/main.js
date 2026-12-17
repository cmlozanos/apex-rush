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
  const renderer=new T.WebGLRenderer({canvas,context:gl});
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(55,1,.2,330);
  scene.fog=new T.Fog(0xffd4b0,85,310);
  const sky=new T.Mesh(new T.SphereGeometry(315,32,16),new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,uniforms:{dark:{value:0}},
    vertexShader:`varying vec3 v; void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec3 v;uniform float dark;
    void main(){vec3 n=normalize(v);float a=smoothstep(0.,.5,n.y);
    vec3 col=mix(vec3(1.,.83,.69),vec3(.18,.57,.96),a);
    col=mix(col,mix(vec3(.55,.29,.53),vec3(.05,.06,.22),a),dark);
    float d=distance(n,normalize(vec3(.26,.17,-1.)));
    gl_FragColor=vec4(col+vec3(.3,.26,.12)*exp(-12.*d)+vec3(.5,.5,.38)*(1.-smoothstep(.089,.093,d)),1.);}`
  }));
  scene.add(sky);world(scene);
  const fleet=[0x00eaca,0xff5837,0xfdae22,0x9270ff,0x48adff,0xf23b81].map(paint=>{
    const body=car(T,paint);
    const shadow=new T.Mesh(new T.CircleGeometry(1,16),new T.MeshBasicMaterial({color:0x111224}));
    shadow.geometry.rotateX(-Math.PI/2);shadow.scale.set(1.32,1,2.48);
    scene.add(body,shadow);return {body,shadow};
  });
  let state=Drive.create(true),mode='menu',locked=true,frozen=false,last=0,frame,credit=0,run=0;
  const buttons=Array.from(document.querySelectorAll('#pad button'));
  const keys={ArrowLeft:'left',ArrowRight:'right',ArrowDown:'brake',Space:'nitro'};
  const held=new Map(),taps=new Set();
  let swipe=null,choice=0;
  function running(){return mode==='race'&&!locked&&!frozen&&!document.hidden&&$('error').hidden;}
  function updateButtons(){
    const down=new Set(held.values());
    buttons.forEach(b=>b.classList.toggle('down',down.has(b.dataset.key)));
  }
  function press(id,key){held.set(id,key);taps.add(key);updateButtons();}
  function release(id){held.delete(id);updateButtons();}
  function reset(){swipe=null;choice=0;held.clear();taps.clear();updateButtons();last=credit=0;}
  function draw(){
    const s=state, motion=FamilyV2.motionAllowed();
    const dark=FamilyV2.theme()==='dark';
    sky.material.uniforms.dark.value=dark?1:0;
    scene.fog.color.setHex(dark?0x8c4a87:0xffd4b0);
    [s,...s.rivals].forEach((r,i)=>{
      const {body,shadow}=fleet[i];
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
      body.rotation.set(!i&&s.flight?s.vertical*.038:pitch,-yaw-(i?0:s.yaw+s.spin+slide),i?0:s.roll,'YXZ');
      body.userData.flames.visible=!i&&!!s.boost;
    });
    const menu=mode==='menu'||mode==='finish';
    const pull=motion?Math.min(1,s.v/80):0;
    const back=menu?7:7.9+pull*.75;
    const lateral=menu?3.4:s.x*.84-(motion?s.yaw*2:0);
    camera.position.copy(point(s.d-back,lateral,menu?1.85:3.15+s.air*.64,s.branch));
    const target=point(s.d+(menu?0:10),menu?(camera.aspect>1?-3.1:0):s.x*.72,menu?.86:1.1+s.air*.43,s.branch);
    camera.fov=(menu?37:48+pull*9+(motion?s.boost*2:0))+Math.max(0,1-camera.aspect)*43;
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
    buttons[3].classList.toggle('perfect',s.syncWindow);
  }
  function resize(){
    const w=canvas.clientWidth,h=canvas.clientHeight,k=Math.min(1,960/w,600/h);
    camera.aspect=w/h;renderer.setSize(w*k,h*k,false);draw();
  }
  function tick(now){
    if(!running())return;
    if(last)credit+=Math.min(.2,(now-last)/1000);
    last=now;
    while(credit>=1/60&&!state.finished){
      const input={};
      held.forEach(key=>input[key]=true);taps.forEach(key=>input[key]=true);taps.clear();
      if(choice&&state.d<800&&!input.left&&!input.right){
        const error=choice*2.6-state.x-state.yaw*state.v/7;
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
    $('auto').hidden=$('manual').hidden=next==='pause';$('resume').hidden=next!=='pause';
    $('summary').textContent=next==='finish'?`¡Meta! ${state.rank}º · ${state.time.toFixed(2)} s · +10 ★`:next==='pause'?'Pausa':'Elige cómo conducir';
    if(next==='race')canvas.focus();
    sync();draw();
  }
  function start(help){state=Drive.create(help);run++;show('race');}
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
    if(!running()||!state.assisted||state.d<650||state.d>=800||e.target.closest('#pad'))return;
    swipe={id:e.pointerId,x:e.clientX};$('race').setPointerCapture(e.pointerId);
  };
  $('race').onpointermove=e=>{
    if(swipe&&swipe.id===e.pointerId&&Math.abs(e.clientX-swipe.x)>32){
      choice=Math.sign(e.clientX-swipe.x);swipe=null;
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
  FamilyV2.register({home(){state=Drive.create(true);show('menu');},pause(){frozen=true;sync();},resume(){frozen=false;sync();if(running())canvas.focus();}});
  LearningGate.mount({gameId:'apex-rush',onLock(){locked=true;sync();},onUnlock(){locked=false;sync();}});
  resize();
  if('serviceWorker' in navigator)navigator.serviceWorker.register('./sw.js');
}
