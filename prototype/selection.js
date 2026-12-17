export const tracks=[
  ['Costa Esmeralda','Palmeras y puentes',0xffd4b0,0x348de7],
  ['Neon City','Avenidas de neón',0xb85aa6,0x141348],
  ['Red Canyon','Desfiladeros de roca',0xffb579,0x4375ca],
  ['Frozen Peaks','Cumbres heladas',0xe1f5ff,0x507dab],
  ['Volcano Island','Lava y ceniza',0xff905a,0x532e56],
  ['Jungle Rush','Selva tropical',0xd2f1ad,0x319bc1],
  ['Sky Circuit','Sobre las nubes',0xfce1fa,0x527bdf],
  ['Galaxy Speedway','Carrera espacial',0x653879,0x080721]
];
const variants=[
  ['Puerto deportivo','Autopista nocturna','Minas','Paso de montaña','Río de lava','Templos','Puentes celestes','Asteroides'],
  ['Acantilados','Distrito industrial','Gran cañón','Glaciar','Caldera','Cascadas','Tormenta','Anillos']
];
for(const names of variants)names.forEach((name,i)=>tracks.push([name,tracks[i][0],tracks[i][2],tracks[i][3]]));
const classes=['Gran turismo','Superdeportivo','Hiperdeportivo','Competición','Compacto','Muscle car','Prototipo','Derrapes','Todoterreno','Buggy','Eléctrico','Monoplaza',null,null,'Fórmula · velocidad','Fórmula · agarre',null,null,null,'Kart de competición'];
const paints=[['Turquesa',0x00eaca],['Naranja',0xff5837],['Oro',0xffc224],['Violeta',0xa77aff],['Azul',0x429fff],['Rosa',0xff5192]];
const labels={speed:'Velocidad',accel:'Aceleración',grip:'Agarre',drift:'Derrape',nitro:'Nitro',strength:'Resistencia',jump:'Salto'};
const $=id=>document.getElementById(id);
const key='apex-3d-garage';
export function preferences(){
  let saved;
  try{saved=JSON.parse(localStorage.getItem(key));}catch{}
  const model=Number.isInteger(saved?.model)&&Drive.cars[saved.model]?saved.model:0;
  const paint=paints.some(([,n])=>n===saved?.paint)?saved.paint:Drive.cars[model].color;
  return {model,paint,help:saved?.help!==false};
}
export function save({model,paint,help}){
  try{localStorage.setItem(key,JSON.stringify({model,paint,help}));}catch{}
}
export function display(selection,mode){
  const {model,track,paint,help}=selection;
  const spec=Drive.cars[model],garage=mode==='garage';
  $('lobby').hidden=garage||mode==='tracks';$('picker').hidden=!$('lobby').hidden;
  $('model').textContent=spec.name;$('course').textContent=tracks[track][0];
  $('auto').setAttribute('aria-pressed',String(help));$('manual').setAttribute('aria-pressed',String(!help));
  $('rotate').hidden=$('meters').hidden=$('paints').hidden=!garage;
  if($('picker').hidden)return;
  $('counter').textContent=garage?`GARAJE  /  ${model+1} DE ${Drive.cars.length}`:`CIRCUITOS  /  ${track+1} DE ${tracks.length}`;
  $('name').textContent=garage?spec.name:tracks[track][0];
  const raid=spec.raid;
  const category=raid?`2027 · ${raid.make} #${raid.number} · ${raid.driver}`:classes[model];
  $('category').textContent=garage?category:tracks[track][1]+' · '+(Drive.course().length/1000).toLocaleString('es-ES')+' km';
  if(!garage)return;
  $('meters').replaceChildren();
  for(const [field,text] of Object.entries(labels)){
    const label=document.createElement('label'),bar=document.createElement('progress');
    label.textContent=text;bar.max=100;bar.value=spec[field];label.append(bar);$('meters').append(label);
  }
  $('paints').replaceChildren();
  for(const [name,color] of paints){
    const button=document.createElement('button');button.dataset.color=color;
    button.style.setProperty('--paint','#'+color.toString(16).padStart(6,'0'));
    button.setAttribute('aria-label',name);button.setAttribute('aria-pressed',String(color===paint));
    if(color===paint)button.textContent='✓';$('paints').append(button);
  }
}
