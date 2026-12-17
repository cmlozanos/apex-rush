import assert from 'node:assert/strict';
import * as T from '../prototype/three.module.js';
import {dunes} from '../prototype/dunes.js';
globalThis.window=globalThis;
await import('../prototype/physics.js');
const camera=new T.PerspectiveCamera(55,1,.2,330);
for(const model of [12,13,16,17,18]){
  const group=new T.Group(),sim=dunes(group,model,Drive.cars[model].color,{},false),s=sim.state;
  sim.draw(camera,0,true);
  const original=group.children.map(o=>o.geometry);
  sim.step({},1/60);assert.equal(s.v,0);
  for(let i=0;i<120;i++)sim.step({brake:true},1/60);
  assert.ok(s.v<0);sim.reset();
  for(let i=0;i<720;i++)sim.step({gas:true,right:true},1/60);
  assert.ok(s.heading>2*Math.PI);
  const pos=[s.x,s.z];sim.reset();assert.deepEqual([s.x,s.z],pos);
  let metres=0,flips=0,peak=0;
  for(let i=0;i<7200;i++){
    const {x,z,rollover}=s;
    sim.step({gas:true},1/60);
    if(!rollover&&s.rollover)flips++;
    if(i%120===0)sim.draw(camera,0,true);
    metres+=Math.hypot(s.x-x,s.z-z);peak=Math.max(peak,s.air);
  }
  assert.ok(metres>1000&&peak>.1);
  assert.ok(group.children.every((o,i)=>o.geometry===original[i]));
  console.log(model,Math.round(metres),'m',flips,'rollovers',peak.toFixed(2),'m air');
}
