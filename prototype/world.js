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
  const positions=[],colors=[],indices=[],palette=new Map();
  function face(paint,...points){
    if(!palette.has(paint)){
      const c=new T.Color(paint);
      palette.set(paint,c.toArray().map(v=>Math.round(v*65535)));
    }
    const tint=palette.get(paint),i=positions.length/3;
    for(const p of points){
      positions.push(p.x,p.y,p.z);colors.push(...tint);
    }
    indices.push(i,i+1,i+2);
    if(points.length===4)indices.push(i,i+2,i+3);
  }
  function tri(a,b,c,color){face(color,a,b,c);}
  function quad(a,b,c,d,color){face(color,a,b,c,d);}
  function flush(){
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));
    geo.setAttribute('color',new T.Uint16BufferAttribute(colors,3,true));
    geo.setIndex(indices);
    scene.add(new T.Mesh(geo,material));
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
    quad(p(-.32,-2,0),p(.32,-2,0),p(.9,height,0),p(.6,height,0),0x623c49);
    for(let j=0;j<10;j++){
      const t=j*2.4,dx=Math.cos(t),dz=Math.sin(t),y=height+.7+Math.sin(j*8);
      const l=p(.75+2*dx-dz*.65,y,2*dz+dx*.65),r=p(.75+2*dx+dz*.65,y,2*dz-dx*.65);
      tri(crown,l,r,0x156454);tri(l,r,p(.75+4.6*dx,y-1.5,4.6*dz),j%2?0x239172:0x104755);
    }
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
    facade(-w+.4,-w+.8,-12,h,-w-.06,light);
    for(let y=h-4;y>-6;y-=3){
      facade(-w+1,w-1,y,y+.65,-w-.08,y%5<2?0x605bac:0xffcd85);
      const u=-side*(w+.08);
      quad(p(u,y,-w+.5),p(u,y,w-1),p(u,y+.5,w-1),p(u,y+.5,-w+.5),y%4?0x376aa7:light);
    }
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
  function landscape(d,side,bridge){
    // Follow the outer envelope of both branches, including their junctions.
    const edge=t=>Drive.offset(d+t,1);
    const v=(t,x,y)=>point(d+t,side*(edge(t)+x),y);
    const band=(x,y,u,h,color)=>quad(v(0,x,y),v(5,x,y),v(5,u,h),v(0,u,h),color);
    const x=edge(0),wave=Math.sin(d*1.37+side*7),size=.5+.5*wave;
    const at=u=>frame(d,side*(x+u));
    const section=Math.floor(d/200);
    band(6.57,0,6.57,-1.1,0x20243f);
    if(index===0){ // Costa Esmeralda: cable stays, headlands and a lit gallery.
      if(bridge){
        band(7,1,7,1.25,0xff8854);
        if(d%90===0){
          const p=at(7.5);
          profile(p,4,[[-30,1],[17,1,0xff653c,0xc33739],[18,0,0xffc684,0xff9444]]);
          for(let t=-40;t<=40;t+=10)if(t){
            quad(p(0,16),p(0,15.6),v(t,7,.8),v(t,7,1.2),0xffd597);
          }
          if(side===1)band(-7.5,12,7.5,12,0xff7346);
        }
      }else if(d>=1850&&d<2050){
        band(6.65,0,6.65,7,0x292044);band(6.6,2,6.6,2.17,0xff49b1);
        if(side===1){
          band(-6.7,7,6.7,7,0x191737);
          if(d%20===0)band(-5,6.9,5,6.9,rail);
        }
      }else{
        band(6.6,-.15,15,-.45,side>0?0xffce91:0x469876);
        band(15,-.45,21,-28,0xb77059);
        if(d%25===0)palm(d,side*(x+9));
      }
      if(d%60===0&&(side<0||section%3===0)){
        const h=12+37*size;
        profile(at(side<0?49:84),7,[[-32,29],[h*.7,18,0xd88767,0x82556a],
          [h*.77,17,0xffca88,0xd58773],[h,0,0x429c75,0x216771,6]],wave);
      }
    }else if(index===1){ // Neon City: stepped skyline and elevated cross streets.
      band(6.6,-.2,25,-.2,0x343054);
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
      band(6.6,-.2,33,-1,0xe99658);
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
      band(6.6,-.12,12,.5,0xf4ffff);band(12,.5,39,-4,0xbadbee);
      if(d%45===0){
        const h=32+54*size;
        profile(at(63),6,[[-30,41],[h*.58,17,0x759bc1,0x485f98,4],
          [h,0,0xffffff,0xbde6ff,10*wave]],wave);
      }
      if(d%15===0&&(section%3||side<0)){
        const p=at(11+4*size),h=6+6*size;
        for(let i=0;i<3;i++){
          const y=i*h*.25,r=2.7-i*.55;
          profile(p,5,[[y,r],[y+h*.13,r*.83,0x28637b,0x173254],[y+h*.5,0,0xffffff,0x97d0ed]]);
        }
      }
    }else if(index===4){ // Volcano Island: basalt columns and incandescent calderas.
      if(d%10===0){
        const h=1+size**3*(section%2?14:5);
        profile(at(12+size*3),6,[[-28,5],[h-.5,3.7,0x42263c,0x23182b],
          [h,3.6,0xff7423,0xce3324],[h,0,0x643042,0x422237]],wave);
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
        for(let i=0;i<12;i++){
          const u=10*Math.sin(i*5),y=h+3+17*Math.sin(i+d)**2;
          tri(p(u,y),p(u+1,y+1),p(u,y+3),i%2?0xffca32:0xff4518);
        }
      }
    }else if(index===5){ // Jungle Rush: floodplain, umbrella crowns and terraced ruins.
      band(6.6,-.2,25,-1,0x418444);band(25,-1,38,-26,0x1a493a);
      if(d%15===0){
        const p=at(14+size*5),h=10+9*size;
        profile(p,5,[[-3,2],[h,.65,0x754632,0x392734]]);
        profile(p,7,[[h-4,2],[h,9,0x107052,0x0d403f],[h+5,0,0x72bc38,0x268550]],wave);
        if(d%30===0)palm(d,side*(x+9));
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
      band(6.6,-.7,8,-.7,0xe7fbff);band(8,-.7,8,-1.6,0x3976ba);
      if(d%40===0&&side===1&&!x)arch(d,4,12,0xf4fcff);
      if(d%65===0){
        const cloud=at(52+wave*14);
        for(const u of [-16,0,16]){
          const y=-10+size*6-Math.abs(u)*.45;
          profile(cloud,7,[[y-16,21],[y-6,17,0xc3d4ff,0x95b0e8,u],[y,0,0xffffff,0xffedfa,u]],wave);
        }
      }
      if(d%110===0){
        const p=at(28+size*34),h=10+20*size,color=d%3?0xff5149:0x206adb;
        profile(p,8,[[h-5,1.2],[h-3,1.2,0x954932,0x612e38]]);
        for(const u of [-1,1])quad(p(u,h-3),p(u+.12,h-3),p(u+.12,h),p(u,h),0x564056);
        profile(p,10,[[h,1.5],[h+6,6,color,kerb],[h+9,6.6,0xfffeeb,0xffde8d],
          [h+13,5,color,kerb],[h+15,0,0xfffae7,0xffdf82]]);
      }
    }else{ // Galaxy Speedway: orbital gates, asteroid belts and ringed planets.
      band(6.6,-.2,7.5,-.2,kerb);
      if(side===1&&d%60===0&&!x)arch(d,16,9,0x6549ce);
      if(d%30===0){
        const h=wave*16,r=2+size*5;
        profile(at(21+14*size),5,[[h-r,.5],[h,r,0x56356d,0x30234c],
          [h+r,0,0xad88e0,0x745299,r*.4]],wave);
      }
      if(d%300===(side>0?0:150))planet(d,side*(x+68),32+size*18,18+6*size);
    }
  }

  for(let d=-40;d<2600;d+=5){
    const split=d>=800&&d<1200,bridge=index===0&&d>=480&&d<750;
    for(const branch of split?[-1,1]:[0]){
      const p=(t,x,y)=>point(d+t,x,y+(branch===1?.012:0),branch);
      function strip(l,r,color,y=0,end=y){quad(p(0,l,y),p(0,r,y),p(5,r,end),p(5,l,end),color);}
      strip(-6.6,6.6,d%10?shade:road);
      const fork=split&&Math.abs(Drive.offset(d,1))<6.7;
      for(const side of [-1,1]){
        if(d%15===0)strip(side*1.98,side*2.09,0xe9ecf7,.035);
        if(fork&&side!==branch)continue;
        strip(side*5.74,side*5.88,0xfffadd,.04);
        strip(side*5.94,side*6.6,d%10?kerb:0xfff8ee,.03);
        const wall=(x,y,h,color)=>quad(p(0,x,y),p(0,x,h),p(5,x,h),p(5,x,y),color);
        wall(side*6.58,-.3,.68,0x252c4a);
        wall(side*6.58,.68,.82,d%20?rail:0xf6faf7);
        if(d%30===0&&Math.sign(Drive.curve(d))===-side){
          const v=(u,h,t=0)=>p(t,side*(6.4-u),h);
          quad(v(0,1),v(2,1),v(2,2.6),v(0,2.6),0x162247);
          for(const y of [1.05,2.55])quad(v(.25,y,-.08),v(1,y,-.08),v(1.85,1.8,-.08),v(1.1,1.8,-.08),0xffee44);
        }
      }
      if(d>=400&&d<430||d>=1550&&d<1580){
        const side=d<500?1:-1;
        const v=(t,u,h=0)=>p(t,side*u,Drive.ramp(d+t,side*u)+.055+h);
        for(let j=0;j<6;j++){
          const u=1+j*.75;
          quad(v(0,u),v(0,u+.75),v(5,u+.75),v(5,u),d%10?0xff9933:0xff5a32);
        }
        for(const u of [1.5,5])quad(v(.5,u,.06),v(2,u,.06),v(4,3.25,.06),v(2.5,3.25,.06),0xffffed);
      }
      if(d===2400||d===0){
        for(let i=-6;i<6;i++)for(let j=0;j<2;j++){
          quad(p(0,i,5+j),p(0,i+1,5+j),p(0,i+1,6+j),p(0,i,6+j),(i+j)%2?0xffffff:0x151c31);
        }
      }
    }
    for(const side of [-1,1])landscape(d,side,bridge);
    if((d+45)%100===0||d===2595)flush();
  }
  if(floor!==undefined){
    const plane=new T.Mesh(new T.PlaneGeometry(4000,5000),new T.MeshBasicMaterial({color:floor}));
    plane.rotation.x=-Math.PI/2;plane.position.set(0,-16,-1200);scene.add(plane);
  }
}
