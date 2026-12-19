import * as T from './three.module.js';
import {point} from './world.js';

// One reusable transparent batch for the two air streams and moving highlights.
export function wake(scene){
  const geometry=new T.BufferGeometry();
  const points=new T.BufferAttribute(new Float32Array(72*6),3);
  points.setUsage(T.DynamicDrawUsage);geometry.setAttribute('position',points);
  const material=new T.LineBasicMaterial({color:0xa4ffff,transparent:true,depthWrite:false});
  const mesh=new T.LineSegments(geometry,material);
  mesh.frustumCulled=false;scene.add(mesh);
  const badge=document.getElementById('draft'),pad=document.getElementById('pad');
  let shownUntil=-1,previous=0,target=-1;
  return (s,level,motion)=>{
    if(s.time<previous)shownUntil=-1;
    previous=s.time;
    if(s.draftRate>0&&s.time>=shownUntil+1)shownUntil=s.time+1.2;
    badge.hidden=!(s.draftRate>0&&s.time<shownUntil);
    pad.style.setProperty('--wake',s.draft||0);
    if(s.draftTarget>=0)target=s.draftTarget;
    mesh.visible=motion&&s.draft>.01&&target>=0;
    if(!mesh.visible)return;
    const rival=s.rivals[target],gap=Math.max(5,Math.min(35,rival.d-s.d));
    material.opacity=.18+.65*s.draft;
    let n=0;
    const count=[6,10,14,18][level];
    for(const side of [-1,1])for(let j=0;j<count;j++){
      const t=(j/count+s.time*.85)%1;
      for(const k of [t,t+.032]){
        const x=rival.x+(s.x-rival.x)*k+side*(.72+k*.9);
        const p=point(s.d+(gap-2)*(1-k),x,.36+.18*Math.sin(j*5),s.branch);
        points.setXYZ(n++,p.x,p.y,p.z);
      }
      const x=s.x+side*(1.24+(j%4)*.13),d=s.d+3-6*t;
      for(const end of [d,d-.32]){
        const p=point(end,x,.18+(j%5)*.12,s.branch);
        points.setXYZ(n++,p.x,p.y,p.z);
      }
    }
    points.needsUpdate=true;geometry.setDrawRange(0,n);
  };
}

// Keep rear tyre contacts in world space so the tracks follow the actual turn.
export function sand(scene){
  const history=[],capacity=96;
  function batch(count,material,Type){
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.BufferAttribute(new Float32Array(count*3),3).setUsage(T.DynamicDrawUsage));
    g.setAttribute('effect',new T.BufferAttribute(new Float32Array(count*2),2).setUsage(T.DynamicDrawUsage));
    const mesh=new Type(g,material);
    mesh.frustumCulled=false;scene.add(mesh);
    return mesh;
  }
  const tracks=batch(capacity*12,new T.ShaderMaterial({
    transparent:true,depthWrite:false,side:T.DoubleSide,uniforms:{asphalt:{value:false}},
    vertexShader:`attribute vec2 effect; varying float alpha;
      void main(){alpha=effect.x;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`uniform bool asphalt;varying float alpha;
      void main(){gl_FragColor=vec4(asphalt?vec3(.009):vec3(.14,.055,.018),alpha);
        #include <colorspace_fragment>
      }`
  }),T.Mesh);
  const spray=batch(capacity*10,new T.ShaderMaterial({
    transparent:true,depthWrite:false,uniforms:{height:{value:1},asphalt:tracks.material.uniforms.asphalt},
    vertexShader:`attribute vec2 effect;uniform float height;varying vec2 fx;
      void main(){vec4 p=modelViewMatrix*vec4(position,1.);fx=effect;
        gl_PointSize=max(1.,effect.y*height*projectionMatrix[1][1]*.5/max(.1,-p.z));
        gl_Position=projectionMatrix*p;}`,
    fragmentShader:`uniform bool asphalt;varying vec2 fx;
      void main(){float r=length(gl_PointCoord*2.-1.);
        float a=1.-smoothstep(fx.y>.1?0.:.72,1.,r);
        vec3 tint=fx.y>.1?vec3(1.,.63,.31):vec3(.57,.26,.07);
        gl_FragColor=vec4(asphalt?vec3(.75,.79,.82):tint,fx.x*a);
        #include <colorspace_fragment>
      }`
  }),T.Points);
  function vertex(mesh,i,p,alpha,size=0){
    const {position,effect}=mesh.geometry.attributes;
    position.setXYZ(i,p.x,p.y,p.z);effect.setXY(i,alpha,size);
  }
  function finish(mesh,n){
    mesh.visible=n>0;
    mesh.geometry.setDrawRange(0,n);
    const {position,effect}=mesh.geometry.attributes;
    position.needsUpdate=effect.needsUpdate=true;
  }
  let run,broken=true;
  const v=new T.Vector3();
  return (s,vehicle,heading,level,active,motion,height)=>{
    if(!active||run!==s){history.length=0;broken=true;run=active?s:null;}
    tracks.visible=spray.visible=false;
    if(!active)return;
    const asphalt=s.series!=='raid';
    tracks.material.uniforms.asphalt.value=asphalt;
    const {axle,trackHalf}=vehicle;
    const last=history.at(-1),speed=Math.min(1,Math.abs(s.v)/65);
    if(s.flight||speed<.02)broken=true;
    else if(!last||Math.abs(s.d-last.d)>.22){
      const soil=Drive.surface(s.d,s.series,s.x);
      const strength=speed*(soil==='roca'?.18:soil==='grava'?.55:1);
      const sin=Math.sin(heading),cos=Math.cos(heading);
      const tyres=[-1,1].map(side=>{
        const d=s.d-axle*cos-side*trackHalf*sin,x=s.x-axle*sin+side*trackHalf*cos;
        const y=Drive.ramp(d,x)+.045,width=.09+.06*speed;
        return [point(d,x-width,y,s.branch),point(d,x+width,y,s.branch)];
      });
      history.push({d:s.d,time:s.time,tyres,strength,broken});broken=false;
      if(history.length>capacity)history.shift();
    }
    let marks=0,dots=0;
    spray.material.uniforms.height.value=height;
    for(let i=0;i<history.length;i++){
      const h=history[i],age=s.time-h.time,fade=1-Math.abs(s.d-h.d)/16;
      if(fade<=0)continue;
      for(let j=0;j<2;j++){
        const [a,b]=h.tyres[j];
        if(i&&!h.broken){
          const [c,d]=history[i-1].tyres[j];
          for(const p of [c,d,a,a,d,b])vertex(tracks,marks++,p,(.14+.46*h.strength)*fade);
        }
        if(!motion||age>.55)continue;
        const side=2*j-1,force=h.strength;
        for(let k=0;k<=(asphalt?0:level+1);k++){
          const seed=Math.sin(h.d*37+k*13+j),dust=k===0;
          const rise=dust?.18+age*(1+force):age*(2+force*5+seed*2-16*age);
          if(rise<0)continue;
          v.subVectors(b,a).normalize().multiplyScalar(side*age*(1+force*4+seed)+.5*a.distanceTo(b)).add(a);
          v.y+=rise;
          const alpha=force*(1-age/.55)*(dust?.32:.95);
          vertex(spray,dots++,v,alpha,dust?.32+age*5+force*.45:.035+.023*seed);
        }
      }
    }
    finish(tracks,marks);finish(spray,dots);
  };
}
