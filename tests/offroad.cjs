'use strict';
const assert = require('node:assert/strict');
const D = require('../prototype/physics.js');
function run(series, model, x, frames, steer = 0, help = false, d = 100, v = 60) {
  D.setTrack(series === 'raid' ? 2 : 1, false, series);
  const s = D.create(help, model, {count: 0});
  Object.assign(s, {x, d, v, yaw: steer * .19});
  for (let i = 0; i < frames; i++) D.step(s, {gas:true, steer}, 1/60);
  return s;
}
for (const [series, model] of [['raid',12],['raid',13],['formula',14],['formula',15]]) {
  for (const sign of [-1,1]) for (const help of [true,false]) {
    const s = run(series, model, sign*5.49, 1, sign, help);
    assert.ok(s.x*sign > 5.5 && s.yaw*sign > 0 && !s.crash && s.v > 59, `${series}: invisible wall`);
    const back = run(series, model, sign*11, 120, 0, true);
    assert.ok(Math.abs(back.x)<3 && !back.crash);
  }
}
const pace = (series,model,x,d=100,yaw=0) => {
  const s = run(series,model,x,0,0,false,d);
  s.yaw = yaw;
  return D.handling(s);
};
assert.deepEqual([0,5.8,7.55,9.4,12].map(x=>pace('formula',14,x).pace),[1,.95,.9,.55,.3]);
assert.deepEqual([14,0,12,13].map(m=>pace('raid',m,12,100).pace),[.2,.4,.89,.89]);
assert.deepEqual([14,0,12,13].map(m=>pace('formula',m,12).pace),[.3,.55,.95,.95]);
const one = pace('formula',14,7.5,100,.25), two = pace('formula',14,8.5);
assert.ok(one.pace < .9 && one.pace > two.pace && one.pull > 0);
assert.ok(pace('formula',14,-7.5,100,-.25).pull < 0);
assert.ok(pace('formula',14,7.5,100,-.25).rearSlip > 0 && !one.rearSlip);
assert.ok(run('formula',14,11,2,1).spinTime > 0);
assert.ok(!run('formula',14,11,2,1,true).spinTime);
assert.ok(run('formula',14,13.99,1,1).crash > 0);
const gravel = run('formula',14,12,60), sand = run('raid',12,12,60);
assert.ok(gravel.v < 50 && sand.v > 55 && !gravel.crash && !sand.crash);
console.log('After 1 s from 60 m/s: F1 gravel',gravel.v,'4x4 sand',sand.v);
const turbo = run('formula',14,12,0);
D.step(turbo,{gas:true,nitro:true},1/60);
assert.ok(!turbo.boost && turbo.v < 60 && turbo.v > 59);
const jump = run('raid',13,15,0,0,false,300,80);
let peak=0;
while(jump.d<590){
  D.step(jump,{gas:true,steer:Math.max(-1,Math.min(1,(15-jump.x)*.5-jump.yaw))},1/60);
  peak=Math.max(peak,jump.air);
}
assert.ok(peak>.1 && jump.x>6.6);
const rock = D.rockX(620,1);
assert.ok(run('raid',12,rock,1,0,false,620).onRock);
assert.ok(!run('raid',12,rock+4,1,0,false,620).onRock);
for (const kind of ['raid','formula']) {
  const s = run(kind,kind==='raid'?12:14,0,0);
  const ai = D.create(true,s.model,{count:1});
  const r = ai.rivals[0];Object.assign(r,{d:100,x:12,v:60});
  const before = D.handling(r);
  assert.equal(before.pace,kind==='raid'?.89:.3);
  D.step(ai,{},1/60);
  assert.ok(r.x>11 && r.v<60 && r.v>59);
  assert.equal(D.offset(D.course().split+200,1),0);
}
console.log('Both edges, controls, wheel patches, grip, AI, rocks and dune flight OK');
