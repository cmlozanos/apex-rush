import * as T from './three.module.js';
import {surfaceMaterial} from './surfaces.js';

// Integrate curvature once; lateral offsets follow the local road normal.
const spine=[],leadIn=40;
let lap=0;
function wrap(d,length){
  const r=d%length;
  return r<0?(r+length)%length:r;
}
// Opposite half-laps have opposite tangents. Normalize midpoint quadrature
// to exactly half a turn, then reflect the samples about the lap centre.
function closedSpine(length){
  const half=length/2;
  let angle=0,x=0,z=0;
  for(let i=0;i<half;i++){
    spine.push({angle});
    angle+=Drive.curve(i+.5);
  }
  const scale=Math.PI/angle;
  for(let i=0;i<half;i++){
    const a=spine[i];
    a.x=x;a.z=z;a.angle*=scale;
    const heading=(a.angle+(i+1===half?Math.PI:spine[i+1].angle*scale))/2;
    x+=Math.sin(heading);z-=Math.cos(heading);
  }
  for(let i=0;i<half;i++){
    const a=spine[i];
    spine.push({x:x-a.x,z:z-a.z,angle:a.angle+Math.PI});
  }
  spine.push({x:0,z:0,angle:2*Math.PI});
}
export function point(d,lateral=0,up=0,branch=0){
  if(lap){
    d=wrap(d,lap);
    const i=Math.floor(d),f=d-i,a=spine[i],b=spine[i+1];
    const angle=a.angle+(b.angle-a.angle)*f;
    return new T.Vector3(a.x+(b.x-a.x)*f+lateral*Math.cos(angle),Drive.height(d)+up,
      a.z+(b.z-a.z)*f+lateral*Math.sin(angle));
  }
  d=Math.min(spine.length-1-leadIn,Math.max(-leadIn,d));
  const a=spine[Math.floor(d)+leadIn], delta=d-Math.floor(d);
  const dx=lateral+Drive.offset(d,branch),sn=Math.sin(a.angle),cs=Math.cos(a.angle);
  return new T.Vector3(a.x+dx*cs+delta*sn,Drive.height(d)+up,a.z+dx*sn-delta*cs);
}
// Asphalt, kerb, rail and foundation, in track order.
const surfaces=[
  [0x494949,0xad3731,0xbdc2c0,0x149fae],
  [0x242043,0xf437ae,0x44fbff,0x121329],
  [0x493739,0xf89a35,0xffde78,0xbd6343],
  [0x435771,0x278ddc,0xbdfaff,0x88bdde],
  [0x302839,0xff5821,0xffb22b,0xff5021],
  [0x304340,0xffbc31,0x94ffab,0x137e75],
  [0x557296,0x1263d4,0xffd348],
  [0x211e42,0x995aff,0x51fff0]
];

