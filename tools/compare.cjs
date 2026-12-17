// Same projected strip (half width 5, camera height 4), six cars and race states.
const {chromium}=require('playwright');
const fs=require('node:fs');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME95_PATH||undefined});
 try {
 const page=await browser.newPage();
 await page.addScriptTag({path:'src/race.js'});
 const source=fs.readFileSync(process.env.THREE_MODULE,'utf8');
 console.log(browser.version(), await page.evaluate(async source=>{
 const T=await import(URL.createObjectURL(new Blob([source],{type:'text/javascript'})));
 const s=Race.create(0),frames=[];
 for(let i=0;i<180;i++){
   for(let j=0;j<12;j++)Race.step(s,{},1/60);
   frames.push({bend:Race.track(s.d).curve,shift:s.x*5,cars:[0,...s.rivals.map(r=>r.x*5)]});
 }
 const out={};
 for(const mode of ['canvas','three']){
 const el=document.createElement('canvas');el.width=800;el.height=450;
 const ctx=mode==='canvas'?el.getContext('2d'):null;
 const meshes=[], scene=new T.Scene(), camera=new T.PerspectiveCamera(60,800/450,.1,500);
 let renderer;
 if(!ctx){
   if(!el.getContext('webgl')){out.three='unavailable';continue;}
   renderer=new T.WebGLRenderer({canvas:el,context:el.getContext('webgl')});
   camera.position.y=4;
   const road=new T.BoxGeometry(10,.1,4),car=new T.BoxGeometry(2,1,3);
   for(let i=0;i<86;i++){
     const mesh=new T.Mesh(i<80?road:car,new T.MeshBasicMaterial({color:i<80?i%2?0x334455:0x445566:0xff6633}));
     meshes.push(mesh);scene.add(mesh);
   }
 }
 const timings=[];
 for(const frame of frames){
   const start=performance.now();
   if(ctx)ctx.clearRect(0,0,800,450);
   for(let i=0;i<86;i++){
     const isRoad=i<80,z=isRoad?8+(79-i)*4:8+(85-i)*6;
     const x=frame.bend*z*z*.001-frame.shift+(isRoad?0:frame.cars[i-80]);
     if(ctx){
       const scale=390/z;
       ctx.fillStyle=isRoad?i%2?'#334455':'#445566':'#ff6633';
       ctx.fillRect(400+(x-(isRoad?5:1))*scale,225+(isRoad?4:3)*scale,scale*(isRoad?10:2),isRoad?16*scale/z+1:scale);
     }else meshes[i].position.set(x,isRoad?0:.5,-z);
   }
   if(ctx)ctx.getImageData(400,300,1,1);else {renderer.render(scene,camera);renderer.getContext().finish();}
   timings.push(performance.now()-start);
 }
 const sorted=timings.slice(20).sort((a,b)=>a-b);
 out[mode]={p50:sorted[80],p95:sorted[152],calls:renderer?renderer.info.render.calls:86};
 if(renderer)renderer.dispose();
 }
 return out;
 },source));
 }finally{await browser.close()}
})();
