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
