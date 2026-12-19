import assert from 'node:assert/strict';
import {mission,school,options,createRun,monitor,stars,events,heat,standing} from '../prototype/events.js';
import {load} from '../prototype/progress.js';
globalThis.window=globalThis;
await import('../prototype/physics.js');
let raw=null;
const storage={getItem:()=>raw,setItem:(_,v)=>{raw=v;}};
function simulate(e,model=0,help=true,fails=0){
  Drive.setTrack(e.track,e.kind==='drag',e.series);
  const setup=options(e,help,{tuning:{},fails:{[e.level]:fails}},model);
  const s=Drive.create(help,model,setup),r=createRun(e,setup,s);
  const {first,second,split}=Drive.course();
  for(let i=0;!s.finished&&i<16000;i++){
    let lane=0;
    if(s.d>first-45&&s.d<first+31)lane=3;
    if(s.d>split-30&&s.d<split+5)lane=1;
    if(s.d>second-45&&s.d<second+31)lane=-3;
    if(e.kind==='draft'&&s.d<200)lane=-3;
    // Karting rewards following the inside line, not aiming at arcade ramps.
    if(e.kind==='kart')lane=Math.max(-3.8,Math.min(3.8,Drive.curve(s.d+18)*900));
    const steer=Math.max(-1,Math.min(1,(lane-s.x-s.yaw*s.v/7)*.7));
    const input={gas:true,steer,nitro:s.syncWindow||(!s.boost&&s.nitro>.3&&s.d>60),
      brake:e.kind==='brake'?s.time>5&&s.time<6:e.kind==='drift'&&s.v>20&&Math.abs(Drive.curve(s.d))>.0025&&r.drift<300,
      shift:i%3===0};
    Drive.step(s,input,1/60);monitor(r,s,input,1/60);
    if(e.kind==='free'&&s.time>105)break;
  }
  assert.equal(s.finished,e.kind!=='free');
  return {s,r,grade:stars(r,s)};
}
let store=load(storage);
const fail=[];
for(let n=1;n<=100;n++){
  const e=mission(n);assert.equal(e.season,Math.floor((n-1)/10));
  const {s,r,grade}=simulate(e);
  if(!grade){fail.push([n,e.kind,s.rank,s.time.toFixed(1),r.goal,r.draft.toFixed(2),Math.round(r.drift),r.jumps]);continue;}
  const result={id:`run${n}`,level:n,stars:grade,key:`stage ${n}`,time:s.time,rank:s.rank,model:s.model,track:e.track,top:r.top,jumps:r.jumps,passes:r.passes,maxCharge:r.maxCharge,crashes:r.crashes};
  store.complete(result);store=load(storage);
}
console.log('unsolved:',fail);assert.equal(fail.length,0);assert.equal(store.data.next,101);
for(let i=1;i<=6;i++)assert.ok(simulate(school(i)).grade,i+' licence');
for(const kind of Object.keys(events)){
  if(kind==='dunes')continue; // Free-roam has a separate 2D position integrator.
  const model=kind==='raid'?12:kind==='formula'?14:kind==='kart'?19:0;
  const {r,s,grade}=simulate({kind,track:0,series:['raid','formula','kart','street'].includes(kind)?kind:''},model);
  if(kind==='free')assert.equal(grade,0);else assert.ok(grade,kind);
  if(kind==='classic')assert.equal(r.lap,3);
  if(kind==='speed')assert.equal(r.radars.length,3);
  if(kind==='time')assert.ok(r.samples.length>50);
}
for(const series of ['raid','formula','cup']){
  let scores=Array(6).fill(0);
  for(let i=0;i<3;i++){
    const {s}=simulate(heat(series,0,i),series==='raid'?13:series==='formula'?14:0);
    scores=standing(s,scores);
  }
  assert.equal(scores.reduce((a,b)=>a+b),84);
}
const hard=mission(100);
assert.ok(options(hard,true,{fails:{100:6},tuning:{}},0).difficulty<options(hard,true,store.data,0).difficulty);
console.log('100 stages with reload, 6 licences, 16 track events, 3 cups and assistance OK');
const final=mission(100);
Drive.setTrack(final.track);
const duel=Drive.create(true,0,{count:1});
const challenge=createRun(final,options(final,true,store.data,0),duel);
duel.finished=true;duel.rank=1;assert.equal(stars(challenge,duel),0);
challenge.boosts=1;assert.equal(stars(challenge,duel),3);
const elimination=Drive.create(false),cut=createRun({kind:'elimination'},{ease:0},elimination);
elimination.time=8;monitor(cut,elimination,{},1/60);
assert.ok(cut.eliminated&&elimination.finished);assert.equal(stars(cut,elimination),0);

// The licence threshold is assessed just before applying the first brake tick.
Drive.setTrack(0);
for(const speed of [69,70,71]){
  const car=Drive.create(false,0,{count:0});
  const run=createRun(school(1),{ease:0},car);
  Object.assign(car,{d:200,v:speed/3.6});
  for(let i=0;i<12;i++){
    const input={brake:true};
    Drive.step(car,input,1/60);monitor(run,car,input,1/60);
  }
  assert.equal(run.braked,speed>70,`licence at ${speed} km/h`);
}

// The same car on the drag strip must benefit from actually changing gear.
function dragRun(shift){
  Drive.setTrack(0,true);
  const car=Drive.create(false,0,{count:0,drag:true});
  const run=createRun({kind:'drag',track:0},{ease:0},car);
  for(let i=0;i<600;i++){
    const input={gas:true,shift:shift&&i%3===0};
    Drive.step(car,input,1/60);monitor(run,car,input,1/60);
  }
  return {gear:run.gear,d:car.d};
}
const first=dragRun(false),fifth=dragRun(true);
assert.equal(first.gear,1);assert.equal(fifth.gear,5);assert.ok(fifth.d>first.d);
