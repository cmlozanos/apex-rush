(function () {
  'use strict';
  const canvas = document.querySelector('#coast');
  const c = canvas.getContext('2d', {alpha:false});
  const sky = document.createElement('canvas');
  let w, h, horizon, night;
  const tau = Math.PI * 2;
  function polygon(ctx, color, ...points) {
    ctx.fillStyle=color;
    ctx.beginPath();
    for(let i=0;i<points.length;i+=2) ctx.lineTo(points[i],points[i+1]);
    ctx.closePath();ctx.fill();
  }
  function backdrop() {
    sky.width=w;sky.height=h;
    const b=sky.getContext('2d');
    const skyColor=b.createLinearGradient(0,0,0,horizon);
    const colors=night?['#111337','#3c347c','#d75d91']:['#2455af','#fa8e89','#ffe1a0'];
    colors.forEach((color,i)=>skyColor.addColorStop(i*.5,color));
    b.fillStyle=skyColor;b.fillRect(0,0,w,horizon);
    const sun=w*.73;
    b.fillStyle=night?'#c4ffff':'#fff4bb';b.beginPath();b.arc(sun,horizon*.68,horizon*.24,0,tau);b.fill();
    for(let i=0;i<20;i++){
      const x=(i*127)%w,y=horizon*(.24+.5*Math.abs(Math.sin(i*27)));
      polygon(b,'#fff3dd55',x,y,x+w*.14,y-3,x+18,y+2);
    }
    for(let layer=0;layer<3;layer++){
      for(let j=0;j<30;j++){
        const x=j*w/29,base=horizon+layer*4;
        const size=horizon*(.16+Math.abs(Math.sin(j*12.4+layer))*.45)*Math.abs(x/w-.73);
        polygon(b,['#93678a','#604f81','#273d63'][layer],x-w*.12,base,x,base-size,x+w*.1,base);
      }
    }
    const sea=b.createLinearGradient(0,horizon,0,h);
    sea.addColorStop(0,night?'#463e83':'#58d3cb');sea.addColorStop(1,'#063d68');
    b.fillStyle=sea;b.fillRect(0,horizon,w,h);
    for(let i=0;i<180;i++){
      b.fillStyle=i%3?'#f4faec55':'#ffe7b6aa';
      b.fillRect(i%3?i*173%w:sun+Math.sin(i)*w*.06,horizon+(i*71%(h-horizon)),4+i%24,1+i%2);
    }
    for(const x of [w*.835,w*.92]){
      const y=horizon+h*.045;
      polygon(b,'#fff3df',x,y,x,y-h*.06,x-h*.035,y-2);
      polygon(b,'#ed6656',x+2,y,x+2,y-h*.05,x+h*.021,y-1);
      polygon(b,'#243953',x-18,y+2,x+13,y+2,x+8,y+6,x-10,y+6);
    }
    for(let i=0;i<23;i++){
      const x=w*i*.018, y=horizon-h*(.03+.15*Math.pow(Math.sin(i*8),4));
      b.fillStyle=night?'#25254b':'#75577a';b.fillRect(x,y,w*.022,horizon-y+6);
      b.fillStyle='#ffc58a';for(let k=y+4;k<horizon;k+=7)b.fillRect(x+2,k,w*.012,2);
    }
  }
  function palm(x,y,size,side){
    const top=x+side*size*.14;
    polygon(c,'#432e48',x-size*.038,y,top-size*.02,y-size,top+size*.027,y-size,x+size*.035,y);
    for(let i=-3;i<=3;i++){
      const dx=size*i*.17,dy=size*(Math.abs(i)*.13-.25);
      polygon(c,i%2?'#154356':'#0c6867',top,y-size,top+dx*.6,y-size+dy*.5-size*.17,top+dx,y-size+dy,top+dx*.6,y-size+dy*.5-size*.04);
    }
  }
  function strip(a,b,l,r,color){
    polygon(c,color,a.x+l*a.u,a.y,a.x+r*a.u,a.y,b.x+r*b.u,b.y-1,b.x+l*b.u,b.y-1);
  }
  function draw(s,garage){
    const dark=FamilyV2.theme()==='dark';
    const scale=Math.min(1,960/innerWidth,650/innerHeight);
    const width=Math.round(innerWidth*scale),height=Math.round(innerHeight*scale);
    if(width!==w||height!==h||dark!==night){
      canvas.width=w=width;canvas.height=h=height;night=dark;horizon=Math.ceil(h*.406);backdrop();
    }
    const road=Race.track(s.d), bend=Race.track(s.d+55).curve;
    const unit=Math.min(w*.48,h*.76), carY=h*.84;
    function project(z){
      const k=10/(10+Math.max(-5,z)),u=unit*k;
      const x=w*.5+unit*(bend*.76*Math.pow(Math.max(0,1-k),2)-s.x*k*.88);
      const y=horizon+(carY-horizon)*k-(Race.track(s.d+z).height-road.height)*k*h*.027;
      return {x,y,u};
    }
    c.drawImage(sky,0,0);
    if(road.tunnel){
      c.fillStyle='#101431';c.fillRect(0,0,w,h);
      const end=project(1930-s.d), r=Math.min(w,end.u*1.4);
      c.drawImage(sky,end.x-r,end.y-r,r*2,r*1.5);
    }
    const endZ=Math.floor(s.d/4)*4+320-s.d;
    let b=project(endZ);
    for(let i=1;i<=81;i++){
      const z=endZ-i*4,d=Math.round(s.d+z),t=Race.track(d),a=project(z);
      const alt=Math.floor(d/12)%2;
      if(!t.bridge&&!t.tunnel) strip(a,b,-12,-1,alt?'#357b70':'#33766c');
      strip(a,b,-1.22,1.22,t.bridge?'#738699':t.tunnel?'#292344':'#e8bc92');
      strip(a,b,-1,1,t.ramp?'#ed7038':t.tunnel?'#24243c':alt?'#404456':'#424658');
      for(const side of [-1,1]){
        strip(a,b,side,side*1.08,alt?'#fe635b':'#fff4d9');
        strip(a,b,side*.964,side*.983,'#fff7db');
        if(alt) strip(a,b,side*.32,side*.337,'#fffceaac');
        if(t.bridge||t.tunnel){
          const high=t.tunnel?1.65:.14;
          polygon(c,t.tunnel?'#322e55':'#16344f',a.x+side*a.u*1.13,a.y,b.x+side*b.u*1.13,b.y,b.x+side*b.u*1.13,b.y-b.u*high,a.x+side*a.u*1.13,a.y-a.u*high);
        }
      }
      if(t.shortcut){strip(a,b,.4,.96,alt?'#15b2a4':'#169d9c');strip(a,b,.4,.43,'#ffdf65');}
      if((t.ramp||t.shortcut)&&d%12===0){
        const x=a.x+(t.shortcut?.68:0)*a.u,v=a.u*(t.shortcut?.19:.45);
        polygon(c,'#fff3a7',x-v,a.y,x,a.y-v*.18,x+v,a.y,x,a.y-v*.06);
      }
      if(d===Race.length||d===Race.length-4){
        for(let j=-8;j<8;j++)strip(a,b,j/8,(j+1)/8,(j+d/4)%2?'#fff':'#11152a');
      }
      if(t.tunnel&&d%20===0){
        c.fillStyle='#53f4ff';c.fillRect(a.x-a.u*.65,a.y-a.u*.82,a.u*1.3,Math.max(1,a.u*.033));
      }else if(t.bridge&&d%48===0){
        c.strokeStyle='#ec664d';c.lineWidth=a.u*.075;c.strokeRect(a.x-a.u*1.16,a.y-a.u*1.45,a.u*2.32,a.u*1.45);
      }else if(!t.tunnel&&!t.bridge&&d%32===0){
        palm(a.x-a.u*1.42,a.y,a.u*1.32,-1);
        if(d%96===0)palm(a.x+a.u*1.42,a.y,a.u*1.18,1);
      }
      b=a;
    }
    // Extend the closest band below the screen even at a segment boundary.
    const near=project(-5);
    strip(near,b,-1.22,1.22,'#e8bc92');
    strip(near,b,-1,1,road.ramp?'#ed7038':road.tunnel?'#24243c':'#404456');
    if(garage)return;
    for(const r of s.rivals.slice().sort((a,b)=>b.d-a.d)){
      const z=r.d-s.d;if(z< -3||z>280)continue;
      const p=project(z);drawCar(c,r.car,p.x+p.u*r.x*.88,p.y,p.u*.48,0,false);
    }
    const size=unit*.51, x=w*.5, y=carY-s.air*h*.05;
    c.fillStyle='#090e23aa';c.beginPath();c.ellipse(x,carY,size*.55,size*.095,0,0,tau);c.fill();
    if((s.drift||s.boost)&&FamilyV2.motionAllowed()){
      for(let i=0;i<20;i++){
        const k=(s.d*.06+i*.117)%1,side=i%2?1:-1;
        c.fillStyle=s.drift?'#fff6e880':'#70faffaa';
        c.fillRect(x+side*size*(.38+k*.16),y+k*size*.45,2+i%4,3+k*9);
      }
    }
    drawCar(c,s.car,x,y,size,Math.max(-1,Math.min(1,s.lateral*.5)),s.boost);
  }
  window.drawCoast=draw;
})();