export function world(scene,index=0,drag=false,series){
  const raid=series==='raid',kart=series==='kart',closed=kart||series==='formula';
  const jumps=!drag&&!closed&&!raid&&series!=='street';
  const {length,first,second,split,join}=Drive.course();
  const theme=index%surfaces.length,variant=Math.floor(index/surfaces.length);
  const start=closed?0:-leadIn,end=closed?length:length+200,rampLength=30;
  const offset=d=>!closed&&!drag&&d>split&&d<join?Drive.offset(d,1):0;
  const onRamp=(d,start)=>jumps&&d>=start&&d<start+rampLength;
  const bridgeStart=drag?90:first+80,galleryStart=second+300;
  spine.length=0;
  lap=closed?length:0;
  if(closed)closedSpine(length);
  else{
    let x=0,z=0,angle=0;
    for(let d=start;d<=end+180;d++){
      spine.push({x,z,angle});
      angle+=Drive.curve(d+.5);
      x+=Math.sin(angle);z-=Math.cos(angle);
    }
  }
  const [road,kerb,rail,floor]=raid?[0xe0a763,0xef5728,0xffdc57,0xce884a]:
    kart?[0x434544,0xffb91f,0x18ced1,0x72ac61]:closed?[0x464749,0xcc372e,0xffffff,0x65a156]:surfaces[theme];
  const shade=new T.Color(road).multiplyScalar(.91);
  const material=surfaceMaterial(T,theme,series,index===0&&!drag&&!series);
  // Keep the complete deck and silhouettes; batch optional detail independently.
  const batch=()=>({positions:[],colors:[],coords:[],indices:[]});
  const base=batch(),detail=batch(),palette=new Map(),chunks=[];
  let target=base;
  const ab=new T.Vector3(),ac=new T.Vector3();
  // Metres in the surface's own frame. Unmarked geometry uses class zero.
  function mapped(p,u,v,kind){
    p.u=u;p.v=v;p.kind=kind;
    return p;
  }
  function face(paint,...points){
    if(!palette.has(paint)){
      const c=new T.Color(paint);
      palette.set(paint,c.toArray().map(v=>Math.round(v*65535)));
    }
    const {positions,colors,coords,indices}=target;
    const tint=palette.get(paint),i=positions.length/3;
    for(const p of points){
      // Reject collapsed triangles at the precision actually uploaded to WebGL.
      p.set(Math.fround(p.x),Math.fround(p.y),Math.fround(p.z));
      positions.push(p.x,p.y,p.z);colors.push(...tint);
      coords.push(p.u??0,p.v??0,p.kind??0);
    }
    for(let k=1;k<points.length-1;k++){
      ab.subVectors(points[k],points[0]);ac.subVectors(points[k+1],points[0]);
      ab.cross(ac);
      if(ab.lengthSq()<=1e-12)continue;
      // Mirrored half-decks and junction fans must receive the same light.
      const kind=points[0].kind;
      if((kind===1||kind===2||kind===4)&&ab.y<0)indices.push(i,i+k+1,i+k);
      else indices.push(i,i+k,i+k+1);
    }
  }
  function tri(a,b,c,color){face(color,a,b,c);}
  function quad(a,b,c,d,color){face(color,a,b,c,d);}
  function flush({positions,colors,coords,indices},start,end){
    if(!indices.length)return;
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));
    geo.setAttribute('color',new T.Uint16BufferAttribute(colors,3,true));
    geo.setAttribute('roadCoord',new T.Float32BufferAttribute(coords,3));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    geo.computeBoundingSphere();
    const mesh=new T.Mesh(geo,material);
    scene.add(mesh);
    if(positions===base.positions&&signals&&!signals.attribute)signals.attribute=geo.attributes.color;
    if(start!==undefined)chunks.push({mesh,start,end});
    positions.length=colors.length=coords.length=indices.length=0;
  }
  // Rigid landmarks: local coordinates across, up, forward along the tangent.
  function frame(d,x){
    const o=point(d,x),a=spine[d-start].angle,s=Math.sin(a),c=Math.cos(a);
    return (u,y,t=0)=>new T.Vector3(o.x+c*u+s*t,o.y+y,o.z+s*u-c*t);
  }
  // Stack faceted rings. A zero radius closes a peak or a flat cap.
  function profile(p,n,levels,phase=0,rough=0){
    let prev;
    for(const [y,r,light,dark,shift=0] of levels){
      const ring=[];
      for(let i=0;i<n;i++){
        const a=i*2*Math.PI/n+phase;
        const radius=r*(1+rough*Math.sin(i*7.8+phase));
        const rise=rough*r*Math.cos(i*3.6+phase+y*.1);
        ring.push(p(shift+radius*Math.cos(a),y+rise,radius*Math.sin(a)));
      }
      if(prev)for(let i=0;i<n;i++){
        const j=(i+1)%n,color=Math.cos((i+.5)*2*Math.PI/n+phase+.65)>0?dark:light;
        if(!r)tri(prev[i],prev[j],ring[i],color);
        else quad(prev[i],prev[j],ring[j],ring[i],color);
      }
      prev=ring;
    }
  }
  function palm(d,x){
    const p=frame(d,x),height=7+2*Math.cos(d),lean=1.4*Math.sin(d+x);
    profile(p,5,[[-2,.42],[height*.5,.27,0x89503e,0x55343b,lean*.2],
      [height,.16,0xba8151,0x734542,lean],[height+.28,.44,0x719338,0x40582d,lean]]);
    const crown=p(lean,height+.2);
    for(let j=0;j<10;j++){
      if(j===5)target=detail;
      const t=j*2.4+d,dx=Math.cos(t),dz=Math.sin(t),span=3.6+.8*Math.sin(j+d);
      const lift=1.3+Math.cos(j*8+x);
      const leaf=(r,y,w)=>p(lean+span*r*dx-w*dz,height+y,span*r*dz+w*dx);
      const rib=leaf(.48,lift,0),tip=leaf(1,lift*.7-1.8,0);
      for(const side of [-1,1]){
        const edge=leaf(.53,lift-.42,side*.59),end=leaf(.81,lift*.8-.97,side*.31);
        const color=side<0?0x31402a:j%2?0x8e9b48:0x5f712d;
        tri(crown,rib,edge,color);quad(rib,tip,end,edge,color);
        if(j>=5){
          // Split the drooping tips into separate pinnae in the near LOD.
          for(let k=0;k<5;k++){
            const t=k/5,a=edge.clone().lerp(end,t),b=edge.clone().lerp(end,t+.17);
            tri(a,b,leaf(.64+t*.34,lift*(.69-.12*t)-.9-t,side*(.98-.49*t)),color);
          }
        }
      }
    }
    target=base;
  }
  function arch(d,segments,r,paint){
    const p=frame(d,0);
    const v=(i,radius,t=0)=>p(radius*Math.cos(i*Math.PI/segments),radius*Math.sin(i*Math.PI/segments)-1,t);
    for(let i=0;i<segments;i++){
      quad(v(i,r),v(i+1,r),v(i+1,r+1),v(i,r+1),i%3?paint:rail);
      quad(v(i,r),v(i+1,r),v(i+1,r,1),v(i,r,1),i%3?rail:kerb);
    }
  }
  function city(d,side,x,w,h){
    const p=frame(d,side*x),light=d%3?rail:kerb;
    // Facade coordinates are horizontal distance along the wall and elevation.
    const wall=(u,y,t)=>mapped(p(u,y,t),u,y,5);
    const panel=(l,r,y,top,t,color)=>quad(p(l,y,t),p(r,y,t),p(r,top,t),p(l,top,t),color);
    for(const u of [-w,w]){
      quad(wall(-w,-30,u),wall(w,-30,u),wall(w,h,u),wall(-w,h,u),0x29254d);
      const sideWall=(t,y)=>mapped(p(u,y,t),t,y,5);
      quad(sideWall(-w,-30),sideWall(w,-30),sideWall(w,h),sideWall(-w,h),0x181939);
    }
    quad(p(-w,h,-w),p(w,h,-w),p(w,h,w),p(-w,h,w),0x53456e);
    panel(-w,w,h-1,h,-w-.05,light);
    panel(-w+.4,-w+.8,-12,h-1,-w-.06,light);
    const u=-side*(w+.08);
    quad(p(u,h-1,-w),p(u,h-1,w),p(u,h,w),p(u,h,-w),light);
    if(h%3){
      profile(p,4,[[h,w*.7],[h+4,w*.7,0x41336c,0x242344],[h+4,0,0x795997,0x463562]],Math.PI/4);
      if(h%2)profile(p,4,[[h+4,.22],[h+10,.12,rail,rail],[h+11,0,0xff467d,0xff467d]]);
    }
    target=detail;
    for(let y=h-4;y>-6;y-=6){
      const color=y%5<2?0x605bac:0xffcd85;
      panel(-w+1,w*.25,y,y+.42,-w-.08,color);
      quad(p(u,y,-w+.5),p(u,y,w-1),p(u,y+.5,w-1),p(u,y+.5,-w+.5),y%4?0x376aa7:light);
    }
    if(w===6){
      panel(w-3,w-.4,3,11,-w-.18,light);
      for(let i=4;i<11;i+=2)panel(w-2.6,w-1,i,i+.7,-w-.24,0x34235e);
    }
    target=base;
  }
  function planet(d,x,h,r){
    const p=frame(d,x);
    profile(p,12,[[h-r,.1],[h-r*.65,r*.76,0x56309a,0x382976],
      [h,r,0x9750cc,0x573b99],[h+r*.25,r*.97,0xff93af,0xc363bc],
      [h+r*.75,r*.66,0xea73ac,0xac52ab],[h+r,0,0xffc69e,0xff91a0]]);
    const v=(i,k)=>{
      const a=i*Math.PI/12,u=k*r*Math.cos(a),t=k*r*Math.sin(a);
      return p(u,h+.32*u+.24*t,t);
    };
    for(let i=0;i<24;i++)for(const [l,b,color] of [[1.18,1.6,0xffb675],[1.69,1.76,0xffeded]]){
      quad(v(i,l),v(i+1,l),v(i+1,b),v(i,b),color);
    }
  }
  // Reuse the local palette and static batches for the two alternate routes.
  function landmark(d){
    if(!variant||d<0||d>=length||(!drag&&d>=split-10&&d<=join+10))return;
    if(variant===1&&d%320===35){
      // Paired navigation spires, banded in the colours of this circuit.
      for(const side of [-1,1]){
        const p=frame(d,side*9);
        profile(p,6,[[-24,1.45],[7,1,road,0x20243f],[8,1.25,rail,rail],
          [10,.85,kerb,road],[11,1.1,rail,rail],[15,0,kerb,rail]],Math.PI/6);
      }
    }
    if(variant===2&&d%360===65){
      // Nested portals. Leave a clear approach and flight path at both jumps.
      if(!drag&&((d>=first-20&&d<first+110)||(d>=second-20&&d<second+110)))return;
      for(let j=0;j<3;j++)arch(d+j*5,8,12-j,kerb);
    }
  }
  // The tracks are part of the sand mesh, not overlapping transparent decals.
  const desert={
    arena:[0xedb670,0xe8af66,0xbe8547],dunas:[0xffd38a,0xf6c47a,0xd8994d],
    roca:[0xaf7350,0x9f6747,0x80533f],grava:[0xc99b78,0xc19573,0x90674d]
  };
  // Compacted centre, second pass and wheel tracks; retain the natural shoulders.
  const compacted={
    arena:[0x99592f,0x92532d,0x673720],dunas:[0xb87537,0xae6d32,0x774225],
    roca:[0x69443d,0x634038,0x40292a],grava:[0x836354,0x7a5c50,0x493534]
  };
  function desertStage(d,side,band,at,size){
    const surface=Drive.surface(d+2.5,series,side*3);
    const [sand,,rut]=desert[surface];
    band(6.6,0,11,0,0xca9253,4);band(11,0,31,0,sand,4);
    band(31,0,35,3,0xe6a75e,4);band(35,3,52,-24,0xc98c52,4);
    if((d+(side>0?30:0))%60===0){
      const h=(surface==='dunas'?10:3)+size*10;
      const centre=77+size*18;
      profile(at(centre),9,[[-32,43],[-3,41,0xda8c45,0xb86c38],
        [h*.46,22,0xffc879,0xde9148],[h,0,0xffdc93,0xf0ab5d,side*12]],size);
    }
    if(d%20===0){
      const p=at(7.4);
      profile(p,4,[[-.3,.15],[1,.17,0x302836,0x302836],[1.6,.21,0xffffff,rail],[2,.21,kerb,kerb],[2,0,rail,rail]]);
    }
    if(d>=0&&d<=length&&(d%(250+variant*25)===0||d===length)){
      const p=at(8.5);
      quad(p(-.09,-.3),p(.09,-.3),p(.09,6),p(-.09,6),0x382a32);
      quad(p(0,6),p(side*2.4,6),p(side*2.4,1.1),p(0,1.1),0x152744);
      tri(p(side*2,5.3,-.08),p(side*.25,3.6,-.08),p(side*2,1.9,-.08),rail);
    }
    if(surface==='roca'&&d%10===0){
      const h=4+size*4;
      profile(at(Math.abs(Drive.rockX(d,side))||17),8,[[-3,2.3],[1.6,2.22,0x794333,0x512e2a],
        [h*.76,1.93,0x996047,0x704033],[h,.98,0xd38c58,0xba7246,side*.52],
        [h+.25,0,0xf4b77b,0xd38c58,side*.7]],size,.12);
    }
    target=detail;
    const stones=surface==='grava'?3:d%15===0?1:0;
    for(let i=0;i<stones;i++){
      const r=.2+.35*Math.abs(Math.sin(d+i));
      const rock=at(32+size*3+i);
      profile((x,y,z)=>rock(x,y,z+2*Math.sin(i*5+d)),4,
        [[-.6,r],[r*.32,r*.8,rut,0x976048],[r*.6,0,0xeabd88,rut]],i,.19);
    }
    target=base;
  }
  function kartPark(d,side,band,at){
    // Low two-tone barriers, tyre stacks and pennants instead of pit buildings.
    band(6.6,0,8.5,0,0x287b95);band(8.5,0,10.3,0,0x84bf51);
    band(10.3,0,15,0,0xdac290);
    band(15,0,15,.75,d%10?rail:kerb);band(15,.75,15.65,.75,0x242938);
    band(15.65,.75,15.65,0,0x292e41);band(15.65,0,24,-1,0x72ac61);
    band(24,-1,27,-20,0x427549);
    if(d%20===0){
      const p=at(16.6);
      for(let i=0;i<3;i++){
        const y=i*.4,color=i===1?kerb:0x252839;
        profile(p,8,[[y-.08,.57],[y+.25,.57,color,color],[y+.32,.29,0x505369,0x363849]]);
      }
    }
    if(d%60===0){
      const p=at(18);
      profile(p,4,[[-1,.09],[4,.09,0xffffff,0x8994ae]]);
      tri(p(0,4),p(side*2,3.45),p(0,2.8),d%120?kerb:rail);
    }
  }
  function circuit(d,side,band,at){
    const pits=side>0&&(d<180||d>=length-160);
    const stands=side<0&&((d+40)%(450+variant*50)<185||d>=length-160);
    band(6.6,0,8.5,0,0x238e86);band(8.5,0,10,0,0x71a55b);band(10,0,10.3,0,rail);
    band(10.3,0,15,0,0xc9b693);
    band(15,0,15,1,0xcdd6da);band(15,1,15,1.2,kerb);
    band(15,0,44,-2,0x71a55b);band(44,-2,54,-25,0x487948);
    if(pits){
      band(16,0,16,3.8,d%15?0x293947:0xd6dfe1,d%15?5:0);
      band(16,3.8,16,4.4,kerb);band(16,4.4,16,7,0x4f8194,5);
      band(16,7,16,7.5,rail);band(14,7.5,24,7.5,0xe4ecf4);
      target=detail;
      band(14,7.15,14,7.5,0x34475b);
      band(15.85,4.65,15.85,4.78,0xb0e8fa);
      if(d%15){
        band(15.9,3.35,15.9,3.54,0xfff6c4);
        band(15.9,.25,15.9,.6,d%30<15?0xe53936:0x278ddc);
      }
      const post=at(15.8);
      quad(post(0,4.4),post(0,4.4,.18),post(0,7,.18),post(0,7),0x203348);
      target=base;
      if(d%15===0){
        const p=at(16);
        quad(p(0,0),p(7,0),p(7,7.5),p(0,7.5),0x8b99a6);
      }
    }else if(stands){
      band(16,0,16,2,0x606977);band(16,2,28,10,0x304a68);
      band(28,10,28,14,0x9baec1);band(28,14,14,12,0x425369);
      band(14,12,14,12.55,d%20?rail:kerb);
      target=detail;
      if(d%15===0){
        const p=at(27);
        quad(p(0,9),p(.36,9),p(.36,13.8),p(0,13.8),0xd7e5ec);
        quad(p(0,13.8),p(0,13.25),p(12,11.67),p(12,11.94),0x9baec1);
      }
      for(let row=0;row<6;row++){
        const u=16+2*row,y=2+row*4/3;
        const seats=[0xffca47,0xe65449,0x86c7dc,rail];
        band(u,y,u,y+.8,seats[(row+d/5)&3]);
        const p=at(u+.48);
        for(let i=0;i<4;i++){
          const t=.5+i*1.2,top=y+1.34+.23*Math.sin(d+row*3+i*7);
          quad(p(0,y+.68,t-.36),p(0,y+.68,t+.36),p(0,top,t+.21),p(0,top,t-.21),seats[(d+row+i)&3]);
          tri(p(0,top,t-.19),p(0,top,t+.19),p(0,top+.36,t),i%2?0xffd3a8:0x463444);
        }
      }
      target=base;
    }else if(d%40===0){
      const p=at(30+4*Math.sin(d));
      profile(p,5,[[-3,.6],[4,.45,0x73513b,0x462f29]]);
      profile(p,7,[[2,2],[5,5,0x326b47,0x214f45],[9+2*Math.sin(d),0,0x66993f,0x458245]],d);
    }
  }
  // The gantry is part of the first static deck batch. Update its five
  // contiguous light ranges only at a change of signal, never per frame.
  let signals,litCount=0;
  function startGantry(d){
    const p=frame(d,0);
    for(const side of [-1,1]){
      profile(frame(d,side*7.8),4,[[-1,.55],[8,.55,0xced5df,0x5f7384],[8,0,rail,rail]]);
    }
    quad(p(-8,5),p(8,5),p(8,8),p(-8,8),0x20283a);
    quad(p(-8,8),p(8,8),p(8,8,1),p(-8,8,1),0x738695);
    signals={offset:base.colors.length,off:new T.Color(0x414658),on:new T.Color(0xfb4033)};
    for(let i=-2;i<=2;i++)for(const y of [5.7,6.8]){
      const x=i*1.15;
      for(let j=0;j<8;j++){
        const v=k=>p(x+.39*Math.cos(k*Math.PI/4),y+.39*Math.sin(k*Math.PI/4),-.08);
        tri(p(x,y,-.08),v(j),v(j+1),0x414658);
      }
    }
  }
  function landscape(d,side,bridge,cuts){
    target=base;
    // Follow the outer envelope of both branches, including their junctions.
    const edge=t=>offset(d+t);
    const v=(t,x,y)=>point(d+t,side*(edge(t)+x),y);
    function band(x,y,u,h,color,kind=0){
      const vertex=(t,r,lift)=>kind===5?mapped(v(t,r,lift),d+t,lift,5):
        mapped(v(t,r,lift),side*r,d+t,kind);
      for(let j=1;j<cuts.length;j++){
        const a=cuts[j-1],b=cuts[j];
        quad(vertex(a,x,y),vertex(b,x,y),vertex(b,u,h),vertex(a,u,h),color);
      }
    }
    const x=edge(0),wave=Math.sin(d*1.37+side*7+variant*2.1),size=.5+.5*wave;
    const at=u=>frame(d,side*(x+u));
    if(raid)return desertStage(d,side,band,at,size);
    if(kart)return kartPark(d,side,band,at);
    if(closed)return circuit(d,side,band,at);
    const section=Math.floor(d/200)+variant;
    // Vertical fascia shares the exact outer boundary of the deck.
    band(6.6,0,6.6,-1.1,0x20243f);
    if(theme===0){ // Costa Esmeralda: cable stays, headlands and a lit gallery.
      if(bridge){
        band(7,1,7,1.25,0xff8854);
        if(d%90===0){
          const p=at(8);
          profile(p,4,[[-30,1],[17,1,0xff653c,0xc33739],[18,0,0xffc684,0xff9444]]);
          for(let t=-40;t<=40;t+=10)if(t){
            target=t%20?detail:base;
            quad(p(0,16),p(0,15.6),v(t,7,.8),v(t,7,1.2),0xffd597);
          }
          target=base;
          if(side===1)band(-8,12,8,12,0xff7346);
        }
      }else if(!drag&&d>=galleryStart&&d<galleryStart+200&&!x){
        band(6.6,.82,6.6,7,0x292044);band(6.53,2,6.53,2.17,0xff49b1);
        if(side===1){
          band(-6.7,7,6.7,7,0x191737);
          if(d%20===0)band(-5,6.9,5,6.9,rail);
        }
      }else{
        band(6.6,0,15,-.45,side>0?0xcbad83:0x77835b);
        if(side>0){
          // A shallow shelf below the beach breaks into surf at sea level.
          band(15,-.45,24,-6,0xf2b87d);
          band(24,-6,32,-28,0xb77059);
          const sea=(t,r)=>point(d+t,edge(t)+r,-15.94-Drive.height(d+t));
          target=detail;
          for(let i=0;i<3;i++){
            const r=35+9*i+4*wave;
            tri(sea(0,r),sea(2,r+.48),sea(4,r-.45),i?0x71d9d8:0xd6ffef);
          }
          target=base;
        }else band(15,-.45,21,-28,0xb77059);
        if(index===0&&!drag&&!series){
          target=detail;
          // Lower rail and reflectors give a continuous scale reference.
          band(6.67,.35,6.67,.49,0xaebacc);
          if(d%10===0){
            const post=at(6.82);
            profile(post,4,[[-.2,.105],[.95,.105,0x738190,0x344359],[1.1,.105,0xffc447,0xff8023]]);
          }
          if(d%15===0){
            const bush=at(9+size*2);
            // Overlapping crowns rather than a single pointed mound.
            for(let j=-1;j<=1;j++){
              const scale=.68+.22*Math.cos(d+4*j);
              profile((u,y,t)=>bush(u+j*.75,y,t+j*1.12),7,
                [[-.85,1.35],[.26*scale,1.23,0x42552d,0x243125],
                 [scale, .87,0x667831,0x394826],[scale*1.32,0,0x899346,0x526332]],wave+j,.16);
            }
          }
          target=base;
        }
        if(d%25===0)palm(d,side*(x+13));
      }
      if(d%60===0&&(side<0||section%3===0)){
        const h=12+37*size;
        profile(at(side<0?49:84),11,[[-32,29],[h*.19,23,0x79624f,0x4a4741],
          [h*.43,19,0x9f8167,0x695d50],[h*.52,18,0x856a53,0x574b41],
          [h*.74,16,0xaf9679,0x746355],[h*.81,13,0x737949,0x505634],
          [h,0,0x647044,0x414630,6]],wave,.24);
        target=detail;
        profile(at(side<0?27:57),6,[[-32,9],[1,6,0x977655,0x534f46],
          [h*.31,3,0xc7ac85,0x826c50],[h*.34,0,0x707343,0x445236]],wave,.21);
        target=base;
      }
    }else if(theme===1){ // Neon City: stepped skyline and elevated cross streets.
      band(6.6,0,25,-.2,0x343054);band(25,-.2,28,-24,0x21203d);
      if(d%20===0){
        target=detail;
        const p=at(8.8);
        profile(p,4,[[-.3,.14],[5.8,.1,0x646b94,0x242539]]);
        quad(p(0,5.5),p(0,5.86),p(-side*2,5.56),p(-side*2,5.34),rail);
        target=base;
        city(d,side,x+16+size*6,6,12+Math.floor(36*size));
      }
      if(d%45===0)city(d,side,x+46,11,46+Math.floor(48*size));
      if(side===1&&!x&&d%125===0&&d>0){
        band(-19,10,19,10,0x161631);
        for(const [y,color] of [[10,rail],[10.3,0x403473],[12,kerb]]){
          const h=y===10.3?12:y+.3;
          quad(v(0,-19,y),v(0,19,y),v(0,19,h),v(0,-19,h),color);
        }
      }
    }else if(theme===2){ // Red Canyon: eroded strata, freestanding buttes and rock bridges.
      band(6.6,0,33,-1,0xe99658);band(33,-1,41,-28,0xac5335);
      target=detail;
      if(d%15===0)profile(at(9+size*2),5,[[-1,1.6],[.6+size,1,0xbc5031,0x903435],[1+size,0,0xffab68,0xe57842]],wave,.22);
      target=base;
      const h=10+26*size+(section%3===1?12:0);
      if(d%20===0){
        const r=section%3===2?6:13;
        profile(at(r+10+size*5),7,[[-26,r*1.35],[3,r,0xab4632,0x732d35],
          [h*.6,r*.72,0xdf693c,0x913c39],[h*.68,r*.76,0xffb364,0xca6139],
          [h*.94,r*.57,0xb14a30,0x782e32],[h,r*.62,0xf68c48,0xab4632],
          [h,0,0xffbc71,0xf6914a]],wave,.11);
      }
      if(side===1&&d%300===60&&!x)arch(d,6,10,0xb94e32);
    }else if(theme===3){ // Frozen Peaks: glacier shelves, snow line and layered firs.
      band(6.6,0,12,.5,0xf4ffff);band(12,.5,39,-4,0xbadbee);band(39,-4,48,-30,0x86aecf);
      if(d%45===0){
        const h=32+54*size;
        profile(at(68),8,[[-34,40],[h*.34,26,0x536c96,0x364770,4],
          [h*.59,18,0x759bc1,0x485f98,4],[h*.78,9,0xd8f4ff,0x89b5df,8*wave],
          [h,0,0xffffff,0xbde6ff,13*wave]],wave,.22);
        target=detail;
        profile(at(33),6,[[-9,13],[h*.18,7,0x688bb5,0x405684],
          [h*.26,3,0xe2fbff,0x92cfe9],[h*.29,0,0xffffff,0xbde6ff,2]],wave,.2);
        target=base;
      }
      if(d%15===0&&(section%3||side<0)){
        target=d%30?detail:base;
        const p=at(11+4*size),h=6+6*size;
        profile(p,4,[[-2,.31],[1,.25,0x704937,0x3a2a36]]);
        for(let i=0;i<3;i++){
          const y=.6+i*h*.25,r=2.7-i*.55;
          profile(p,5,[[y,r],[y+h*.13,r*.83,0x28637b,0x173254],[y+h*.5,0,0xffffff,0x97d0ed]],wave+i,.09);
        }
      }
    }else if(theme===4){ // Volcano Island: basalt columns and incandescent calderas.
      if(d%10===0){
        target=d%20?detail:base;
        const h=1+size**3*(section%2?14:5);
        profile(at(12+size*3),6,[[-28,5],[h-.5,3.7,0x42263c,0x23182b],
          [h,3.6,0xff7423,0xce3324],[h,0,0x643042,0x422237]],wave);
      }
      target=base;
      if(d%30===0){
        target=detail;
        const p=at(10);
        for(let i=0;i<4;i++){
          const y=1+size*3+i*.65,t=i*1.7;
          tri(p(0,y,t),p(.16,y+.08,t),p(.24,y+.45,t),i%2?0xffed71:0xff7423);
        }
        target=base;
      }
      if(d%150===0){
        const h=28+size*32;
        profile(at(70),9,[[-28,48],[h*.75,16,0x492139,0x2f1a32],
          [h,9,0xb33b31,0x762239],[h+1,8,0xffbd39,0xff6321],[h+1,0,0xffed71,0xffbd39]]);
        const p=at(70);
        // Broken streams down the road-facing flanks of the cone.
        for(const a of [-.8,.2,1.3]){
          const flow=(r,y,b)=>p(-side*r*Math.cos(b),y,r*Math.sin(b));
          quad(flow(9.2,h,a),flow(9.2,h,a+.15),flow(16.4,h*.75,a+.15),flow(16.4,h*.75,a),0xffc239);
          quad(flow(16.4,h*.75,a),flow(16.4,h*.75,a+.15),flow(49,-28,a+.22),flow(49,-28,a+.12),0xff5017);
        }
        target=detail;
        for(let i=0;i<12;i++){
          const u=10*Math.sin(i*5),y=h+3+17*Math.sin(i+d)**2;
          tri(p(u,y),p(u+1,y+1),p(u,y+3),i%2?0xffca32:0xff4518);
        }
      }
    }else if(theme===5){ // Jungle Rush: floodplain, umbrella crowns and terraced ruins.
      band(6.6,0,25,-1,0x418444);band(25,-1,38,-26,0x1a493a);
      if(d%15===0){
        const p=at(17+size*5),h=10+9*size;
        profile(p,5,[[-3,2],[h,.65,0x754632,0x392734]]);
        profile(p,7,[[h-4,2],[h,9,0x107052,0x0d403f],[h+5,0,0x72bc38,0x268550]],wave,.13);
        target=detail;
        const bush=at(10+size);
        for(let i=0;i<8;i++){
          const t=i*2.4+d,u=2*Math.cos(t),z=2*Math.sin(t);
          const tip=bush(u,1.8+Math.sin(t),z),root=bush(0,-.5);
          const mid=bush(u*.52,1.6,z*.52);
          tri(root,mid,bush(u*.5-z*.27,1,z*.5+u*.27),0x207447);
          tri(mid,tip,bush(u*.5-z*.27,1,z*.5+u*.27),0x86c93e);
        }
        for(const t of [-3,2,4]){
          const bottom=h-6-2*Math.sin(d+t);
          quad(p(-side*4,h-2,t),p(-side*4.18,h-2,t),p(-side*4.5,bottom,t),p(-side*4.4,bottom,t),0x214c30);
        }
        target=base;
        if(d%30===0)palm(d,side*(x+13));
      }
      if(d%100===0){
        const p=at(44);
        for(let i=0;i<5;i++){
          const y=i*5,r=23-4*i;
          profile(p,4,[[i?y:-30,r],[y+4,r,0x967e4d,0x45543d],
            [y+5,r,0xc4ad64,0x789546],[y+5,0,0x609041,0x40713e]],Math.PI/4);
        }
      }
    }else if(theme===6){ // Sky Circuit: suspended viaduct and striped hot-air balloons.
      band(6.6,0,8,-.7,0xe7fbff);band(8,-.7,8,-1.6,0x3976ba);
      if(d%40===0&&side===1&&!x)arch(d,4,12,0xf4fcff);
      if(d%65===0){
        const cloud=at(52+wave*14);
        for(const u of [-16,0,16]){
          target=u?detail:base;
          const y=-10+size*6-Math.abs(u)*.45;
          profile(cloud,7,[[y-16,21],[y-6,17,0xc3d4ff,0x95b0e8,u],[y,0,0xffffff,0xffedfa,u]],wave);
        }
      }
      target=base;
      if(d%110===0){
        const p=at(28+size*34),h=10+20*size,color=d%3?0xff5149:0x206adb;
        profile(p,8,[[h-5,1.2],[h-3,1.2,0x954932,0x612e38]]);
        for(const u of [-1,1])quad(p(u,h-3),p(u+.12,h-3),p(u+.12,h),p(u,h),0x564056);
        profile(p,10,[[h,1.5],[h+6,6,color,kerb],[h+9,6.6,0xfffeeb,0xffde8d],
          [h+13,5,color,kerb],[h+15,0,0xfffae7,0xffdf82]]);
      }
    }else{ // Galaxy Speedway: orbital gates, asteroid belts and ringed planets.
      band(6.6,0,7.5,-.2,kerb);
      if(side===1&&d%60===0&&!x)arch(d,16,9,0x6549ce);
      if(d%30===0){
        target=d%60?detail:base;
        const h=wave*16,r=2+size*5;
        profile(at(21+14*size),5,[[h-r,.5],[h,r,0x56356d,0x30234c],
          [h+r,0,0xad88e0,0x745299,r*.4]],wave,.22);
      }
      target=base;
      if(d%300===(side>0?0:150))planet(d,side*(x+68),32+size*18,18+6*size);
    }
  }

  // Every band uses the same longitudinal cuts, including ramp skirts and walls.
  // Integer samples match the integrated spine exactly. At the fork the two
  // inner edges start at a common vertex before the first separated sample.
  const coarse=[0,5],fine=[0,2,5],metres=[0,1,2,3,4,5];
  function sections(d){
    if(closed&&d===0)return metres;
    const separated=offset(d)>=6.6;
    if(onRamp(d,first)||onRamp(d,second)||separated!==(offset(d+5)>=6.6))return metres;
    const bend=Math.abs(Drive.curve(d+2.5));
    const grade=Math.abs(Drive.height(d+5)-Drive.height(d))/5;
    return bend>.005||grade>.075||offset(d)>0?fine:coarse;
  }
  const rampCuts=[1,1.75,2.5,3.25,4,4.75,5.5];
  function ramp(d,side,t,foot){
    const v=(m,u)=>point(m,side*u,Drive.ramp(m,side*u));
    const paint=d%10?0xff9933:0xff5a32;
    for(let i=0;i<6;i++){
      const l=rampCuts[i],r=rampCuts[i+1];
      // Half-cell triangles form a flush chevron on the same grid as the ramp.
      const row=Math.min(i,5-i)+1;
      const a=v(t,l),b=v(t,r),c=v(t+1,r),e=v(t+1,l);
      if(i<3){
        tri(a,b,c,t-d===row-1?0xffffed:paint);tri(a,c,e,t-d===row?0xffffed:paint);
      }else{
        tri(a,b,e,t-d===row-1?0xffffed:paint);tri(b,c,e,t-d===row?0xffffed:paint);
      }
      if(t+1===foot+rampLength)quad(e,c,point(t+1,side*r),point(t+1,side*l),0x842d32);
    }
    for(const u of [1,5.5]){
      const a=point(t,side*u),b=point(t+1,side*u);
      if(t===foot)tri(a,b,v(t+1,u),kerb);
      else quad(a,b,v(t+1,u),v(t,u),kerb);
    }
  }
  function deck(d,side,cuts){
    const soil=raid?compacted[Drive.surface(d+2.5,series,side*3)]:null;
    const asphalt=raid?soil[d%10?1:0]:d%10?shade:road;
    const stripe=d%10?kerb:0xfff8ee;
    const line=closed?4.84:raid?5.55:5.74,edge=closed?5:5.94;
    const foot=side===1?first:second;
    const jump=onRamp(d,foot);
    const dash=d%15===0;
    for(let j=1;j<cuts.length;j++){
      const t=d+cuts[j-1],next=d+cuts[j];
      const a=offset(t),b=offset(next);
      // Each branch has its own signed centreline, including the stitching fans.
      const kind=raid?2:1;
      const p=(u,y=0,id=kind)=>mapped(point(t,side*(a+u),y),side*u,t,id);
      const q=(u,y=0,id=kind)=>mapped(point(next,side*(b+u),y),side*u,next,id);
      const strip=(l,r,color,id=kind)=>{
        quad(p(l,0,id),p(r,0,id),q(r,0,id),q(l,0,id),color);
      };
      const wall=(u,y,h,color)=>quad(p(u,y,0),p(u,h,0),q(u,h,0),q(u,y,0),color);
      if(closed){
        // One shared start/finish line, tessellated into the deck, not a decal.
        if(t<2){
          for(let i=0;i<5;i++){
            const white=(i+t+(side>0?1:0))%2;
            strip(i*line/5,(i+1)*line/5,white?0xffffff:0x111625,0);
          }
        }else strip(0,line,asphalt);
        strip(line,edge,0xfffadd,0);strip(edge,6.6,stripe,0);
        continue;
      }
      const separate=Math.min(a,b)>=6.6;
      if(separate){
        strip(-6.6,-edge,raid?soil[1]:stripe,raid?2:0);
        strip(-edge,-line,raid?soil[2]:0xfffadd,raid?2:0);
        wall(-6.6,-1.1,0,raid?soil[2]:0x20243f);
        if(!raid){wall(-6.6,0,.68,0x252c4a);wall(-6.6,.68,.82,rail);}
      }
      // Stitch changes of cross section with a fan, never a second asphalt layer.
      function inside(offset){
        return offset>=6.6?[-6.6,-edge,-line]:[-offset];
      }
      const left=inside(a),right=inside(b);
      if(left.length!==right.length){
        quad(p(left[0],0,0),q(right[0],0,0),q(right[0],-1.1,0),p(left[0],-1.1,0),0x20243f);
        for(let k=1;k<left.length;k++)tri(p(left[k-1]),p(left[k]),q(right[0]),asphalt);
        for(let k=1;k<right.length;k++)tri(q(right[k-1]),q(right[k]),p(left[0]),asphalt);
      }
      // Match every lip and foot vertex to the adjoining flat cross section.
      if(jumps&&(next===foot||t===foot+rampLength)){
        const flat=next===foot?p:q,lip=next===foot?q:p;
        tri(flat(0),lip(0),lip(1),asphalt);
        tri(flat(0),flat(1.98),lip(1),asphalt);
        tri(flat(1.98),flat(2.09),lip(1),asphalt);
        for(let k=1;k<rampCuts.length;k++)tri(flat(2.09),lip(rampCuts[k-1]),lip(rampCuts[k]),asphalt);
        if(raid){
          tri(flat(2.09),flat(3.75),lip(5.5),asphalt);
          tri(flat(3.75),flat(3.86),lip(5.5),asphalt);
        }
        quad(flat(raid?3.86:2.09),flat(line),lip(line),lip(5.5),asphalt);
      }else{
        const end=jump?1:1.98;
        quad(p(left[left.length-1]),p(end),q(end),q(right[right.length-1]),asphalt);
        if(jump){
          ramp(d,side,t,foot);strip(5.5,line,asphalt);
        }else{
          strip(1.98,2.09,raid?soil[2]:dash?0xe9ecf7:asphalt,!raid&&dash?0:kind);
          if(raid){
            strip(2.09,3.75,asphalt);strip(3.75,3.86,soil[2]);strip(3.86,line,asphalt);
          }else strip(2.09,line,asphalt);
        }
      }
      strip(line,edge,raid?0xffedac:0xfffadd,0);strip(edge,6.6,raid?soil[2]:stripe,raid?2:0);
      if(raid)continue;
      if(theme===0){
        wall(6.6,0,.18,0x363a3c);
        wall(6.6,.18,.56,0x84888a);
        wall(6.6,.56,.62,0x353c42);
        wall(6.6,.62,.82,rail);
      }else{
        wall(6.6,0,.68,0x252c4a);wall(6.6,.68,.82,d%20?rail:0xf6faf7);
      }
    }
    if(!raid&&!closed&&d%30===0&&Math.sign(Drive.curve(d))===-side){
      const sign=(u,y,t=0)=>point(d+t,side*(offset(d)+u),y);
      quad(sign(6.8,.75),sign(9,.75),sign(9,2.6),sign(6.8,2.6),0x162247);
      for(const y of [.9,2.45])quad(sign(8.9,y,-.08),sign(8.1,y,-.08),sign(6.9,1.7,-.08),sign(7.7,1.7,-.08),0xffee44);
    }
  }
  let detailStart=start;
  for(let d=start;d<end;d+=5){
    const cuts=sections(d);
    target=base;
    deck(d,-1,cuts);deck(d,1,cuts);
    if(!raid&&!closed)landmark(d);
    if(closed&&d===0)startGantry(d);
    else if(d===length||d===0){
      for(let i=-6;i<6;i++)for(let j=0;j<2;j++){
        quad(point(d,i,5+j),point(d,i+1,5+j),point(d,i+1,6+j),point(d,i,6+j),(i+j)%2?0xffffff:0x151c31);
      }
    }
    const bridge=theme===0&&d>=bridgeStart&&d<bridgeStart+270&&!offset(d)&&!offset(d+5);
    landscape(d,-1,bridge,cuts);landscape(d,1,bridge,cuts);
    if(d+5-detailStart===50||d+5===end){
      flush(detail,detailStart,d+5);detailStart=d+5;
    }
    if((d+5-start)%100===0||d+5===end)flush(base);
  }
  if(floor!==undefined){
    const radius=end/2+800,centre=closed?0:-length/2;
    const kind=raid?4:!closed&&(theme===0||theme===5)?3:0;
    const ground=(x,z)=>mapped(new T.Vector3(x,-16,centre+z),x,-centre-z,kind);
    target=base;
    quad(ground(-radius,radius),ground(radius,radius),ground(radius,-radius),ground(-radius,-radius),floor);
    flush(base);
  }
  // Distances are longitudinal metres. No geometry or buffer updates during play.
  return function update(d,level,time,lights=0){
    if(signals&&lights!==litCount){
      const {attribute,offset,on,off}=signals;
      const perLamp=2*8*3;
      for(let i=0;i<5*perLamp;i++){
        const c=i<lights*perLamp?on:off;
        attribute.setXYZ(offset/3+i,c.r,c.g,c.b);
      }
      litCount=lights;
      attribute.clearUpdateRanges();attribute.addUpdateRange(offset,5*perLamp*3);
      attribute.needsUpdate=true;
    }
    material.userData.quality(level,time);
    const reach=110+level*65;
    if(closed)d=wrap(d,length);
    for(let i=0;i<chunks.length;i++){
      const chunk=chunks[i];
      chunk.mesh.visible=(chunk.start<=d+reach&&chunk.end>=d-45)||
        (closed&&(chunk.start+length<=d+reach||chunk.end-length>=d-45));
    }
  };
}
