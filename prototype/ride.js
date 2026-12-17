// Fit a support plane through the four tyre patches in road coordinates.
export function support(r,axle,half,heading){
  const sin=Math.sin(heading),cos=Math.cos(heading);
  const {first,second}=Drive.course();
  const ground=Drive.ramp(r.d,r.x);
  const lip=(r.d<=first+30?first:second)+30;
  const approach=r.d<first||(r.d>first+30&&r.d<second);
  function tyre(forward,side){
    const d=r.d+forward*cos-side*sin;
    const lateral=r.x+forward*sin+side*cos;
    // A tyre beside a vertical ramp wall must not tilt the car up that wall.
    const x=Math.sign(r.x)*Math.min(5.5,Math.max(1,Math.abs(lateral)));
    // Extend the launch tangent beyond the lip until the rear axle lifts.
    let ramp=0;
    if(ground)ramp=d>lip?Drive.ramp(lip,x)*(1+(d-lip)/30):Drive.ramp(d,x);
    else if(approach)ramp=Drive.ramp(d,lateral);
    return Drive.height(d)+ramp;
  }
  const fl=tyre(axle,-half),fr=tyre(axle,half),rl=tyre(-axle,-half),rr=tyre(-axle,half);
  const pitch=Math.atan((fl+fr-rl-rr)/(4*axle));
  const bank=Math.atan((fr+rr-fl-rl)/(4*half));
  const lift=(fl+fr+rl+rr)/4-Drive.height(r.d);
  return {pitch,bank,lift};
}

export function suspension(){
  let previous=-1,compression=0,flying=false;
  return (s,ground)=>{
    const dt=Math.min(.15,Math.max(0,s.time-previous));
    if(previous>s.time)compression=0;
    else if(flying&&!s.flight)compression=.045;
    else compression*=Math.exp(-dt*10);
    previous=s.time;flying=!!s.flight;
    return s.flight?s.air:Math.max(ground.lift,s.air)-compression;
  };
}

// Keep the current mesh within a small band around each threshold.
export function detail(distance,profile,previous){
  const scale=[.65,1,1.25,1.5][profile];
  const limits=[120,60,25];
  for(let i=0;i<limits.length;i++){
    const level=i-1;
    if(distance>limits[i]*scale+(previous<=level?-3:3))return Math.min(profile,level);
  }
  return profile;
}
