import {point} from './world.js';

// Closed circuits fit in a single view. Long stages use a moving window plus
// the full-distance strip, so the first few metres never collapse to one dot.
export function minimap(canvas,strip){
  const ctx=canvas.getContext('2d');
  const markers=[];
  let course,outline,project,last=-1;
  function path(start,end,branch){
    const line=new Path2D();
    for(let d=start;d<end;d+=5)line.lineTo(...project(point(d,0,0,branch)));
    line.lineTo(...project(point(end,0,0,branch)));
    return line;
  }
  function prepare(next){
    course=next;outline=null;
    if(course.laps<2)return;
    const points=[];
    for(let d=0;d<course.length;d+=5)points.push(point(d));
    const xs=points.map(p=>p.x),zs=points.map(p=>p.z);
    const x=Math.min(...xs),z=Math.min(...zs),w=Math.max(...xs)-x,h=Math.max(...zs)-z;
    const scale=132/Math.max(w,h);
    project=p=>[80+(p.x-x-w/2)*scale,80+(p.z-z-h/2)*scale];
    outline=path(0,course.length,0);
  }
  function drawLine(line){
    ctx.lineJoin=ctx.lineCap='round';
    ctx.lineWidth=11;ctx.strokeStyle='#445774';ctx.stroke(line);
    ctx.lineWidth=4;ctx.strokeStyle='#d2e6f9';ctx.stroke(line);
  }
  function marker(car,player){
    const [x,y]=project(point(car.d,car.x,0,car.branch));
    ctx.beginPath();
    if(player){
      const [u,v]=project(point(car.d+1,car.x,0,car.branch));
      ctx.save();ctx.translate(x,y);ctx.rotate(Math.atan2(v-y,u-x)+car.yaw+Math.PI/2);
      ctx.moveTo(0,-12);ctx.lineTo(10,10);ctx.lineTo(0,6);ctx.lineTo(-10,10);ctx.closePath();ctx.restore();
    }else ctx.arc(x,y,6,0,Math.PI*2);
    ctx.fillStyle=player?'#deff42':'#ff8464';ctx.strokeStyle='#08142b';ctx.lineWidth=2;
    ctx.fill();ctx.stroke();
  }
  return s=>{
    if(course!==Drive.course()){prepare(Drive.course());last=-1;}
    if(s.time>=last&&s.time-last<.08)return;
    last=s.time;
    ctx.setTransform(2,0,0,2,0,0);ctx.clearRect(0,0,160,160);
    if(outline)drawLine(outline);
    else{
      const centre=point(s.d,s.x,0,s.branch),start=Math.max(0,s.d-60),end=Math.min(course.length,s.d+150);
      project=p=>[80+(p.x-centre.x)*.86,116+(p.z-centre.z)*.86];
      drawLine(path(start,end,1));
      if(start<course.join&&end>course.split&&Drive.offset(course.split+200,1)){
        drawLine(path(Math.max(start,course.split),Math.min(end,course.join),-1));
      }
    }
    const [x,y]=project(point(course.length));
    ctx.fillStyle='white';ctx.fillRect(x-8,y-3,16,6);
    ctx.fillStyle='#122039';ctx.fillRect(x-8,y-3,8,3);ctx.fillRect(x,y,8,3);
    while(markers.length>s.rivals.length)markers.pop().remove();
    s.rivals.forEach((r,i)=>{
      if(!markers[i])markers.push(strip.appendChild(document.createElement('i')));
      markers[i].hidden=r.out||r.done;
      if(r.out||r.done)return;
      markers[i].style.left=100*(outline?r.d%course.length:Math.min(r.d,course.length))/course.length+'%';
      marker(r,false);
    });
    strip.style.setProperty('--player',100*(s.d%course.length)/course.length+'%');
    marker(s,true);
  };
}
