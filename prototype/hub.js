import {events,seasons,licenses,mission,school,heat,options,challenge,stars,standing} from './events.js';
import {load,parts,cosmetics,price} from './progress.js';
import {tracks} from './selection.js';

const $=id=>document.getElementById(id);
const money=n=>`${n} monedas`;
const medals=['—','Bronce','Plata','Oro'];
const rating=n=>'★'.repeat(n)+'☆'.repeat(3-n);
const label=e=>e.level?`Fase ${e.level}`:e.lesson?licenses[e.lesson-1]:events[e.kind]||'Carrera rápida';
const descriptions={classic:'Dos vueltas · gana por posición',sprint:'Una meta, cinco rivales',time:'Corre contra tu mejor tiempo',drift:'Encadena derrapes para multiplicar',speed:'Tres radares y velocidad punta',stunts:'Busca rampas y aterriza',elimination:'El último sale cada 8 segundos',duel:'Tú contra un campeón',drag:'Recta · sube marchas en manual',draft:'Ponte a la estela de otro coche',cup:'Tres carreras por puntos',free:'Sin rivales ni límite de tiempo',raid:'Tres etapas · arena, dunas, roca y grava',formula:'Tres grandes premios · dos vueltas por circuito',kart:'Kart Chispa · dos vueltas',street:'Ciudad · rebufo y nitro',dunes:'Cinco coches · exploración libre'};
export function hub(selection,preview,launch,home){
  let storage;
  try{storage=window.localStorage;}catch{}
  const store=load(storage),data=store.data;
  const panel=$('activities'),list=$('choices');
  let active=null;
  function wallet(){
    $('wallet').textContent=`${money(data.coins)} · ${data.xp} XP · Piloto ${1+Math.floor(data.xp/300)}`;
    $('notice').textContent=store.warning;
    $('career').textContent=data.next>100?'Carrera completa':`Carrera · ${data.next}/100`;
  }
  function page(title,subtitle,back=home,compact=false,lineup=false){
    panel.classList.toggle('lineup',lineup);
    panel.classList.remove('brief');
    preview(active);panel.hidden=false;panel.classList.toggle('compact',compact);
    $('panelTitle').textContent=title;$('intro').textContent=subtitle;
    list.replaceChildren();panel.scrollTop=0;wallet();
    const button=$('return');
    button.onclick=back;
    button.title=back===home?'Volver al inicio':'Volver';
    button.setAttribute('aria-label',button.title);
  }
  function add(text,detail,action,id='',primary=false){
    const b=document.createElement('button');b.textContent=text;
    if(id)b.id=id;
    if(detail){const sub=document.createElement('small');sub.textContent=detail;b.append(sub);}
    if(action)b.onclick=action;else b.disabled=true;
    if(primary)b.className='primary';list.append(b);return b;
  }
  function career(season=Math.floor((Math.min(100,data.next)-1)/10)){
    page(`${season+1} · ${seasons[season]}`,`Temporada ${season+1} de 10 · ${Object.values(data.stars).reduce((a,b)=>a+b,0)} / 300 ★`);
    if(data.next<=100)add(`Continuar · ${data.next}`,tracks[mission(data.next).track][0],()=>brief(mission(data.next)),'continue',true);
    add('Temporadas','Elige una fase anterior',()=>{
      page('Temporadas','Consigue una estrella para avanzar',()=>career());
      seasons.forEach((name,i)=>add(`${i+1} · ${name}`,data.next>10*i?'Ver fases':'Pendiente',data.next>10*i?()=>career(i):null));
    });
    for(let i=season*10+1;i<=season*10+10;i++){
      const e=mission(i);
      add(`${i} · ${tracks[e.track][0]}`,i<=data.next?rating(data.stars[i]||0):'Pendiente',i<=data.next?()=>brief(e):null,'level'+i);
    }
  }
  function lessons(){
    page('Escuela','Practica una habilidad por licencia. Repite para mejorar tu medalla.');
    licenses.forEach((name,i)=>add(`${i+1} · ${name}`,medals[data.medals[i+1]||0],()=>brief(school(i+1)),'lesson'+(i+1)));
  }
  function leave(event){
    active=null;
    if(event.kind==='quick')home();
    else if(event.level)career(event.season);
    else if(event.lesson)lessons();
    else if(event.round!==undefined)series(event.series);
    else if(event.kind==='dunes')openEvent('dunes');
    else modes();
  }
  function openEvent(kind,back=home){
    if(['cup','raid','formula'].includes(kind))series(kind,back);
    else if(kind==='dunes')pickVehicle({kind,series:kind,track:2},back);
    else if(kind==='kart'){choose(19);brief({kind,series:kind,track:selection.track},back);}
    else if(kind==='street')brief({kind,series:kind,track:1+8*Math.floor(selection.track/8)},back);
    else brief({kind,track:selection.track},back);
  }
  function modes(){
    page('Pruebas','');
    const featured=['dunes','kart','street'];
    for(const kind of [...featured,...Object.keys(events).filter(k=>!featured.includes(k))]){
      add(events[kind],descriptions[kind],()=>openEvent(kind,modes),'event-'+kind);
    }
  }
  function series(kind,back=home){
    const cup=data.cups[kind];
    if(cup){
      page(events[cup.series],`Prueba ${cup.round+1} de 3 · ${Drive.cars[cup.model].name} · ${cup.scores[0]} puntos`,back);
      add('Continuar copa',events[cup.series],()=>{
        choose(cup.model);brief(heat(cup.series,cup.track,cup.round),()=>series(kind,back));
      },'continueCup',true);
      add('Abandonar la copa','Empezar otra copa',()=>{
        page('¿Abandonar la copa?','Perderás la clasificación en curso, no tus premios.',()=>series(kind,back));
        add('Abandonar','',()=>{store.saveCup(null,kind);series(kind,back);});add('Cancelar','',()=>series(kind,back));
      });return;
    }
    const event=heat(kind,selection.track,0);active=event;
    if(kind==='cup'){brief(event,back);return;}
    pickVehicle(event,back);
  }
  function pickVehicle(event,back){
    active=event;
    const kind=event.kind,models=kind==='formula'?[14,15]:Drive.raidModels;
    choose(models.includes(selection.model)?selection.model:models[0]);
    selection.track=event.track;
    page(kind==='formula'?events[kind]:`${kind==='raid'?'Dakar':'Dunas'} 2027`,'',back,false,true);
    const spec=document.createElement('div');spec.id='spec';spec.setAttribute('aria-live','polite');
    const grid=document.createElement('div');grid.id='vehicles';
    list.append(spec,grid);
    function update(){
      const car=Drive.cars[selection.model];
      spec.replaceChildren();
      const title=document.createElement('h3');title.textContent=car.name;
      const subtitle=document.createElement('small');
      subtitle.textContent=car.raid?`#${car.raid.number} · ${car.raid.make}`:selection.model===14?'Velocidad punta':'Carga en curva';
      spec.append(title,subtitle);
      if(car.raid){
        const crew=document.createElement('small');
        crew.textContent=`${car.raid.driver} · ${car.raid.navigator}`;
        spec.append(crew);
      }
      for(const [key,name] of [['speed','Velocidad'],['grip','Agarre'],['accel','Aceleración']]){
        const label=document.createElement('label'),bar=document.createElement('progress');
        bar.max=100;bar.value=car[key];label.append(name,bar);spec.append(label);
      }
      for(const button of grid.children)button.setAttribute('aria-pressed',String(button.id==='vehicle'+selection.model));
    }
    for(const i of models){
      const {name,raid}=Drive.cars[i];
      const text=raid?raid.driver.split(' ').pop():name;
      const b=add(text,'',()=>{choose(i);preview(event);panel.hidden=false;update();},'vehicle'+i);
      if(raid)b.setAttribute('aria-label',`${raid.driver} · ${raid.make} ${name} · ${raid.number}`);
      grid.append(b);
    }
    update();startButtons(event);
  }
  function choose(model){
    if(selection.model!==model){selection.model=model;selection.paint=Drive.cars[model].color;}
  }
  function brief(event,origin){
    const {level,lesson,kind,round,track}=event;
    selection.track=track;active=event;
    const setup=options(event,selection.help,data,selection.model);
    const back=origin||(level?()=>career(event.season):lesson?lessons:event.round!==undefined?()=>series(kind):modes);
    page(label(event),'',back,true);
    panel.classList.add('brief');
    const {goal}=challenge(event,setup);
    const coaching={brake:'Gas o automático, luego frena.',draft:'Desliza a la izquierda al salir.',stunts:'Derecha en la primera rampa, izquierda en la segunda.',drift:'Frena al girar.',speed:'Sube el turbo en marcha.',boost:'Desliza la palanca hacia arriba.',duel:'Guarda el turbo para la mitad.',drag:'En manual pulsa + al ver ¡Sube!'};
    $('intro').textContent=`${kind==='dunes'?'Desierto':tracks[track][0]} · ${Drive.cars[selection.model].name}${round!==undefined?` · ${round+1}/3`:''}`;
    const info=document.createElement('p');info.className='goal';info.textContent=goal;list.append(info);
    const tip=document.createElement('p');tip.textContent=(coaching[kind]||'')+(setup.ease?` Ayuda extra ${setup.ease}`:'');list.append(tip);
    startButtons(event);
  }
  function startButtons(event){
    for(const help of [true,false]){
      if(event.series&&data.cups[event.series]&&help!==data.cups[event.series].help)continue;
      add(help?'Automático':'Manual','',()=>{panel.hidden=true;launch(help,event);},help?'goAuto':'goManual',help===selection.help);
    }
  }
  function workshop(){
    const model=selection.model,scroll=panel.hidden?0:panel.scrollTop;
    page('Taller · '+Drive.cars[model].name,'Piezas y acabados para este coche',home,true);
    for(const [key,name] of Object.entries({...parts,...cosmetics})){
      const cost=price(data,model,key),n=data.tuning[model]?.[key]||0;
      const style=data.style[model]||{};
      if(key==='plate'&&style.plate!==undefined){
        const input=document.createElement('input');input.value=style.plate;input.maxLength=6;input.placeholder='A–Z y 0–9';input.setAttribute('aria-label','Matrícula');list.append(input);
        add('Aplicar matrícula','',()=>{if(store.plate(model,input.value))workshop();else $('intro').textContent='Solo letras A–Z y números';});continue;
      }
      const detail=cost?money(cost):parts[key]?'Máximo':style[key]?'Quitar':'Colocar';
      const disabled=cost>data.coins||parts[key]&&n===3;
      add(name+(parts[key]?` ${n}/3`:''),detail,disabled?null:()=>{if(store.buy(model,key))workshop();},'part-'+key);
    }
    panel.scrollTop=scroll;
  }
  function trophies(){
    page('Mis trofeos',`${data.next-1} fases · ${Object.keys(data.medals).length} licencias`);
    for(const text of [...data.trophies,...data.badges])add(text,'Conseguido');
    for(const [i,m] of Object.entries(data.medals))add(licenses[i-1],medals[m]);
    for(const [key,time] of Object.entries(data.records))add(key,time.toFixed(2)+' s');
    if(!list.children.length)$('intro').textContent='Termina una prueba para conseguir tu primer récord.';
  }
  function results(r,s){
    const e=r.event,grade=stars(r,s),key=record(e,s),wasBest=data.records[key];
    let next,trophy,extra='',table='';
    if(e.round!==undefined){
      const scores=standing(s,data.cups[e.series]?.scores||Array(6).fill(0));
      const place=1+scores.filter(v=>v>scores[0]).length;
      table=[s,...s.rivals].map((car,i)=>({name:car.name||'Tú',points:scores[i]}))
        .sort((a,b)=>b.points-a.points).map(a=>a.name+' '+a.points).join(' · ');
      extra=`${place}º en la copa · ${scores[0]} puntos`;
      if(e.round===2){if(place===1)trophy=events[e.series];store.saveCup(null,e.series);}
      else{
        store.saveCup({series:e.series,round:e.round+1,model:s.model,track:e.base,help:s.assisted,scores});
        next=heat(e.series,e.base,e.round+1);
      }
    }else if(e.level&&grade){
      if(e.level%10===0)trophy=seasons[e.season];
      if(e.level<100)next=mission(e.level+1);
    }else if(e.lesson&&grade&&e.lesson<6)next=school(e.lesson+1);
    const prize=store.complete({id:r.id,level:e.level,lesson:e.lesson,stars:grade,trophy,key,time:s.time,rank:s.rank,competitors:s.rivals.length,
      top:r.top,jumps:r.jumps,passes:r.passes,maxCharge:r.maxCharge,crashes:r.crashes,model:s.model,track:e.track});
    if(e.kind==='time'&&(!wasBest||s.time<wasBest)&&grade){
      try{storage.setItem('apex-ghost:'+key,JSON.stringify(r.samples));}catch{ /* A replay is optional. */ }
    }
    wallet();
    if(e.kind==='quick')return;
    active=e;
    page(grade?(e.lesson?medals[grade]:e.level===100?'¡Aventura completa!':'¡Meta!'):'Inténtalo otra vez',
      `${label(e)} · ${s.time.toFixed(2)} s · ${s.rivals.length?s.rank+'º · ':''}${rating(grade)}`,home,true);
    const stats=document.createElement('p');stats.className='goal';
    stats.textContent=grade?`+${money(prize.coins)} · +${prize.xp} XP`:`Objetivo: ${r.goal}`;list.append(stats);
    const detail=document.createElement('p');detail.textContent=[extra,trophy,`${Math.round(r.top)} km/h`,`${r.passes} adelantamientos`,`${r.jumps} saltos`,r.radars.length?'Radares: '+r.radars.join(' / ')+' km/h':'',...r.lapTimes.map((t,i)=>`Vuelta ${i+1}: ${t.toFixed(2)} s · Sectores: ${r.sectorTimes.slice(3*i,3*i+3).map(v=>v.toFixed(2)).join(' / ')}`),r.lapTimes.length?`Mejor vuelta: ${Math.min(...r.lapTimes).toFixed(2)} s`:'',e.kind==='raid'?r.gates+' balizas':'',e.kind==='drift'?Math.floor(r.drift)+' puntos':'',e.kind==='draft'?r.draft.toFixed(2)+' s de rebufo':''].filter(Boolean).join(' · ');list.append(detail);
    if(next)add('Siguiente ▸',label(next),()=>{panel.hidden=true;selection.track=next.track;launch(s.assisted,next);},'advance',true);
    if(e.round===undefined)add('Repetir','',()=>{panel.hidden=true;launch(s.assisted,e);},'retry');
    if(e.round!==undefined){
      const scores=document.createElement('p');scores.textContent='Copa: '+table;list.append(scores);
    }
  }
  function record(e,s){return `${label(e)}${e.kind==='formula'?' · 2 vueltas':''} · ${tracks[e.track][0]} · ${Drive.cars[s.model].name} · ${s.assisted?'Auto':'Manual'}`;}
  function ghost(e,s){
    if(e.kind!=='time')return null;
    try{
      const samples=JSON.parse(storage.getItem('apex-ghost:'+record(e,s)));
      if(Array.isArray(samples)&&samples.every(a=>Array.isArray(a)&&a.length===4&&a.every(Number.isFinite)))return samples;
    }catch{}
    return null;
  }
  $('career').onclick=()=>career();$('events').onclick=modes;$('school').onclick=lessons;
  for(const button of $('disciplines').children)button.onclick=()=>openEvent(button.id);
  $('workshop').onclick=workshop;$('trophies').onclick=trophies;
  wallet();
  return {store,results,ghost,leave,best:(e,s)=>data.records[record(e,s)],clear(){active=null;panel.hidden=true;wallet();}};
}
