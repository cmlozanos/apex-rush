import * as T from './three.module.js';

// Integrate curvature once; lateral offsets follow the local road normal.
const spine=[];
export function point(d,lateral=0,up=0,branch=0){
  d=Math.min(2778,Math.max(-40,d));
  const a=spine[Math.floor(d)+40], delta=d-Math.floor(d);
  const dx=lateral+Drive.offset(d,branch),sn=Math.sin(a.angle),cs=Math.cos(a.angle);
  return new T.Vector3(a.x+dx*cs+delta*sn,Drive.height(d)+up,a.z+dx*sn-delta*cs);
}
// Asphalt, kerb, rail and foundation, in track order.
const surfaces=[
  [0x383b52,0xff535a,0x69ecff,0x149fae],
  [0x242043,0xf437ae,0x44fbff,0x121329],
  [0x493739,0xf89a35,0xffde78,0xbd6343],
  [0x435771,0x278ddc,0xbdfaff,0x88bdde],
  [0x302839,0xff5821,0xffb22b,0xff5021],
  [0x304340,0xffbc31,0x94ffab,0x137e75],
  [0x557296,0x1263d4,0xffd348],
  [0x211e42,0x995aff,0x51fff0]
];

export function world(scene,index=0){
  spine.length=0;
  let x=0,z=0,angle=0;
  for(let d=-40;d<=2780;d++){
    spine.push({x,z,angle});
    angle+=Drive.curve(d+.5);
    x+=Math.sin(angle);z-=Math.cos(angle);
  }
  const [road,kerb,rail,floor]=surfaces[index];
  const shade=new T.Color(road).multiplyScalar(.91);
  const material=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide});
  // Keep the complete deck and silhouettes; batch optional detail independently.
  const batch=()=>({positions:[],colors:[],indices:[]});
  const base=batch(),detail=batch(),palette=new Map(),chunks=[];
  let target=base;
  const ab=new T.Vector3(),ac=new T.Vector3();
  function face(paint,...points){
    if(!palette.has(paint)){
      const c=new T.Color(paint);
      palette.set(paint,c.toArray().map(v=>Math.round(v*65535)));
    }
    const {positions,colors,indices}=target;
    const tint=palette.get(paint),i=positions.length/3;
    for(const p of points){
      // Reject collapsed triangles at the precision actually uploaded to WebGL.
      p.set(Math.fround(p.x),Math.fround(p.y),Math.fround(p.z));
      positions.push(p.x,p.y,p.z);colors.push(...tint);
    }
    for(let k=1;k<points.length-1;k++){
      ab.subVectors(points[k],points[0]);ac.subVectors(points[k+1],points[0]);
      if(ab.cross(ac).lengthSq()>1e-12)indices.push(i,i+k,i+k+1);
    }
  }
  function tri(a,b,c,color){face(color,a,b,c);}
  function quad(a,b,c,d,color){face(color,a,b,c,d);}
  function flush({positions,colors,indices},start,end){
    if(!indices.length)return;
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));
    geo.setAttribute('color',new T.Uint16BufferAttribute(colors,3,true));
    geo.setIndex(indices);
    geo.computeBoundingSphere();
    const mesh=new T.Mesh(geo,material);
    scene.add(mesh);
    if(start!==undefined)chunks.push({mesh,start,end});
    positions.length=colors.length=indices.length=0;
  }
  // Rigid landmarks: local coordinates across, up, forward along the tangent.
  function frame(d,x){
    const o=point(d,x),a=spine[d+40].angle,s=Math.sin(a),c=Math.cos(a);
    return (u,y,t=0)=>new T.Vector3(o.x+c*u+s*t,o.y+y,o.z+s*u-c*t);
  }
  // Stack faceted rings. A zero radius closes a peak or a flat cap.
  function profile(p,n,levels,phase=0){
    let prev;
    for(const [y,r,light,dark,shift=0] of levels){
      const ring=[];
      for(let i=0;i<n;i++){
        const a=i*2*Math.PI/n+phase;
        ring.push(p(shift+r*Math.cos(a),y,r*Math.sin(a)));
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
    const o=point(d,x),height=7+2*Math.cos(d);
    const p=(a,b,c)=>new T.Vector3(o.x+a,o.y+b,o.z+c);
    const crown=p(.75,height,0);
    profile(p,5,[[-2,.38],[height,.17,0x995f46,0x623c49,.75]]);
    for(let j=0;j<10;j++){
      if(j===5)target=detail;
      const t=j*2.4,dx=Math.cos(t),dz=Math.sin(t),y=height+.7+Math.sin(j*8);
      const l=p(.75+2*dx-dz*.65,y,2*dz+dx*.65),r=p(.75+2*dx+dz*.65,y,2*dz-dx*.65);
      tri(crown,l,r,0x156454);tri(l,r,p(.75+4.6*dx,y-1.5,4.6*dz),j%2?0x239172:0x104755);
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
    const facade=(l,r,y,top,t,color)=>quad(p(l,y,t),p(r,y,t),p(r,top,t),p(l,top,t),color);
    facade(-w,w,-30,h,-w,0x29254d);
    for(const u of [-w,w]){
      quad(p(u,-30,-w),p(u,-30,w),p(u,h,w),p(u,h,-w),0x181939);
    }
    facade(-w,w,h-1,h,-w-.05,light);
    facade(-w+.4,-w+.8,-12,h-1,-w-.06,light);
    for(let y=h-4;y>-6;y-=3){
      target=(h-4-y)%9?detail:base;
      facade(-w+1,w-1,y,y+.65,-w-.08,y%5<2?0x605bac:0xffcd85);
      const u=-side*(w+.08);
      quad(p(u,y,-w+.5),p(u,y,w-1),p(u,y+.5,w-1),p(u,y+.5,-w+.5),y%4?0x376aa7:light);
    }
    target=base;
    quad(p(-w,h,-w),p(w,h,-w),p(w,h,w),p(-w,h,w),0x53456e);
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
  function landscape(d,side,bridge,cuts){
    target=base;
    // Follow the outer envelope of both branches, including their junctions.
    const edge=t=>Drive.offset(d+t,1);
    const v=(t,x,y)=>point(d+t,side*(edge(t)+x),y);
    function band(x,y,u,h,color){
      for(let j=1;j<cuts.length;j++){
        const a=cuts[j-1],b=cuts[j];
        quad(v(a,x,y),v(b,x,y),v(b,u,h),v(a,u,h),color);
      }
    }
    const x=edge(0),wave=Math.sin(d*1.37+side*7),size=.5+.5*wave;
    const at=u=>frame(d,side*(x+u));
    const section=Math.floor(d/200);
    // Vertical fascia shares the exact outer boundary of the deck.
    band(6.6,0,6.6,-1.1,0x20243f);
    if(index===0){ // Costa Esmeralda: cable stays, headlands and a lit gallery.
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
      }else if(d>=1850&&d<2050){
        band(6.6,.82,6.6,7,0x292044);band(6.53,2,6.53,2.17,0xff49b1);
        if(side===1){
          band(-6.7,7,6.7,7,0x191737);
          if(d%20===0)band(-5,6.9,5,6.9,rail);
        }
      }else{
        band(6.6,0,15,-.45,side>0?0xffce91:0x469876);
        band(15,-.45,21,-28,0xb77059);
        if(d%25===0)palm(d,side*(x+13));
      }
      if(d%60===0&&(side<0||section%3===0)){
        const h=12+37*size;
        profile(at(side<0?49:84),7,[[-32,29],[h*.7,18,0xd88767,0x82556a],
          [h*.77,17,0xffca88,0xd58773],[h,0,0x429c75,0x216771,6]],wave);
      }
    }else if(index===1){ // Neon City: stepped skyline and elevated cross streets.
      band(6.6,0,25,-.2,0x343054);band(25,-.2,28,-24,0x21203d);
      if(d%20===0)city(d,side,x+16+size*6,6,12+Math.floor(36*size));
      if(d%45===0)city(d,side,x+46,11,46+Math.floor(48*size));
      if(side===1&&!x&&d%125===0&&d>0){
        band(-19,10,19,10,0x161631);
        for(const [y,color] of [[10,rail],[10.3,0x403473],[12,kerb]]){
          const h=y===10.3?12:y+.3;
          quad(v(0,-19,y),v(0,19,y),v(0,19,h),v(0,-19,h),color);
        }
      }
    }else if(index===2){ // Red Canyon: eroded strata, freestanding buttes and rock bridges.
      band(6.6,0,33,-1,0xe99658);band(33,-1,41,-28,0xac5335);
      target=detail;
      if(d%15===0)profile(at(9+size*2),5,[[-1,1.6],[.6+size,1,0xbc5031,0x903435],[1+size,0,0xffab68,0xe57842]],wave);
      target=base;
      const h=10+26*size+(section%3===1?12:0);
      if(d%20===0){
        const r=section%3===2?6:13;
        profile(at(r+10+size*5),7,[[-26,r*1.35],[3,r,0xab4632,0x732d35],
          [h*.6,r*.72,0xdf693c,0x913c39],[h*.68,r*.76,0xffb364,0xca6139],
          [h*.94,r*.57,0xb14a30,0x782e32],[h,r*.62,0xf68c48,0xab4632],
          [h,0,0xffbc71,0xf6914a]],wave);
      }
      if(side===1&&d%300===60&&!x)arch(d,6,10,0xb94e32);
    }else if(index===3){ // Frozen Peaks: glacier shelves, snow line and layered firs.
      band(6.6,0,12,.5,0xf4ffff);band(12,.5,39,-4,0xbadbee);band(39,-4,48,-30,0x86aecf);
      if(d%45===0){
        const h=32+54*size;
        profile(at(63),6,[[-30,41],[h*.58,17,0x759bc1,0x485f98,4],
          [h,0,0xffffff,0xbde6ff,10*wave]],wave);
      }
      if(d%15===0&&(section%3||side<0)){
        target=d%30?detail:base;
        const p=at(11+4*size),h=6+6*size;
        for(let i=0;i<3;i++){
          const y=i*h*.25,r=2.7-i*.55;
          profile(p,5,[[y,r],[y+h*.13,r*.83,0x28637b,0x173254],[y+h*.5,0,0xffffff,0x97d0ed]]);
        }
      }
    }else if(index===4){ // Volcano Island: basalt columns and incandescent calderas.
      if(d%10===0){
        target=d%20?detail:base;
        const h=1+size**3*(section%2?14:5);
        profile(at(12+size*3),6,[[-28,5],[h-.5,3.7,0x42263c,0x23182b],
          [h,3.6,0xff7423,0xce3324],[h,0,0x643042,0x422237]],wave);
      }
      target=base;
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
    }else if(index===5){ // Jungle Rush: floodplain, umbrella crowns and terraced ruins.
      band(6.6,0,25,-1,0x418444);band(25,-1,38,-26,0x1a493a);
      if(d%15===0){
        const p=at(17+size*5),h=10+9*size;
        profile(p,5,[[-3,2],[h,.65,0x754632,0x392734]]);
        profile(p,7,[[h-4,2],[h,9,0x107052,0x0d403f],[h+5,0,0x72bc38,0x268550]],wave);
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
    }else if(index===6){ // Sky Circuit: suspended viaduct and striped hot-air balloons.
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
          [h+r,0,0xad88e0,0x745299,r*.4]],wave);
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
    const split=Drive.offset(d,1)>=6.6;
    if((d>=400&&d<430)||(d>=1550&&d<1580)||split!==(Drive.offset(d+5,1)>=6.6))return metres;
    const bend=Math.abs(Drive.curve(d+2.5));
    const grade=Math.abs(Drive.height(d+5)-Drive.height(d))/5;
    return bend>.005||grade>.075||Drive.offset(d,1)>0?fine:coarse;
  }
  const rampCuts=[1,1.75,2.5,3.25,4,4.75,5.5];
  function ramp(d,side,t){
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
      if(t===429||t===1579)quad(e,c,point(t+1,side*r),point(t+1,side*l),0x842d32);
    }
    for(const u of [1,5.5]){
      const a=point(t,side*u),b=point(t+1,side*u);
      if(t===400||t===1550)tri(a,b,v(t+1,u),kerb);
      else quad(a,b,v(t+1,u),v(t,u),kerb);
    }
  }
  function deck(d,side,cuts){
    const asphalt=d%10?shade:road;
    const jump=side===1?d>=400&&d<430:d>=1550&&d<1580;
    const dash=d%15===0;
    for(let j=1;j<cuts.length;j++){
      const t=d+cuts[j-1],next=d+cuts[j];
      const a=Drive.offset(t,1),b=Drive.offset(next,1);
      const p=(u,y=0)=>point(t,side*(a+u),y);
      const q=(u,y=0)=>point(next,side*(b+u),y);
      const strip=(l,r,color)=>quad(p(l),p(r),q(r),q(l),color);
      const wall=(u,y,h,color)=>quad(p(u,y),p(u,h),q(u,h),q(u,y),color);
      const separate=Math.min(a,b)>=6.6;
      if(separate){
        strip(-6.6,-5.94,d%10?kerb:0xfff8ee);
        strip(-5.94,-5.74,0xfffadd);
        wall(-6.6,-1.1,0,0x20243f);wall(-6.6,0,.68,0x252c4a);wall(-6.6,.68,.82,rail);
      }
      // Stitch changes of cross section with a fan, never a second asphalt layer.
      function inside(offset){
        return offset>=6.6?[-6.6,-5.94,-5.74]:[-offset];
      }
      const left=inside(a),right=inside(b);
      if(left.length!==right.length){
        quad(p(left[0]),q(right[0]),q(right[0],-1.1),p(left[0],-1.1),0x20243f);
        for(let k=1;k<left.length;k++)tri(p(left[k-1]),p(left[k]),q(right[0]),asphalt);
        for(let k=1;k<right.length;k++)tri(q(right[k-1]),q(right[k]),p(left[0]),asphalt);
      }
      // Match every lip and foot vertex to the adjoining flat cross section.
      const foot=side===1?400:1550;
      if(next===foot||t===foot+30){
        const flat=next===foot?p:q,lip=next===foot?q:p;
        tri(flat(0),lip(0),lip(1),asphalt);
        tri(flat(0),flat(1.98),lip(1),asphalt);
        tri(flat(1.98),flat(2.09),lip(1),asphalt);
        for(let k=1;k<rampCuts.length;k++)tri(flat(2.09),lip(rampCuts[k-1]),lip(rampCuts[k]),asphalt);
        quad(flat(2.09),flat(5.74),lip(5.74),lip(5.5),asphalt);
      }else{
        const end=jump?1:1.98;
        quad(p(left[left.length-1]),p(end),q(end),q(right[right.length-1]),asphalt);
        if(jump){
          ramp(d,side,t);strip(5.5,5.74,asphalt);
        }else{
          strip(1.98,2.09,dash?0xe9ecf7:asphalt);strip(2.09,5.74,asphalt);
        }
      }
      strip(5.74,5.94,0xfffadd);strip(5.94,6.6,d%10?kerb:0xfff8ee);
      wall(6.6,0,.68,0x252c4a);wall(6.6,.68,.82,d%20?rail:0xf6faf7);
    }
    if(d%30===0&&Math.sign(Drive.curve(d))===-side){
      const sign=(u,y,t=0)=>point(d+t,side*(Drive.offset(d,1)+u),y);
      quad(sign(6.8,.75),sign(9,.75),sign(9,2.6),sign(6.8,2.6),0x162247);
      for(const y of [.9,2.45])quad(sign(8.9,y,-.08),sign(8.1,y,-.08),sign(6.9,1.7,-.08),sign(7.7,1.7,-.08),0xffee44);
    }
  }
  for(let d=-40;d<2600;d+=5){
    const cuts=sections(d);
    target=base;
    deck(d,-1,cuts);deck(d,1,cuts);
    if(d===2400||d===0){
      for(let i=-6;i<6;i++)for(let j=0;j<2;j++){
        quad(point(d,i,5+j),point(d,i+1,5+j),point(d,i+1,6+j),point(d,i,6+j),(i+j)%2?0xffffff:0x151c31);
      }
    }
    const bridge=index===0&&d>=480&&d<750;
    landscape(d,-1,bridge,cuts);landscape(d,1,bridge,cuts);
    if((d+45)%50===0||d===2595)flush(detail,d===2595?2560:d-45,d+5);
    if((d+45)%100===0||d===2595)flush(base);
  }
  if(floor!==undefined){
    const plane=new T.Mesh(new T.PlaneGeometry(4000,5000),new T.MeshBasicMaterial({color:floor}));
    plane.rotation.x=-Math.PI/2;plane.position.set(0,-16,-1200);scene.add(plane);
  }
  // Distances are longitudinal metres. No geometry or buffer updates during play.
  return function update(d,level){
    const reach=110+level*65;
    for(let i=0;i<chunks.length;i++){
      const chunk=chunks[i];
      chunk.mesh.visible=chunk.start<=d+reach&&chunk.end>=d-45;
    }
  };
}
