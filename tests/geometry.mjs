import assert from 'node:assert/strict';
import * as T from '../prototype/three.module.js';
import {car} from '../prototype/car.js';
import {world,point} from '../prototype/world.js';
import {support,detail,suspension} from '../prototype/ride.js';
import {sand} from '../prototype/wake.js';
import {quality} from '../prototype/quality.js';
globalThis.window=globalThis;
await import('../prototype/physics.js');
let triangles=0;
const surfaces=new Set();
function inspect(root,label){
  const a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3();
  root.traverse(({geometry:g})=>{
    if(!g)return;
    for(const attribute of Object.values(g.attributes))assert.ok(attribute.array.every(Number.isFinite),label);
    const pos=g.attributes.position,indices=g.index?.array;
    if(g.attributes.roadCoord){
      const {roadCoord,normal}=g.attributes;
      assert.equal(roadCoord.count,pos.count);assert.equal(normal.count,pos.count);
      assert.ok(indices instanceof Uint16Array, label+' must fit WebGL 1 indices');
      for(let i=0;i<indices.length;i+=3){
        const kind=roadCoord.getZ(indices[i]);
        surfaces.add(kind);
        assert.equal(kind,roadCoord.getZ(indices[i+1]));
        assert.equal(kind,roadCoord.getZ(indices[i+2]));
        if(kind===1||kind===2)assert.ok(normal.getY(indices[i])>0,label+' road normal');
      }
    }
    function read(p,i){return p.fromBufferAttribute(pos,indices?indices[i]:i);}
    for(let i=0;i<(indices?.length??pos.count);i+=3){
      read(a,i);read(b,i+1);read(c,i+2);
      assert.ok(b.sub(a).cross(c.sub(a)).lengthSq()>1e-18,label+' triangle '+i/3);
      triangles++;
    }
  });
}
for(let m=0;m<20;m++){
  let previous=0;
  for(let level=-1;level<=3;level++){
    const body=car(T,Drive.cars[m].color,m,level);
    body.userData.flames.visible=true;body.userData.setBrake(true);
    const start=triangles;inspect(body,`car ${m}/${level}`);
    assert.ok(triangles-start>=previous);previous=triangles-start;
    const {axle,trackHalf}=body.userData;
    assert.ok(axle>1&&trackHalf>.5);
    const r={d:1565,x:-3};
    const pose=support(r,axle,trackHalf,0);
    assert.ok(pose.bank<0&&Math.abs(Math.tan(pose.pitch)-(Drive.height(1565+axle)-Drive.height(1565-axle))/(2*axle)-Drive.ramp(1580,-3)/30)<.002);
  }
}
console.log('100 vehicle meshes',triangles);
for(let n=0;n<33;n++){
  const series=n<24?'':n<27?'raid':n<30?'formula':'kart';
  const i=n<24?n:(series==='raid'?2:1)+(n%3)*8;
  Drive.setTrack(i,false,series);
  const {length,split,join}=Drive.course();
  const root=new T.Group(),update=world(root,i,false,series);
  if(series==='formula'||series==='kart'){
    const colors=root.children.map(o=>o.geometry.attributes.color.array.slice());
    update(0,1,0,3);
    const changes=()=>root.children.reduce((sum,o,j)=>sum+o.geometry.attributes.color.array.reduce(
      (n,value,k)=>n+Number(value!==colors[j][k]),0),0);
    assert.equal(changes(),3*2*8*3*3);
    update(0,1,0,0);assert.equal(changes(),0);
  }
  inspect(root,'track '+i);
  assert.equal(!!root.children[0].material.defines?.COAST,n===0);
  if(n===0){
    const scene=new T.Scene(),draw=sand(scene),vehicle={axle:1.4,trackHalf:.86};
    const [marks,smoke]=scene.children;
    const s={d:40,v:30,x:0,time:1,series:'',branch:0};
    draw(s,vehicle,0,2,true,true,600);
    assert.ok(smoke.visible&&!marks.visible);
    s.d++;s.time+=.04;draw(s,vehicle,0,2,true,false,600);
    assert.ok(!smoke.visible&&marks.visible);
    assert.equal(marks.geometry.drawRange.count,12);
    draw(s,vehicle,0,2,false,true,600);
    assert.ok(!smoke.visible&&!marks.visible);
    draw({...s,series:'raid'},vehicle,0,2,true,true,600);
    assert.ok(!marks.visible&&!smoke.material.uniforms.asphalt.value);
  }
  if(Drive.course().laps>1){
    for(const x of [-14,0,14])for(const d of [-10,-.01,0,.01,9,55]){
      assert.ok(point(d,x).distanceTo(point(d+length,x))<1e-6);
    }
    assert.ok(point(length-.01).distanceTo(point(0))<.02);
  }
  // Check for missing asphalt and overhead intrusions through both branches.
  const ray=new T.Raycaster();ray.far=4;
  if(series==='raid')for(const side of [-1,1]){
    const d=620, x=Drive.rockX(d,side);
    ray.set(point(d,x,1),new T.Vector3(0,-1,0));
    // From inside the obstacle the floor is still continuous; the roof is above us.
    assert.ok(Math.abs(ray.intersectObjects(root.children,false)[0].distance-1)<.08);
    ray.set(point(d,x,1),new T.Vector3(0,1,0));ray.far=8;
    assert.ok(ray.intersectObjects(root.children,false).length,'missing physical rock');
    ray.far=4;
  }
  // Avoid the raid rock belt (centres 13–21 m); probe dirt and both far edges.
  const probes=series==='raid'?[-29,-9.5,-3,0,3,9.5,29]:Drive.course().laps>1?[-14,-9,-3,0,3,9,14]:[-3,0,3];
  for(let d=0;d<length;d+=7){
    for(const branch of d>=split&&d<join?[-1,1]:[0])for(const x of probes){
      const origin=point(d+.35,x,3+Drive.ramp(d+.35,x),branch);
      ray.set(origin,new T.Vector3(0,-1,0));
      const hit=ray.intersectObjects(root.children,false)[0];
      assert.ok(hit&&Math.abs(hit.distance-3)<.08,`track ${i} d=${d} x=${x} hit=${hit?.distance}`);
    }
  }
  for(let d=0;d<=length;d+=25){
    update(d,0);const low=root.children.filter(o=>o.visible).length;
    update(d,3);assert.ok(root.children.filter(o=>o.visible).length>=low);
  }
}
assert.deepEqual([...surfaces].sort(),[0,1,2,3,4,5]);
const ride=suspension(),ground={lift:0};
ride({time:1,flight:1,air:2},ground);
assert.ok(ride({time:1.1,flight:0,air:0},ground)<0);
assert.ok(ride({time:1.25,flight:0,air:0},ground)>-.02);
assert.equal(detail(5,3),3);assert.equal(detail(200,1),-1);
const q=quality(()=>{});
for(let i=0;i<60;i++)q.frame(50);
assert.equal(q.level,0);
for(let i=0;i<120;i++)q.frame(16);
assert.equal(q.level,1);q.select('3');
for(let i=0;i<120;i++)q.frame(60);
assert.equal(q.level,3);
console.log('24 tracks + 9 special stages, total triangles checked:',triangles);
