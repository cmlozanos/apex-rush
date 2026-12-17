// Only visual detail and pixel budget change. Manual selections last for this session.
export function quality(resize){
  const budgets=[320000,576000,921600,1440000];
  let level=1,fast=0,automatic=true;
  function select(value){
    automatic=value==='auto';
    level=automatic?1:Number(value);
    reset();resize();
  }
  const samples=[];
  function reset(){samples.length=0;fast=0;}
  function frame(ms){
    if(!automatic||ms<=0)return;
    samples.push(ms);
    if(samples.length<60)return;
    const p95=samples.sort((a,b)=>a-b)[56];
    samples.length=0;
    fast=p95<22?fast+1:0;
    if(p95>38&&level>0){level--;reset();resize();}
    else if(fast>=2&&level<budgets.length-1){level++;reset();resize();}
  }
  function scale(w,h){
    return Math.min(devicePixelRatio,Math.sqrt(budgets[level]/(w*h)),1920/Math.max(w,h));
  }
  return {frame,scale,reset,select,get level(){return level;}};
}
