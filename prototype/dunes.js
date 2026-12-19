import {contactShadow,duneMaterial} from './surfaces.js';
import * as T from './three.module.js';
import {car} from './car.js';

const size=112, cells=40, stride=cells+1, spacing=size/cells, span=7;
const clamp=T.MathUtils.clamp;

// World coordinates never wrap. Only the slots holding the visible tiles do.
function height(x,z){
  const ridge=.074*z+.027*x+1.6*Math.sin(.033*x-.012*z);
  return .78*(6*Math.sin(.024*x-.019*z)+4*Math.cos(.039*z+.016*x)
    +4.3*Math.sin(ridge)-.95*Math.cos(2*ridge)+1.8*Math.sin(.089*x-.048*z));
}

// Interpolate the actual triangles for tyre marks, including across tile seams.
function surface(x,z){
  const u=x/spacing,v=z/spacing,i=Math.floor(u),j=Math.floor(v);
  const a=u-i,b=v-j,X=i*spacing,Z=j*spacing;
  const right=height(X+spacing,Z),back=height(X,Z+spacing);
  return a+b<1 ? height(X,Z)*(1-a-b)+right*a+back*b
    : height(X+spacing,Z+spacing)*(a+b-1)+right*(1-b)+back*(1-a);
}

function rock(i,j){
  // One jittered outcrop per half-sector; the border margin also bounds collision lookup.
  let seed=Math.imul(i,73856093)^Math.imul(j,19349663)^0x319ac1;
  function random(){
    seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;
    return (seed>>>0)/4294967296;
  }
  const x=(i+.14+.72*random())*size/2,z=(j+.14+.72*random())*size/2;
  const radius=1.1+random()*2.2;
  return {x,z,radius,y:surface(x,z)};
}

function terrain(group){
  const indices=[],tiles=[],stone=new T.DodecahedronGeometry();
  const facets=stone.attributes.position;
  const material=duneMaterial(T);
  for(let j=0;j<cells;j++)for(let i=0;i<cells;i++){
    const k=j*stride+i;
    indices.push(k,k+stride,k+1,k+1,k+stride,k+stride+1);
  }
  const base=stride*stride,total=base+4*facets.count;
  for(let k=base;k<total;k++)indices.push(k);
  const index=new T.Uint16BufferAttribute(indices,1);
  for(let n=0;n<span*span;n++){
    const g=new T.BufferGeometry();
    g.setIndex(index);
    for(const name of ['position','color'])g.setAttribute(name,new T.BufferAttribute(new Float32Array(total*3),3).setUsage(T.DynamicDrawUsage));
    const tile=new T.Mesh(g,material);
    tiles.push(tile);group.add(tile);
  }
  function fill(tile,i,j){
    const x=i*size,z=j*size;
    tile.position.set(x,0,z);
    const {position,color}=tile.geometry.attributes;
    let k=0;
    for(let row=0;row<=cells;row++)for(let col=0;col<=cells;col++){
      const X=x+col*spacing,Z=z+row*spacing,y=height(X,Z);
      const light=clamp(.84+.38*(y-height(X+1,Z-1))+.006*y+.024*Math.sin(X*.53+Z*.24),.42,1.15);
      position.setXYZ(k,X-x,y,Z-z);
      color.setXYZ(k++,light,.53*light*light+.025,.18*light*light+.018);
    }
    for(let n=0;n<4;n++){
      const r=rock(2*i+n%2,2*j+(n>>1));
      for(let m=0;m<facets.count;m++){
        const normal=stone.attributes.normal;
        const light=.16+.08*normal.getY(m)-.054*normal.getX(m)+.025*n;
        position.setXYZ(k,r.x-x+r.radius*facets.getX(m),r.y+r.radius*(.22+.92*facets.getY(m)),r.z-z+r.radius*facets.getZ(m));
        color.setXYZ(k++,light,.49*light,.29*light);
      }
    }
    position.needsUpdate=color.needsUpdate=true;
    tile.geometry.computeBoundingSphere();
  }
  let cx,cz;
  // Hysteresis keeps a turn along a seam from rebuilding a whole row every frame.
  return (x,z)=>{
    const a=Math.abs(x-(cx+.5)*size)<size*.59?cx:Math.floor(x/size);
    const b=Math.abs(z-(cz+.5)*size)<size*.59?cz:Math.floor(z/size);
    if(a===cx&&b===cz)return;
    for(let i=a-3;i<=a+3;i++)for(let j=b-3;j<=b+3;j++){
      if(Math.abs(i-cx)<=3&&Math.abs(j-cz)<=3)continue;
      fill(tiles[((i%span+span)%span)*span+(j%span+span)%span],i,j);
    }
    cx=a;cz=b;
  };
}

