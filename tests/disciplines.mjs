import assert from 'node:assert/strict';
import {options,createRun,monitor,heat,standing} from '../prototype/events.js';
globalThis.window=globalThis;
await import('../prototype/physics.js');
for(const [series,model] of [['formula',14],['kart',19],['raid',16]]){
  for(const help of [true,false]){
    const e=series==='kart'?{kind:'kart',series,track:0}:heat(series,0,0);
    Drive.setTrack(e.track,false,series);
    const setup=options(e,help,{tuning:{}},model),s=Drive.create(help,model,setup);
    const run=createRun(e,setup,s),L=run.length;
    let crossed=false;
    for(let i=0;i<12000&&!s.finished;i++){
      const input={gas:true,nitro:i%10===0,steer:Math.max(-1,Math.min(1,-s.x*.45-s.yaw))};
      Drive.step(s,input,1/60);monitor(run,s,input,1/60);
      assert.ok(!s.boost&&!s.nitro&&s.rivals.every(r=>!r.boost&&!r.nitro),series+' has arcade boost');
      if(!crossed&&s.d>=L){
        crossed=true;
        if(series!=='raid')assert.ok(!s.finished&&run.lap===2&&run.lapTimes.length===1);
      }
    }
    assert.ok(crossed&&s.finished);
    if(series!=='raid'){
      assert.equal(run.lapTimes.length,2);
      assert.equal(run.sectorTimes.length,6);
      assert.ok(Math.abs(run.lapTimes.reduce((a,b)=>a+b)-s.time)<.001);
      assert.equal(s.d,2*L);
      assert.equal(standing(s,Array(6).fill(0))[0],[10,7,5,3,2,1][s.rank-1]);
    }else assert.equal(s.d,L);
    console.log(series,help,s.time.toFixed(2),s.rank);
  }
}
// Position wraps only for physical proximity, never for classification.
Drive.setTrack(1,false,'formula');
const L=Drive.course().length;
assert.equal(Drive.gapTo({d:L-2},{d:3}),5);
assert.ok(Drive.aheadOf({d:L-2},{d:3}));
assert.ok(Drive.aheadOf({d:2*L,finishTime:75.001},{d:2*L,finishTime:75.009}));
const race=Drive.create(false,14,{count:0}),run=createRun(heat('formula',0,0),{ease:0},race);
for(const d of [L/3,2*L/3,L+1,L-2,L+2]){
  race.time+=10;race.d=d;monitor(run,race,{},1/60);
}
assert.equal(run.lapTimes.length,1);assert.equal(run.sectorTimes.length,3);
Drive.setTrack(2,false,'raid');
for(const model of [12,13,16,17,18]){
  const s=Drive.create(false,model,{count:0});
  for(const d of [100,350,650,950]){
    Object.assign(s,{d,x:0});const fast=Drive.handling(s);
    for(const x of [8,12,26]){
      s.x=x;const slow=Drive.handling(s);
      assert.ok(fast.pace>slow.pace);
      assert.ok((50+fast.speed)*fast.pace>(50+slow.speed)*slow.pace);
    }
  }
}
function hit(x,gap,v){
  const s=Drive.create(false,16,{count:1});Object.assign(s,{d:200,v});
  Object.assign(s.rivals[0],{d:200+gap,v:10,x});
  Drive.step(s,{gas:true},1/60);return s;
}
assert.ok(hit(0,4,50).crash>0);
assert.ok(!hit(1.95,4,50).crash);
assert.ok(hit(0,6,750).crash>0); // synthetic tunnelling stress, not a race speed
Drive.setTrack(1,false,'street');
const urban=Drive.create(true,0,{count:0});Drive.step(urban,{nitro:true},1/60);
assert.ok(urban.boost&&urban.nitro<1&&Drive.ramp(420,3)===0);
console.log('Seam, reverse, photo finish, 5 raid profiles, swept collision and street OK');

// Braking cannot provide drive, even when the auto line starts a drift.
for(const [series,model] of [['street',0],['',0],['formula',14],['kart',19],['raid',16]]){
  Drive.setTrack(1,false,series);
  for(const help of [true,false]){
    const s=Drive.create(help,model,{count:0});
    Object.assign(s,{v:20,d:100});
    for(let i=0;i<12;i++){
      const before=s.v;
      Drive.step(s,{right:true,brake:true,gas:true},1/60);
      assert.ok(s.v<before,`${series} brake ${before} -> ${s.v}`);
    }
    assert.equal(s.drift,s.arcade);
    if(series==='formula'||s.arcade){
      Object.assign(s,{spinTime:.6,sliding:!s.arcade,v:22});
      Drive.step(s,{brake:true,gas:true},1/60);
      assert.ok(s.v<=22&&s.spinTime>0);
    }
  }
}

// Use a real crest, not an artificial air flag. Inputs diverge only upon landing.
Drive.setTrack(2,false,'raid');
for(const model of Drive.raidModels){
  const s=Drive.create(true,model,{count:0});
  Object.assign(s,{d:300,v:68});
  for(let i=0;i<150&&!s.flight;i++)Drive.step(s,{},1/60);
  assert.ok(s.flight);
  const coast=structuredClone(s);
  for(let i=0;i<180&&s.flight;i++){
    Drive.step(s,{brake:true,right:true},1/60);Drive.step(coast,{},1/60);
    for(const field of ['x','d','yaw','air','v'])assert.equal(s[field],coast[field],field);
  }
  assert.equal(s.flight,0);
  Drive.step(s,{brake:true},1/60);Drive.step(coast,{},1/60);
  assert.ok(s.v<coast.v);
}
console.log('Braking, spin and five raid crest landings OK');
const field=Drive.create(true,12,{count:1,difficulty:5}),rival=field.rivals[0];
Object.assign(rival,{d:300,v:68});
for(let i=0;i<150&&!rival.flight;i++)Drive.step(field,{},1/60);
assert.ok(rival.flight);
const takeoff=rival.v;
Drive.step(field,{},1/60);assert.equal(rival.v,takeoff);

// Identical throttle on opposite grades. The drag strip is the flat control.
function gradeRun(series,model,d,help,input,v=15){
  Drive.setTrack(0,series==='drag',series==='drag'?'':series);
  const s=Drive.create(help,model,{count:0});
  Object.assign(s,{v,d});
  Drive.step(s,input,1/60);
  return s.v;
}
for(const help of [false,true]){
  for(const input of [{gas:true},{gas:true,nitro:true},{brake:true}]){
    const up=gradeRun('',0,50,help,input),flat=gradeRun('drag',0,50,help,input);
    const down=gradeRun('',0,450,help,input);
    assert.ok(up<flat&&flat<down,`grade response ${up}, ${flat}, ${down}`);
  }
}
for(const d of [50,450]){
  assert.equal(gradeRun('',0,d,false,{},0),0);
  assert.equal(gradeRun('',0,d,true,{brake:true},0),0);
}
for(const [series,model,up,down] of [['formula',14,188,2212],['kart',19,70,225],['raid',16,50,178],['street',0,50,450]]){
  // Stay on the same material and below cruise to isolate engine response.
  assert.ok(gradeRun(series,model,up,false,{gas:true})<gradeRun(series,model,down,false,{gas:true}),series);
}
