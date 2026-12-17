export const parts=Object.freeze({
  engine:'Motor',gear:'Transmisión',tyres:'Neumáticos',suspension:'Suspensión',aero:'Aerodinámica',
  turbo:'Turbo',tank:'Depósito de nitro',brakes:'Frenos',chassis:'Chasis',weight:'Reducción de peso'
});
export const cosmetics=Object.freeze({
  rims:'Llantas',wing:'Alerón',decal:'Vinilo',stripe:'Franja',glow:'Iluminación inferior',
  trail:'Estela',flame:'Llama del turbo',plate:'Matrícula'
});

const slot='apex-3d-progress';
const own=(obj,key)=>Object.prototype.hasOwnProperty.call(obj,key);
const integer=(n,min=0,max=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(n)&&n>=min&&n<=max;
const modelId=n=>integer(n,0,15);
const name=s=>typeof s==='string'&&s.trim()!=='';
const recordKey=s=>name(s)&&!own(Object.prototype,s);
const unique=a=>Array.isArray(a)&&a.every(name)&&new Set(a).size===a.length;
const dict=o=>o!==null&&typeof o==='object'&&!Array.isArray(o);
const entries=(o,test)=>dict(o)&&Object.entries(o).every(([k,v])=>test(k,v));
const indexed=(o,min,max,test)=>entries(o,(k,v)=>String(+k)===k&&integer(+k,min,max)&&test(v));
const plateText=s=>typeof s==='string'&&/^[A-Z0-9]{0,6}$/.test(s);
const medal=n=>integer(n,1,3);
const time=n=>Number.isFinite(n)&&n>0;

function reward(stars){
  return {coins:50*stars,xp:10*stars};
}
export function price(data,model,key){
  if(!modelId(model)||typeof key!=='string') return Infinity;
  if(own(cosmetics,key)) return own(data.style[model]??{},key)?0:50;
  if(!own(parts,key)) return Infinity;
  const level=data.tuning[model]?.[key]??0;
  return level===3?0:100*(level+1);
}

function validCup(c){
  return c===null||(dict(c)&&['cup','raid','formula'].includes(c.series)&&integer(c.track,0,23)&&
    integer(c.round,1,2)&&modelId(c.model)&&typeof c.help==='boolean'&&Array.isArray(c.scores)&&
    c.scores.length===6&&Array.from(c.scores).every(Number.isFinite));
}
function validData(d){
  return dict(d)&&integer(d.next,1,101)&&integer(d.coins)&&integer(d.xp)&&
    indexed(d.stars,1,d.next-1,medal)&&Object.keys(d.stars).length===d.next-1&&
    indexed(d.fails,1,Math.min(100,d.next),n=>integer(n))&&indexed(d.medals,1,6,medal)&&
    unique(d.trophies)&&unique(d.badges)&&entries(d.records,(k,v)=>recordKey(k)&&time(v))&&
    indexed(d.tuning,0,15,o=>entries(o,(k,v)=>own(parts,k)&&integer(v,0,3)))&&
    indexed(d.style,0,15,o=>entries(o,(k,v)=>own(cosmetics,k)&&(k==='plate'?plateText(v):typeof v==='boolean')))&&
    validCup(d.cup)&&entries(d.cups??{},(key,c)=>c&&validCup(c)&&c.series===key);
}
function validResult(r,next){
  return dict(r)&&name(r.id)&&recordKey(r.key)&&time(r.time)&&integer(r.stars,0,3)&&
    (r.level===undefined||integer(r.level,1,Math.min(100,next)))&&
    (r.lesson===undefined||integer(r.lesson,1,6))&&(r.trophy==null||typeof r.trophy==='string')&&
    integer(r.rank,1,6)&&modelId(r.model)&&integer(r.track,0,23)&&
    [r.top,r.maxCharge].every(n=>Number.isFinite(n)&&n>=0)&&[r.jumps,r.passes,r.crashes].every(n=>integer(n));
}

export function load(storage){
  let data={next:1,stars:{},fails:{},coins:0,xp:0,medals:{},trophies:[],badges:[],records:{},tuning:{},style:{},cup:null};
  let warning='',raw,ids=new Set(),jumps=0;
  try{
    raw=storage.getItem(slot);
    if(raw!==null){
      const saved=JSON.parse(raw);
      if(saved?.version!==1||!validData(saved.data)||!unique(saved.ids)||
        (saved.jumps!==undefined&&!integer(saved.jumps))) throw new Error();
      jumps=saved.jumps??0;
      data=saved.data;
      ids=new Set(saved.ids);
    }
  }catch{
    warning='No se pudo leer la partida. Se conserva el original; cambios solo en memoria.';
    storage=null;
  }
  function save(){
    if(!storage) return;
    try{
      if(storage.getItem(slot)!==raw){
        warning='La partida ha cambiado en otra ventana. Cambios solo en memoria.';
        storage=null;
        return;
      }
      const text=JSON.stringify({version:1,data,jumps,ids:[...ids]});
      storage.setItem(slot,text);
      raw=text;
      warning='';
    }catch{
      warning='No se pudo guardar la partida. Cambios solo en memoria.';
    }
  }
  data.cups??={};
  if(data.cup)data.cups[data.cup.series]=data.cup;
  function saveCup(value,series=data.cup?.series){
    if(!validCup(value)) return false;
    if(value===null){delete data.cups[series];data.cup=null;}
    else{
      const {series,track,round,scores,model,help}=value;
      data.cup={series,track,round,scores:[...scores],model,help};
      data.cups[series]=data.cup;
    }
    save();
    return true;
  }
  function plate(model,text){
    if(!modelId(model)||!own(data.style[model]??{},'plate')||typeof text!=='string'||!/^[a-zA-Z0-9]{0,6}$/.test(text)) return false;
    data.style[model].plate=text.toUpperCase();
    save();
    return true;
  }
  function buy(model,key){
    const cost=price(data,model,key);
    if(!Number.isFinite(cost)||cost>data.coins) return false;
    if(own(parts,key)){
      if(!cost) return false;
      const setup=data.tuning[model]??={};
      setup[key]=(setup[key]??0)+1;
    }else{
      const style=data.style[model]??={};
      if(key==='plate'){
        if(!cost) return false;
        style.plate='';
      }else style[key]=!style[key];
    }
    data.coins-=cost;
    save();
    return true;
  }
  function complete(r){
    const none={coins:0,xp:0};
    if(!validResult(r,data.next)||ids.has(r.id)) return none;
    const {level,lesson,stars,key}=r;
    if(!stars){
      ids.add(r.id);
      if(level) data.fails[level]=Math.min(Number.MAX_SAFE_INTEGER,(data.fails[level]??0)+1);
      save();
      return none;
    }
    const {coins,xp}=reward(stars);
    if(!integer(data.coins+coins)||!integer(data.xp+xp)) return none;
    ids.add(r.id);
    data.coins+=coins;
    data.xp+=xp;
    if(level){
      data.stars[level]=Math.max(data.stars[level]??0,stars);
      delete data.fails[level];
      if(level===data.next) data.next++;
    }
    if(lesson) data.medals[lesson]=Math.max(data.medals[lesson]??0,stars);
    if(name(r.trophy)&&!data.trophies.includes(r.trophy)) data.trophies.push(r.trophy);
    data.records[key]=Math.min(data.records[key]??Infinity,r.time);
    const badges=new Set(data.badges);
    if(r.rank===1&&r.competitors!==0) badges.add('Primera victoria');
    if(r.top>=250) badges.add('250 km/h');
    if(r.top>=300) badges.add('300 km/h');
    if(r.maxCharge>=1.5) badges.add('Turbo al 150 %');
    if(!r.crashes) badges.add('Sin choques');
    jumps=Math.min(Number.MAX_SAFE_INTEGER,jumps+r.jumps);
    if(jumps>=10) badges.add('Diez saltos');
    if(r.passes>=3) badges.add('Tres adelantamientos');
    if(data.next===101) badges.add('100 fases');
    data.badges=[...badges];
    save();
    return {coins,xp};
  }
  return {get data(){return data;},get warning(){return warning;},complete,buy,plate,saveCup};
}
