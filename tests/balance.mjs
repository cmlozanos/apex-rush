import assert from 'node:assert/strict';
import {heat,options,createRun,monitor} from '../prototype/events.js';
globalThis.window=globalThis;
await import('../prototype/physics.js');

// Matched starts with the standard setup: no inputs vs. holding the inside line.
function race(event,model,active){
  Drive.setTrack(event.track,false,event.series);
  const setup=options(event,true,{tuning:{},fails:{}},model);
  const s=Drive.create(true,model,setup),run=createRun(event,setup,s);
  const length=run.length*Drive.course().laps;
  let gap;
  while(!s.finished&&s.time<200){
    const lane=Math.max(-3.8,Math.min(3.8,Drive.curve(s.d+18)*900));
    const steer=Math.max(-1,Math.min(1,(lane-s.x-s.yaw*s.v/7)*.65));
    const input=active?{steer,nitro:s.arcade&&s.d>600&&s.d<610}:{};
    Drive.step(s,input,1/60);
    monitor(run,s,input,1/60);
    if(s.d>=length*.8&&gap===undefined)gap=s.d-Math.max(...s.rivals.map(o=>o.d));
  }
  assert.ok(s.finished&&Number.isFinite(gap));
  return {win:s.rank===1,gap};
}
for(const [kind,models] of [['raid',Drive.raidModels],['formula',[14,15]],['kart',[19]],['street',[0,2,6]],['cup',[0,2,6]]]){
  const idle=[],active=[];
  for(const model of models)for(let i=0;i<3;i++){
    const event=['formula','raid','cup'].includes(kind)?heat(kind,0,i):{kind,track:i*8+(kind==='street'?1:0),series:kind};
    idle.push(race(event,model,false));active.push(race(event,model,true));
  }
  const wins=rows=>rows.filter(r=>r.win).length;
  const lead=Math.round(idle.reduce((sum,r)=>sum+r.gap,0)/idle.length);
  console.log(kind,`idle ${wins(idle)}/${idle.length}, active ${wins(active)}/${active.length}, idle lead at 80%: ${lead} m`);
  assert.ok(wins(idle)<=idle.length/2&&wins(active)>wins(idle),kind);
  assert.ok(idle.every(r=>Math.abs(r.gap)<100),kind+' runaway');
}
