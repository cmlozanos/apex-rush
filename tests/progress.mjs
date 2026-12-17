import assert from 'node:assert/strict';
import {load,price,parts,cosmetics} from '../prototype/progress.js';

function memory(raw=null){
  return {raw,getItem(){return this.raw;},setItem(k,v){this.raw=v;}};
}
const storage=memory(),none={coins:0,xp:0};
const run={id:'first',level:1,key:'quick:15:23',time:45.5,stars:3,rank:1,top:300,jumps:10,
  passes:3,maxCharge:1.5,crashes:0,model:15,track:23,trophy:'Copa'};
const jumps=memory();
const solo={...run,competitors:0,jumps:4};
const first=load(jumps);
assert.deepEqual(first.complete(solo),{coins:150,xp:30});
assert.equal(price(first.data,15,'engine'),100);
assert.equal(price(first.data,15,'rims'),50);
const second=load(jumps);
second.complete(solo);
second.complete({...solo,id:'fail',stars:0});
second.complete({...solo,id:'nine',jumps:5});
assert.ok(!second.data.badges.includes('Diez saltos'));
assert.ok(!second.data.badges.includes('Primera victoria'));
const third=load(jumps);
third.complete({...solo,id:'ten',jumps:1,rank:2,competitors:1});
assert.ok(third.data.badges.includes('Diez saltos'));
assert.ok(!third.data.badges.includes('Primera victoria'));
third.complete({...solo,id:'win',competitors:1});
assert.ok(load(jumps).data.badges.includes('Primera victoria'));
assert.equal(third.data.badges.filter(b=>b==='Diez saltos').length,1);
let store=load(storage);
for(const patch of [{level:0},{level:2},{level:101},{lesson:7},{stars:4},{time:NaN},{id:''},
  {key:'__proto__'},{model:20},{track:24},{rank:0},{passes:-1},{maxCharge:Infinity}]){
  assert.deepEqual(store.complete({...run,...patch}),none);
  assert.equal(storage.raw,null);
}
assert.equal(store.buy(0,'engine'),false);
const failure={...run,id:'miss',stars:0};
assert.deepEqual(store.complete(failure),none);
store=load(storage);
store.complete(failure);
assert.deepEqual(store.data.fails,{1:1});
assert.equal(store.data.next,1);
assert.deepEqual(store.data.records,{});
assert.deepEqual(store.data.badges,[]);
assert.deepEqual(store.data.trophies,[]);
const reward=store.complete(run);
assert.ok(reward.coins>0&&reward.xp>0);
assert.equal(store.data.next,2);
assert.equal(store.data.fails[1]??0,0);
store=load(storage);
assert.deepEqual(store.complete(run),none);
assert.equal(store.data.coins,reward.coins);
assert.equal(store.data.xp,reward.xp);
store.complete({...run,id:'replay',stars:1,time:50});
assert.equal(store.data.stars[1],3);
assert.equal(store.data.records[run.key],45.5);
assert.equal(store.data.next,2);
assert.deepEqual(store.data.trophies,['Copa']);
assert.ok(store.data.badges.length>0);
assert.equal(new Set(store.data.badges).size,store.data.badges.length);
for(const stars of [2,3,1]) store.complete({...run,id:'lesson'+stars,level:undefined,lesson:6,time:41,stars});
assert.equal(store.data.medals[6],3);
assert.equal(store.data.records[run.key],41);
for(let level=2;level<=100;level++) store.complete({...run,id:`stage${level}`,level});
store=load(storage);
assert.equal(store.data.next,101);
assert.deepEqual(store.complete(run),none);
assert.deepEqual(store.complete({...run,id:'over',level:101}),none);
assert.equal(store.buy(20,'engine'),false);
assert.equal(store.buy(1,'constructor'),false);
assert.equal(store.plate(15,'ABC'),false);
let balance=store.data.coins;
for(const key of Object.keys(parts)){
  for(let i=1;i<=3;i++){
    const cost=price(store.data,15,key);
    assert.ok(cost>0);
    balance-=cost;
    assert.ok(store.buy(15,key));
    assert.equal(store.data.tuning[15][key],i);
  }
  assert.equal(price(store.data,15,key),0);
  assert.equal(store.buy(15,key),false);
}
for(const key of Object.keys(cosmetics)){
  const cost=price(store.data,15,key);
  assert.ok(cost>0);
  balance-=cost;
  assert.ok(store.buy(15,key));
  assert.equal(price(store.data,15,key),0);
  if(key==='plate') continue;
  assert.equal(store.data.style[15][key],true);
  assert.ok(store.buy(15,key));
  store=load(storage);
  assert.equal(store.data.style[15][key],false);
  assert.equal(price(store.data,15,key),0);
  assert.ok(store.buy(15,key));
  assert.ok(price(store.data,0,key)>0);
}
assert.equal(store.data.coins,balance);
assert.ok(store.plate(15,'abC123'));
for(const text of ['ABCDE12','AB C','<A>',123]) assert.equal(store.plate(15,text),false);
assert.equal(load(storage).data.style[15].plate,'ABC123');
for(const series of ['cup','formula','raid']){
  const cup={series,track:23,round:2,scores:[0,1,2,3,4,5],model:15,help:false};
  store.saveCup(cup);
  for(const patch of [{series:'bad'},{round:3},{track:24},{model:-1},{help:1},{scores:[]},{scores:Array(6).fill(NaN)}]){
    assert.equal(store.saveCup({...cup,...patch}),false);
  }
  assert.deepEqual(load(storage).data.cup,cup);
  cup.scores[0]=99;
  assert.equal(store.data.cup.scores[0],0);
}
store.saveCup(null);
assert.equal(load(storage).data.cup,null);
const valid=JSON.parse(storage.raw);
for(const raw of ['{','null',JSON.stringify({...valid,version:2}),JSON.stringify({...valid,jumps:-1}),...[{coins:-1},{next:101,stars:{}},
  {tuning:{0:{gear:4}}},{style:{1:{plate:'<>'}}},{cup:{}},{trophies:['A','A']},{records:{x:0}}]
  .map(p=>JSON.stringify({...valid,data:{...valid.data,...p}}))]){
  const broken=memory(raw),local=load(broken);
  assert.ok(local.warning);
  local.complete(run);
  assert.equal(broken.raw,raw);
}
const denied=memory();
const write=denied.setItem;
denied.setItem=()=>{throw new Error('quota');};
const local=load(denied);
local.complete(run);
assert.ok(local.warning);
assert.equal(denied.raw,null);
denied.setItem=write;
local.saveCup(null);
assert.equal(local.warning,'');
assert.deepEqual(load(denied).complete(run),none);
const stale=load(denied);
local.complete({...run,id:'elsewhere',level:2});
stale.saveCup(null);
assert.ok(stale.warning);
assert.equal(load(denied).data.next,3);
assert.ok(load({getItem(){throw new Error('denied');}}).warning);
console.log('Progress: 100 stages, 10 parts, 8 cosmetics, 3 series, replay and storage guards OK');
assert.equal(load(storage).data.cups.raid,undefined);
assert.equal(load(storage).data.cups.formula.round,2);
assert.equal(load(storage).data.cups.cup.round,2);