function sand(group,s,{axle,half}){
  const count=160,marks=new T.BufferGeometry(),dust=new T.BufferGeometry();
  const lines=new T.BufferAttribute(new Float32Array(count*12*3),3).setUsage(T.DynamicDrawUsage);
  const points=new T.BufferAttribute(new Float32Array(count*6*3),3).setUsage(T.DynamicDrawUsage);
  marks.setAttribute('position',lines);dust.setAttribute('position',points);
  const tracks=new T.Mesh(marks,new T.MeshBasicMaterial({color:0x803813,side:T.DoubleSide,transparent:true,opacity:.37,depthWrite:false}));
  const spray=new T.Points(dust,new T.PointsMaterial({color:0xffdf99,size:.14,transparent:true,opacity:.55,depthWrite:false}));
  spray.material.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
      diffuseColor.a*=1.-smoothstep(.1,.5,length(gl_PointCoord-.5));`);
  };
  tracks.frustumCulled=spray.frustumCulled=false;group.add(tracks,spray);
  const history=Array.from({length:count},()=>({time:-Infinity,edges:Array.from({length:4},()=>new T.Vector3())}));
  let next=0,last,used=0;
  marks.setDrawRange(0,0);
  function stamp(){
    if(s.air||s.rollover||Math.abs(s.v)<.4){last=null;return;}
    if(last&&Math.hypot(s.x-last.x,s.z-last.z)<.55)return;
    const h=history[next],sin=Math.sin(s.heading),cos=Math.cos(s.heading);
    h.x=s.x;h.z=s.z;h.time=s.time;h.force=Math.abs(s.v)/40;
    for(let k=0;k<4;k++){
      const side=(k<2?-half:half)+(k%2?.13:-.13);
      const x=s.x-axle*sin+side*cos,z=s.z+axle*cos+side*sin;
      h.edges[k].set(x,surface(x,z)+.035,z);
    }
    let offset=next*12;
    for(const k of [0,2]){
      const a=(last||h).edges[k],b=(last||h).edges[k+1];
      const c=h.edges[k],d=h.edges[k+1];
      for(const p of [a,b,c,c,b,d])lines.setXYZ(offset++,p.x,p.y,p.z);
    }
    next=(next+1)%count;last=h;lines.needsUpdate=true;
    used=Math.min(used+1,count);marks.setDrawRange(0,used*12);
  }
  function draw(level,motion){
    spray.visible=motion;
    spray.material.size=level===0?.15:.37;
    if(!motion)return;
    let n=0;
    for(const h of history){
      const age=s.time-h.time;
      if(age>.55)continue;
      for(let k=0;k<2+level;k++){
        const p=h.edges[k%2?3:0],seed=Math.sin(h.time*137+k*19);
        const rise=age*(2+h.force*5+seed*2-12*age);
        if(rise>0)points.setXYZ(n++,p.x+seed*age*3,p.y+rise,p.z+age*Math.cos(k+h.time*81)*3);
      }
    }
    dust.setDrawRange(0,n);points.needsUpdate=true;
  }
  return {stamp,draw};
}

export function dunes(group,model,paint,style,help){
  const stats=Drive.cars[model];
  const state={v:0,time:0,rollover:false,air:0,x:0,z:0,heading:0};
  const s=state,tiles=terrain(group),effects=sand(group,s,stats),variants=[];
  const shadow=contactShadow(T,model);
  group.add(shadow);
  let wheelMetres=0;
  let vertical=0,side=0,steer=0,roll=0,rollTime=0,braking=false;
  let pitch=0,bank=0,ground=0,obstacle,cameraRock;
  function support(){
    const sin=Math.sin(s.heading),cos=Math.cos(s.heading),{axle,half}=stats;
    function tyre(f,r){return height(s.x+f*sin+r*cos,s.z-f*cos+r*sin);}
    const fl=tyre(axle,-half),fr=tyre(axle,half),bl=tyre(-axle,-half),br=tyre(-axle,half);
    pitch=Math.atan((fl+fr-bl-br)/(4*axle));
    bank=Math.atan((fr+br-fl-bl)/(4*half));
    ground=(fl+fr+bl+br)/4;
  }
  function reset(){
    s.v=s.air=vertical=side=steer=roll=rollTime=0;
    s.rollover=braking=false;
    support();effects.stamp();
  }
  function flip(direction){
    s.rollover=true;rollTime=0;roll=Math.sign(direction)||1;
    s.v*=.32;side*=.4;
  }
  function tick(input,dt){
    s.time+=dt;
    braking=!!input.brake;
    const turn=input.steer==null?Number(!!input.right)-Number(!!input.left):clamp(input.steer,-1,1);
    const y=ground+s.air,airborne=s.air>0;
    if(s.rollover){
      rollTime+=dt;
      if(rollTime>=1.65){reset();return;}
      s.v*=Math.exp(-3*dt);side*=Math.exp(-3*dt);
    }else if(!airborne){
      steer+=(turn-steer)*(1-Math.exp(-8*dt));
      const gas=help||input.gas,top=23+stats.speed*.24;
      const target=braking?(help||s.v>0?0:-11):gas?top:0;
      const force=braking?(s.v>0?24:8):gas?8+stats.accel*.08:3.6;
      s.v+=clamp(target-s.v,-force*dt,force*dt);
      if(s.v)s.v-=9.81*Math.sin(pitch)*dt;
      // Rotate the velocity into the new body frame before applying lateral tyre grip.
      const yaw=steer*s.v*dt/(6+.68*Math.abs(s.v));
      s.heading+=yaw;
      const v=s.v*Math.cos(yaw)+side*Math.sin(yaw);
      const slip=side*Math.cos(yaw)-s.v*Math.sin(yaw)-9.81*Math.sin(bank)*dt;
      side=v?slip*Math.exp(-stats.grip*.071*dt):0;
      s.v=v;
      vertical=s.v*Math.tan(pitch)+side*Math.tan(bank);
    }
    const sin=Math.sin(s.heading),cos=Math.cos(s.heading);
    wheelMetres+=s.v*dt;
    s.x+=(s.v*sin+side*cos)*dt;s.z+=(side*sin-s.v*cos)*dt;
    const i=Math.floor(s.x*2/size),j=Math.floor(s.z*2/size);
    if(!obstacle||obstacle.i!==i||obstacle.j!==j)obstacle={i,j,...rock(i,j)};
    const dx=s.x-obstacle.x,dz=s.z-obstacle.z,d=Math.hypot(dx,dz),limit=obstacle.radius+1.1;
    if(d<limit&&y<obstacle.y+obstacle.radius*1.14){
      const nx=dx/(d||1),nz=dz/(d||1);
      s.x=obstacle.x+nx*limit;s.z=obstacle.z+nz*limit;
      const impact=-s.v*(nx*sin-nz*cos)-side*(nx*cos+nz*sin);
      if(impact>0){
        s.v+=impact*1.15*(nx*sin-nz*cos);side+=impact*1.15*(nx*cos+nz*sin);
        s.heading+=.28*Math.sign(nx*cos+nz*sin)*Math.sign(s.v);
        if(!s.rollover&&impact>12+stats.strength*.12)flip(nx*cos+nz*sin);
      }
    }
    support();
    const gap=y+(vertical-16*dt)*dt-ground;
    vertical-=32*dt;
    s.air=Math.max(0,gap);
    if(!s.air){
      const hit=s.v*Math.tan(pitch)+side*Math.tan(bank)-vertical;
      if(airborne&&!s.rollover&&hit*(.45+Math.abs(bank)+Math.abs(side)*.035)>17+stats.strength*.075)flip(bank||side);
      vertical=0;
    }
    effects.stamp();
  }
  function step(input,dt){
    const steps=Math.ceil(dt*60);
    for(let i=0;i<steps;i++)tick(input,dt/steps);
  }
  function draw(camera,level,motion,light){
    tiles(s.x,s.z);effects.draw(level,motion);
    if(!variants[level]){
      variants[level]=car(T,paint,model,level,style);
      group.add(variants[level]);
    }
    const body=variants[level];
    variants.forEach(v=>v.visible=v===body);
    if(light)body.userData.setEnvironment(light.high,light.low,light.sun);
    body.userData.setWheels(wheelMetres,steer);
    body.userData.setBrake(braking);
    const angle=roll*2*Math.PI*clamp(rollTime/1.45,0,1);
    const tilt=s.air?Math.atan2(vertical*Math.sign(s.v),Math.max(12,Math.abs(s.v))):pitch;
    body.position.set(s.x,ground+.055+s.air+.87*(1-Math.cos(angle)),s.z);
    body.rotation.set(tilt,-s.heading,bank/(1+s.air)+angle,'YXZ');
    shadow.position.set(s.x,ground+.065,s.z);shadow.rotation.set(pitch,-s.heading,bank,'YXZ');
    shadow.material.uniforms.lift.value=s.air;
    const sin=Math.sin(s.heading),cos=Math.cos(s.heading),back=8.6+(motion?Math.abs(s.v)*.04:0);
    const x=s.x-back*sin,z=s.z+back*cos;
    // Raise the chase camera if a boulder sits between it and the car.
    const i=Math.floor(x*2/size),j=Math.floor(z*2/size);
    if(!cameraRock||cameraRock.i!==i||cameraRock.j!==j)cameraRock={i,j,...rock(i,j)};
    const dx=s.x-cameraRock.x,dz=s.z-cameraRock.z;
    const behind=dx*sin-dz*cos;
    let eye=Math.max(height(x,z)+2.4,ground+3.8+.75*s.air);
    if(behind>0&&behind<back+cameraRock.radius&&Math.abs(dx*cos+dz*sin)<cameraRock.radius+1){
      const roof=cameraRock.y+1.14*cameraRock.radius+.5;
      eye=Math.max(eye,body.position.y+(roof-body.position.y)*back/Math.max(3,behind));
    }
    camera.position.set(x,eye,z);
    camera.fov=53+Math.max(0,1-camera.aspect)*43;
    camera.updateProjectionMatrix();
    camera.lookAt(s.x+sin*4,ground+1.15+s.air+1.7*Math.sin(pitch),s.z-cos*4);
  }
  reset();
  return {step,draw,reset,state};
}
