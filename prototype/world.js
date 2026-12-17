import * as T from './three.module.js';

// Integrate curvature once; lateral offsets follow the local road normal.
const spine=[];
let x=0,z=0,angle=0;
for(let d=-40;d<=2780;d++){
  spine.push({x,z,angle});
  angle+=Drive.curve(d+.5);
  x+=Math.sin(angle);z-=Math.cos(angle);
}
export function point(d,lateral=0,up=0,branch=0){
  d=Math.min(2778,Math.max(-40,d));
  const a=spine[Math.floor(d)+40], delta=d-Math.floor(d);
  const dx=lateral+Drive.offset(d,branch),sn=Math.sin(a.angle),cs=Math.cos(a.angle);
  return new T.Vector3(a.x+dx*cs+delta*sn,Drive.height(d)+up,a.z+dx*sn-delta*cs);
}
export function world(scene){
  const material=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide});
  let positions=[],colors=[];
  const palette=new Map();
  function tri(a,b,c,paint){
    if(!palette.has(paint))palette.set(paint,new T.Color(paint));
    const tint=palette.get(paint);
    for(const p of [a,b,c]){
      positions.push(p.x,p.y,p.z);colors.push(tint.r,tint.g,tint.b);
    }
  }
  function quad(a,b,c,d,color){tri(a,b,c,color);tri(a,c,d,color);}
  function flush(){
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));
    geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    scene.add(new T.Mesh(geo,material));positions=[];colors=[];
  }
  function tower(d,x,w,h){
    const base=point(d,x),y=base.y+h;
    const p=(u,v,t)=>new T.Vector3(base.x+u*w,v,base.z+t*w);
    for(const sign of [-1,1]){
      quad(p(-1,-24,sign),p(1,-24,sign),p(1,y,sign),p(-1,y,sign),0x576389);
      quad(p(sign,-24,-1),p(sign,-24,1),p(sign,y,1),p(sign,y,-1),0x343f69);
      for(let j=y-1;j>base.y-4;j-=3){
        quad(p(-.9,j,sign*1.01),p(.9,j,sign*1.01),p(.9,j-.8,sign*1.01),p(-.9,j-.8,sign*1.01),j>y-3?0xffb277:0x829fba);
      }
    }
    quad(p(-1,y,-1),p(1,y,-1),p(1,y,1),p(-1,y,1),0xffcfba);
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
  for(let d=-40;d<2600;d+=5){
    const split=d>=800&&d<1200,bridge=d>=480&&d<750;
    for(const branch of split?[-1,1]:[0]){
      const p=(t,x,y)=>point(d+t,x,y+(branch===1?.012:0),branch);
      function strip(l,r,color,y=0,end=y){quad(p(0,l,y),p(0,r,y),p(5,r,end),p(5,l,end),color);}
      strip(-6.6,6.6,d%10?0x353750:0x383b52);
      const fork=split&&Math.abs(Drive.offset(d,1))<6.7;
      for(const side of [-1,1]){
        if(d%15===0)strip(side*1.98,side*2.09,0xe9ecf7,.035);
        if(fork&&side!==branch)continue;
        strip(side*5.74,side*5.88,0xfffadd,.04);
        strip(side*5.94,side*6.6,d%10?0xff535a:0xfff8ee,.03);
        const wall=(x,y,h,color)=>quad(p(0,x,y),p(0,x,h),p(5,x,h),p(5,x,y),color);
        wall(side*6.58,-.3,.68,0x252c4a);
        wall(side*6.58,.68,.82,d%20?0x69ecff:0xf6faf7);
        if(bridge){
          if(d%45===0){
            wall(side*7,0,12,0xff603e);
            quad(p(0,side*7,0),p(0,side*7,12),p(0,side*6.55,12),p(0,side*6.55,0),0xff9c64);
            strip(-7,7,0xff7050,11);
          }
          wall(side*7,1,1.25,0xff8854);
        }else if(d>=1850&&d<2050){
          wall(side*6.65,0,7,0x292044);strip(-6.7,6.7,0x191737,7);
          wall(side*6.6,2,2.17,0xff49b1);
          if(d%20===0)strip(-5,5,0x69feff,6.9);
        }else if(!split){
          strip(side*6.6,side*16,side===1?0xeab481:0x467865,-.2);
          if(d%25===0)palm(d,side*9);
          if(side<0&&d%20===0)tower(d,-25,7,12+26*Math.abs(Math.cos(d)));
        }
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
    if(d%100===95)flush();
  }
  flush();
  const sea=new T.Mesh(new T.PlaneGeometry(4000,5000),new T.MeshBasicMaterial({color:0x149fae}));
  sea.rotation.x=-Math.PI/2;sea.position.set(0,-16,-1200);scene.add(sea);
  for(let d=0;d<2600;d+=60){
    const p=point(d,150+55*Math.sin(d)),top=p.clone();top.y=15+30*Math.cos(d)**2;
    const v=(x,z)=>new T.Vector3(p.x+x,-16,p.z+z);
    tri(v(-70,-80),top,v(-45,50),0x6f7999);tri(v(-45,50),top,v(55,50),0xc69ba6);
    if(d%300===0)flush();
  }
  flush();
}
