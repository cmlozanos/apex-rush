export const seasons=['Primeros motores','Reyes de la costa','Noches de neón','Desafío del desierto','Reino de hielo','Furia volcánica','Expedición salvaje','Pilotos del cielo','Velocidad galáctica','Campeonato de campeones'];
export const events={classic:'Clásica',sprint:'Sprint',time:'Contrarreloj',drift:'Rey del derrape',speed:'Radares',stunts:'Acrobacias',elimination:'Eliminación',duel:'Duelo',drag:'Aceleración',draft:'Rebufo',cup:'Campeonato',free:'Conducción libre',raid:'Dakar · Rally raid',formula:'Fórmula 1',kart:'Karting',street:'Urbano · Nitro',dunes:'Dunas'};
export const licenses=['Inicial','Básica','Deportiva','Avanzada','Profesional','Maestra'];
const intro=['finish','speed','pass','boost','speed','podium','stunts','draft','win','duel'];
const rounds=['sprint','speed','pass','drift','time','stunts','draft','drag','elimination'];
const lessons=['brake','pass','drift','draft','stunts','win'];
export function mission(level){
  const season=Math.floor((level-1)/10),slot=(level-1)%10;
  const kind=season===0?intro[slot]:slot===9?'duel':rounds[(slot+season-1)%9];
  const theme=season===0?slot%8:season===9?(slot+3)%8:season-1;
  const track=theme+8*((slot+season)%3);
  return {kind,level,season,track:level===1?0:track};
}
export function school(lesson){return {lesson,kind:lessons[lesson-1],track:lesson-1,season:0};}
export function heat(series,base,round){
  const track=series==='raid'?2+round*8:series==='formula'?1+round*8:(base+round*9)%24;
  return {kind:series,series,track,base,round,season:[5,7,8][round]};
}
export function options(event,help,data,model){
  const {kind,season=3,level}=event;
  const attempts=level?data.fails[level]||0:0;
  const ease=Math.min(3,Math.floor(attempts/2));
  const solo=['time','speed','drift','stunts','free','dunes','brake'].includes(kind);
  const count=solo?0:kind==='duel'?1:level?Math.min(5,2+Math.floor(season/2)):5;
  return {count,difficulty:kind==='quick'?undefined:Math.max(0,season-ease*2),assistance:help?3:ease,
    tuning:data.tuning[model],free:kind==='free'||kind==='classic'||kind==='dunes',drag:kind==='drag',series:event.series||'',ease};
}
export function challenge(event,setup){
  const {kind,season=3,level}=event,{ease}=setup;
  const grade=Math.max(0,season-ease*2),length=Drive.course().length;
  const target={speed:level===2?150:220+grade*5-10*ease,pass:1+Math.floor(grade/3),draft:Math.max(.04,.1+.04*grade-.02*ease),
    drift:Math.max(10,40+grade*20-10*ease),stunts:grade>=6?2:1,time:Math.ceil(length/(40+grade*1.2)+5+ease*3)};
  // Later seasons combine a driving skill with a second, visible target.
  const combo=level&&grade>=5&&['win','sprint','duel','drag','pass','elimination'].includes(kind);
  const goal={finish:'Cruza la meta',brake:'Supera 70 km/h y frena',boost:'Activa el turbo',speed:`Alcanza ${target.speed} km/h`,
    pass:`Adelanta a ${target.pass}`,podium:'Sube al podio',stunts:`Aterriza ${target.stunts} salto${target.stunts===1?'':'s'}`,
    draft:`Rebufo · ${target.draft.toFixed(2)} s`,win:'Gana la carrera',duel:'Vence al campeón',drift:`Derrapa · ${target.drift} puntos`,
    time:`Meta en ${target.time} s`,sprint:grade<4?'Sube al podio':'Gana el sprint',classic:'Gana en dos vueltas',elimination:'Evita el último puesto',
    drag:'Gana la recta',free:'Practica sin límite',raid:'Sigue las balizas',formula:'Gran premio · 2 vueltas · 3 sectores por vuelta',kart:'Karting · 2 vueltas · gana por posición',street:'Sube al podio · usa el nitro y el rebufo',dunes:'Explora libremente con el volante. Sin meta ni cronómetro.',cup:'Suma puntos para la copa',quick:'Carrera rápida'}[kind];
  return {goal:combo?goal+' + turbo':goal,grade,target,needsTurbo:combo};
}
export function createRun(event,setup,s){
  const {kind}=event,{length}=Drive.course();
  const run={event,...challenge(event,setup),length,top:0,passes:0,jumps:0,crashes:0,maxCharge:1,boosts:0,drift:0,draft:0,
    previousRank:s.rank,wasAir:false,wasBoost:false,wasCrash:false,braked:false,combo:0,air:0,spins:0,wasSpin:false,airCombo:0,rolls:0,wasBarrel:false,
    cut:8,eliminated:false,lap:1,previous:0,radars:[],samples:[],gates:0,sector:1,gear:1,shift:false,firstBrake:0,sectorTimes:[],lastSector:0,lapTimes:[],lastLap:0};
  if(kind==='classic')run.laps=s.rivals.map(r=>({last:r.d,lap:1}));
  return run;
}
export function monitor(r,s,input,dt){
  const {kind}=r.event;
  const kmh=Math.max(0,s.v*3.6);
  r.top=Math.max(r.top,kmh);r.maxCharge=Math.max(r.maxCharge,s.nitro);
  if(s.boost&&!r.wasBoost)r.boosts++;
  if(s.crash&&!r.wasCrash)r.crashes++;
  if(s.spin&&!r.wasSpin)r.spins++;
  if(kind==='stunts'){
    if(s.flight&&!r.wasAir)r.airCombo=0;
    if(r.wasSpin&&!s.spin&&!s.crash&&s.flight)r.airCombo++;
    if(r.wasBarrel&&!s.barrel&&!s.crash){r.rolls++;r.airCombo++;}
    if(s.crash)r.airCombo=0;
    r.wasBarrel=s.barrel;
  }
  if(s.flight)r.air+=dt;
  if(!s.flight&&r.wasAir&&!s.crash)r.jumps++;
  if(!input.brake)r.firstBrake=0;
  else if(!r.firstBrake)r.firstBrake=kmh;
  if(r.firstBrake>70&&kmh<r.firstBrake-10)r.braked=true;
  if(s.draftRate>0)r.draft+=dt;
  if(s.drift){r.combo+=dt;r.drift+=dt*kmh*Math.min(3,1+r.combo*.5);}
  else r.combo=0;
  r.wasAir=!!s.flight;r.wasCrash=!!s.crash;r.wasSpin=!!s.spin;r.wasBoost=!!s.boost;
  if(kind==='classic'){
    if(s.d<r.previous-r.length/2)r.lap++;
    s.rank=1;
    s.rivals.forEach((other,i)=>{
      const lap=r.laps[i];if(other.d<lap.last-r.length/2)lap.lap++;lap.last=other.d;
      if(lap.lap>r.lap||lap.lap===r.lap&&other.d>s.d)s.rank++;
    });
    if(r.lap>2)s.finished=true;
  }
  r.passes+=Math.max(0,r.previousRank-s.rank);r.previousRank=s.rank;
  if(kind==='speed'&&r.radars.length<3&&s.d>=r.length*[.25,.55,.85][r.radars.length])r.radars.push(Math.round(kmh));
  if(kind==='time'&&s.time<=r.target.time&&s.time>=r.samples.length*.2)r.samples.push([Math.round(s.d*10),Math.round(s.x*10),s.branch,Math.round(s.air*10)]);
  if(kind==='elimination'&&s.time>=r.cut&&!s.finished){
    r.cut+=8;
    const active=s.rivals.filter(o=>!o.out).sort((a,b)=>a.d-b.d);
    if(active.length&&s.d<active[0].d){r.eliminated=true;s.finished=true;}
    else if(active.length){active[0].out=true;if(active.length===1){s.rank=1;s.finished=true;}}
  }
  if(kind==='raid'){
    const interval=250+Math.floor(r.event.track/8)*25;
    if(s.d>=Math.min(r.length,(r.gates+1)*interval))r.gates++;
  }
  if(kind==='formula'||kind==='kart'){
    // Absolute progress prevents recounting a line crossed again after reversing.
    const total=Drive.course().laps*3;
    while(r.sectorTimes.length<total){
      const line=r.length*(r.sectorTimes.length+1)/3;
      if(s.d<line||s.d<=r.previous)break;
      const crossing=s.time-(s.time-(r.previousTime||0))*(s.d-line)/(s.d-r.previous);
      r.sectorTimes.push(crossing-r.lastSector);
      r.lastSector=crossing;
      if(r.sectorTimes.length%3===0){
        r.lapTimes.push(crossing-r.lastLap);
        r.lastLap=crossing;
      }
    }
    r.previousTime=s.time;
    r.lap=Math.min(Drive.course().laps,r.lapTimes.length+1);
    r.sector=r.sectorTimes.length===total?3:1+r.sectorTimes.length%3;
  }
  if(kind==='drag'&&r.gear<5){
    const shift=input.shift&&!r.shift;
    if(kmh>=r.gear*44&&(s.assisted||shift))r.gear++;
    if(!s.assisted&&kmh>r.gear*44+14)s.v-=Math.min(s.v,14*dt);
    r.shift=!!input.shift;
  }
  r.previous=s.d;
}
export function objective(r,s){
  const {kind}=r.event,t=r.target;
  if(r.needsTurbo&&!r.boosts)return false;
  switch(kind){
    case 'brake':return r.braked;
    case 'speed':return r.top>=t.speed;
    case 'pass':return r.passes>=t.pass;
    case 'boost':return r.boosts>0;
    case 'street':case 'podium':return s.rank<=3;
    case 'stunts':return r.jumps>=t.stunts;
    case 'draft':return r.draft>=t.draft;
    case 'drift':return r.drift>=t.drift;
    case 'time':return s.time<=t.time;
    case 'sprint':return s.rank<=(r.grade<4?3:1);
    case 'elimination':return !r.eliminated&&s.rank===1;
    case 'classic':case 'duel':case 'drag':case 'win':return s.rank===1;
    case 'free':case 'dunes':return false;
    case 'formula':return r.lapTimes.length===Drive.course().laps;
    case 'kart':return r.lapTimes.length===2&&s.rank===1;
    default:return true;
  }
}
export function stars(r,s){
  if(!s.finished||!objective(r,s))return 0;
  if(r.event.kind==='time')return 1+Number(s.time<=r.target.time*.93)+Number(s.time<=r.target.time*.86);
  return 1+Number(!r.crashes)+Number(s.rivals.length?s.rank===1:s.time<=r.length/45+5);
}
export function standing(s,scores){
  const order=[s,...s.rivals].map((car,i)=>({i,car})).sort((a,b)=>Number(Drive.aheadOf(b.car,a.car))-Number(Drive.aheadOf(a.car,b.car)));
  const next=scores.slice();order.forEach(({i},position)=>next[i]+=[10,7,5,3,2,1][position]);return next;
}
export function hud(r,s){
  const {kind,level,round}=r.event;
  const beacon=Math.min(r.length,(250+Math.floor(r.event.track/8)*25)*(r.gates+1));
  if(kind==='raid'){
    const bend=Math.abs(s.x)>8.5?-s.x:Drive.curve(s.d+45);
    const direction=Math.abs(bend)<.0015?'↑':bend>0?'↗':'↖';
    return `${round+1}/3 · ${direction} Baliza ${r.gates+1} · ${Drive.surface(s.d,'raid',s.x)} · ${Math.ceil(beacon-s.d)} m`;
  }
  if(kind==='kart'||kind==='formula'){
    if(kind==='kart')return `Vuelta ${r.lap}/2 · ${s.time.toFixed(1)} s`;
    const prefix=round===undefined?'':`${round+1}/3 · `;
    const n=r.sectorTimes.length;
    const delta=n>3?r.sectorTimes[n-1]-r.sectorTimes[n-4]:null;
    const split=delta===null?Drive.surface(s.d,kind,s.x):`Δ sector ${delta>=0?'+':''}${delta.toFixed(2)} s`;
    return `${prefix}Vuelta ${r.lap}/2 · Sector ${r.sector}/3 · ${(s.time-r.lastLap).toFixed(1)} s · ${split}`;
  }
  if(kind==='street')return `Podio · Nitro ${Math.round(s.nitro*100)} % · Rebufo ${r.draft.toFixed(1)} s`;
  const line={time:`${s.time.toFixed(1)} / ${r.target.time} s`,drift:`${Math.floor(r.drift)} / ${r.target.drift} · ×${Math.min(3,1+r.combo*.5).toFixed(1)}`,
    stunts:`${r.jumps}/${r.target.stunts} saltos · ${r.spins+r.rolls} giros · ${r.air.toFixed(1)} s${r.airCombo>1?` · Combo ×${r.airCombo}`:''}`,speed:`${Math.round(r.top)} / ${r.target.speed} km/h · ${r.radars.length}/3`,
    draft:`Rebufo ${r.draft.toFixed(2)} / ${r.target.draft.toFixed(2)} s`,pass:`Adelanta ${r.passes}/${r.target.pass}`,
    classic:`Vuelta ${Math.min(2,r.lap)}/2`,elimination:`Corte en ${Math.ceil(r.cut-s.time)} s`,drag:`Marcha ${r.gear} · ${!s.assisted&&r.gear<5&&s.v*3.6>=r.gear*44?'¡Sube!':'Recta'}`,
    duel:`Duelo · ${s.rivals[0]?.name||''}`}[kind];
  return (level?`Fase ${level} · `:round!==undefined?`${round+1}/3 · `:'')+(line||r.goal)+(line&&r.needsTurbo&&!r.boosts?' + turbo':'');
}
