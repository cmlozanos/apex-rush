// Metres, ground at y=0. The two batches use baked facet colours, independent of scene lights.
export function car(T, color, index = 0) {
  const group = new T.Group();
  const paint = new T.Color(color);
  const pearl = paint.clone().lerp(new T.Color(0xeaffff), 0.52);
  const light = paint.clone().lerp(new T.Color(0xffffff), 0.18);
  const shade = paint.clone().multiplyScalar(0.48);
  const deep = paint.clone().multiplyScalar(0.18);
  const black = 0x060914, carbon = 0x182039, steel = 0x526684, silver = 0xc9e5fa;
  const body = { positions: [], colors: [] };
  const jets = { positions: [], colors: [] };
  const tint = new T.Color();
  const lamps = { positions: [], colors: [], lit: [] };
  const red = new T.Color(0xff1745);
  const brakeStrip = new T.Color(carbon);
  const hot = new T.Color(0xffb39c);

  // Build one half and mirror across the spine (double-sided panels).
  function panel(color, a, b, c, d, target = body) {
    // Lamp colours are markers by identity, never by the selected paint value.
    if (color === red || color === brakeStrip) target = lamps;
    const lit = color === brakeStrip ? red : hot;
    tint.set(color);
    for (const side of [1, -1]) {
      for (const [x,y,z] of d ? [a,b,c, a,c,d] : [a,b,c]) {
        target.positions.push(side*x,y,z);
        target.colors.push(tint.r,tint.g,tint.b);
        if (target === lamps) lamps.lit.push(lit.r,lit.g,lit.b);
      }
    }
  }

  function strip(a, b, colors) {
    colors.forEach((col, i) => panel(col, a[i], a[i+1], b[i+1], b[i]));
  }

  function brisa() {
    // Longitudinal stations: z, half width, spine, fender crest, wheel opening.
    const hull = [
      [-2.295,.78,.43,.46,.14], [-2.06,.94,.52,.61,.14],
      [-1.83,.99,.59,.76,.16], [-1.81,1,.6,.78,.43],
      [-1.67,1.02,.64,.82,.67], [-1.43,1.03,.68,.85,.77],
      [-1.17,1.01,.72,.83,.67], [-1.03,.99,.74,.81,.43],
      [-1,.98,.75,.8,.15], [-.34,.92,.77,.81,.14], [.58,.96,.8,.86,.14],
      [.98,1.02,.82,.93,.15], [1,1.03,.82,.94,.44],
      [1.15,1.04,.83,.96,.69], [1.42,1.05,.84,.97,.79],
      [1.69,1.04,.84,.94,.69], [1.84,1.03,.84,.92,.44],
      [1.86,1.02,.84,.91,.16], [2.2,.96,.83,.86,.17]
    ].map(([z,w,h,f,y]) => [
      [0,h,z], [.52*w,h-.012,z], [.8*w,f,z], [.94*w,f-.025,z],
      [w,f-.058,z], [w-.018,y,z], [.72,y,z], [0,.13,z]
    ]);
    for (let i = 1; i < hull.length; i++) {
      strip(hull[i-1], hull[i], [paint,shade,light,pearl,shade,black,black]);
    }
    for (const end of [hull[0], hull.at(-1)]) {
      for (let i = 1; i < end.length-1; i++) panel(black,end[0],end[i],end[i+1]);
    }
    panel(carbon,[0,.15,-2.3],[.92,.15,-2.3],[.97,.14,-1.88],[0,.14,-1.88]);
    panel(paint,[0,.43,-2.3],[.78,.46,-2.3],[.77,.32,-2.3],[0,.36,-2.3]);
    panel(0xdfffff,[.39,.47,-2.29],[.78,.49,-2.29],[.9,.65,-2.02],[.72,.57,-2.17]);
    panel(black,[.96,.61,.2],[1.018,.73,.93],[.99,.26,.92],[.96,.34,.6]);
    panel(light,[.97,.16,-1],[.96,.22,.48],[1.03,.39,.98],[1.04,.14,.98]);

    // Wraparound canopy with a narrow painted roof rail and split rear glass.
    const canopy = [
      [-1.14,.72,.69,.8,.68], [-.34,.55,1.27,.82,.76],
      [-.15,.53,1.32,.83,.77], [.42,.51,1.31,.84,.79],
      [.6,.5,1.26,.83,.8], [1.6,.62,.82,.79,.8]
    ].map(([z,w,h,s,y]) => [[0,h,z],[w-.05,h-.03,z],[w,h-.055,z],[s,y,z]]);
    strip(canopy[0],canopy[1],[0x365779,light,0x203653]);
    strip(canopy[1],canopy[2],[light,pearl,0x446583]);
    strip(canopy[2],canopy[3],[paint,light,0x16243e]);
    strip(canopy[3],canopy[4],[shade,paint,black]);
    strip(canopy[4],canopy[5],[0x142440,light,shade]);
    for (let i = 0; i < 5; i++) {
      const z = .69 + i*.16, h = 1.26 - (z-.6)*.44;
      const w = .43 + i*.018;
      panel(i ? steel : silver,[0,h+.012,z],[w,h-.012,z],[w,h-.03,z+.065],[0,h-.007,z+.065]);
      panel(black,[0,h-.007,z+.065],[w,h-.03,z+.065],[w,h-.06,z+.065],[0,h-.04,z+.065]);
    }

    // Tail fascia, double chevron LEDs, diffuser and central rain light.
    const tail = [
      [[0,.83,2.2],[.76,.86,2.2],[.96,.8,2.2]],
      [[0,.74,2.26],[.75,.78,2.26],[.96,.76,2.23]],
      [[0,.53,2.24],[.69,.54,2.24],[.96,.48,2.22]],
      [[0,.47,2.28],[.7,.48,2.28],[.94,.39,2.26]],
      [[0,.17,2.3],[.64,.17,2.3],[.91,.19,2.27]]
    ];
    strip(tail[0],tail[1],[light,paint]);
    strip(tail[1],tail[2],[black,carbon]);
    strip(tail[2],tail[3],[paint,shade]);
    strip(tail[3],tail[4],[carbon,deep]);
    panel(0xff1344,[.08,.69,2.27],[.93,.75,2.27],[.83,.67,2.27],[.26,.64,2.27],lamps);
    panel(0xff9b99,[.17,.68,2.272],[.9,.735,2.272],[.82,.71,2.272]);
    panel(0xff1841,[.93,.75,2.27],[.89,.57,2.27],[.66,.58,2.27],[.82,.62,2.27],lamps);
    panel(0xff2542,[0,.27,2.3],[.095,.27,2.3],[.07,.22,2.3],[0,.22,2.3],lamps);
    for (const x of [.16,.29,.74,.84]) {
      panel(black,[x,.16,2.3],[x+.052,.16,2.3],[x+.015,.41,2.29]);
    }

    // Swept carbon wing, twin pylons and upturned tips.
    panel(black,[.43,.81,1.77],[.5,.81,1.93],[.57,1.08,2.04],[.51,1.08,1.94]);
    strip([[0,1.045,1.91],[.78,1.08,1.79],[1,1.14,1.77]],
          [[0,1.08,2.14],[.78,1.11,2.07],[1,1.17,2.04]],[carbon,paint]);
    panel(black,[0,1.08,2.14],[.78,1.11,2.07],[.78,1.06,2.07],[0,1.03,2.14]);
    panel(light,[1,1.17,1.77],[1,1.21,2.07],[1,1.04,2.09],[1,1.06,1.89]);
  }

  const cyan = 0x78faff, glass = 0x132540;
  let radius = .36, axle = 1.42, inside = .74;
  let [pipeX,pipeY,pipeSize] = [.51,.335,.17];

  // Closed, bevelled volumes. Each section is [z, half-width, top, floor].
  function shell(rows, colors = [paint,light,shade,deep], end = carbon) {
    const sections = rows.map(([z,w,h,y]) => [
      [0,h,z],[w*.76,h-.018,z],[w,h-(h-y)*.24,z],[w*.94,y,z],[0,y,z]
    ]);
    sections.forEach((row,i) => {
      if (i) strip(sections[i-1],row,colors);
      if (!i || i===sections.length-1) {
        panel(end,row[0],row[1],row[2]);
        panel(end,row[0],row[2],row[3],row[4]);
      }
    });
  }

  function bar(x,u,y,h,z,v,col,top = col) {
    panel(top,[x,h,z],[u,h,z],[u,h,v],[x,h,v]);
    panel(col,[x,y,v],[u,y,v],[u,h,v],[x,h,v]);
    panel(col,[x,y,z],[u,y,z],[u,h,z],[x,h,z]);
    for (const a of [x,u]) if (a) panel(col,[a,y,z],[a,h,z],[a,h,v],[a,y,v]);
    panel(black,[x,y,z],[u,y,z],[u,y,v],[x,y,v]);
  }

  function cabin(front,start,stop,back,w,h,base,roof = paint) {
    const frame = (z,width,y) => [[0,y,z],[width*.89,y-.02,z],[width,y-.065,z],[w*1.28,base-.07,z]];
    const a = frame(front,w*1.22,base), b = frame(start,w,h);
    const c = frame(stop,w*.96,h-.02), d = frame(back,w*1.15,base);
    strip(a,b,[0x416588,pearl,0x244264]);
    strip(b,c,[roof,light,glass]);
    strip(c,d,[glass,shade,paint]);
  }

  function wing(w,y,z,base,post,blade = carbon) {
    bar(post,post+.058,base,y,z-.18,z-.07,black);
    bar(0,w,y-.052,y,z-.32,z,black,blade);
    bar(w-.042,w,y-.15,y+.07,z-.36,z+.025,shade,light);
  }

  function led(x,u,y,h,col = red,z = 2.275) {
    panel(col,[x,y,z],[u,h,z],[u,h+.064,z],[x,y+.064,z]);
  }

  function ring(x,y,r,col,z = 2.274) {
    const point = (i,k) => [x+k*Math.cos(i*Math.PI/6),y+k*Math.sin(i*Math.PI/6),z];
    for (let i=0;i<12;i++) panel(col,point(i,r),point(i+1,r),point(i+1,r*.55),point(i,r*.55));
  }

  function roadster(nose,hood,waist,deck,tailWidth) {
    shell([[-2.295,.83,nose,.14],[-axle,1.03,hood,.15],[0,waist,deck-.05,.14],
      [axle,1.05,deck+.05,.15],[2.26,tailWidth,deck,.16]]);
    led(.47,.78,nose-.19,nose-.15,0xeaffff,-2.3);
    bar(0,.93,.12,.17,-2.3,-2.04,black,steel);
    bar(.85,.98,.13,.21,-.98,.98,deep,light);
    bar(0,tailWidth*.94,.17,.41,2.24,2.29,black,shade);
    for (const x of [.06,.28,.86]) {
      panel(steel,[x,.14,2.3],[x+.04,.14,2.3],[x+.02,.37,2.293]);
    }
    panel(shade,[0,deck,2.264],[tailWidth*.76,deck-.018,2.264],
      [tailWidth*.91,deck-.08,2.264],[0,deck-.095,2.264]);
  }

  // Front and rear wings, suspension links and narrow tub for open wheels.
  function exposedWheels() {
    inside = .63;
    for (const z of [-axle,axle]) {
      bar(.18,.85,radius-.07,radius+.04,z-.075,z+.075,black,steel);
      for (const dir of [-1,1]) panel(carbon,[.23,.51,z+dir*.5],[.24,.51,z+dir*.64],
        [.84,radius,z],[.77,radius,z]);
    }
  }

  switch (index) {
    case 1: // Fuego RS: rear-set cockpit, twin buttresses and ducktail.
      roadster(.56,.8,.85,.86,.98);
      cabin(-.88,-.18,.72,1.58,.57,1.32,.83,black);
      for (const x of [.47,.75]) ring(x,.62,.114,red);
      panel(light,[.48,1.29,.71],[.62,1.24,.75],[.9,.9,2.15],[.72,.91,2.15]);
      shell([[1.94,.94,.88,.83],[2.26,1,.995,.82]],[light,paint,shade,deep],shade);
      [pipeX,pipeY,pipeSize] = [.19,.31,.13];
      break;
    case 2: // Rayo X: arrow nose, fighter canopy, split vertical stabilisers.
      shell([[-2.295,.35,.32,.12],[-1.58,1.05,.78,.12],[-.5,.81,.71,.14],
        [.57,.71,.68,.14],[1.28,1.05,.82,.14],[2.26,.92,.73,.16]]);
      cabin(-1.64,-.45,.08,1.85,.4,1.14,.73,glass);
      panel(paint,[.7,.74,.88],[.94,1.32,2.18],[.94,.59,2.24]);
      panel(pearl,[.7,.74,.88],[.94,1.32,2.18],[.86,1.22,2.12]);
      led(.12,.83,.38,.63); led(.12,.83,.63,.38,red,2.277);
      for (const x of [.39,.58,.78]) bar(x,x+.04,.09,.31,2.04,2.29,black,steel);
      led(.18,.35,.19,.24,cyan,-2.3);
      [pipeX,pipeY,pipeSize] = [.21,.255,.1];
      break;
    case 3: // Tornado: endurance racer, intake scoop, white stripes and high wing.
      roadster(.59,.82,.99,.83,1);
      cabin(-1.24,-.48,.5,1.22,.56,1.18,.8);
      shell([[-.26,.23,1.32,1.16],[.94,.14,1.04,.85]],[silver,steel,black,black],black);
      wing(1.05,1.24,2.22,.79,.46);
      bar(.15,.26,.8,.89,1.22,2.26,silver);
      for (const y of [.51,.65]) led(.36,.91,y,y);
      break;
    case 4: // Avispa: short overhangs, upright glass hatch and roof spoiler.
      axle = 1.66;
      roadster(.74,.85,.97,.85,.91);
      cabin(-1.22,-.69,1.55,2.25,.66,1.32,.85);
      bar(0,.73,1.25,1.31,1.52,1.91,black,paint);
      bar(.68,.81,.49,1.07,1.92,2.27,shade,light);
      bar(.69,.8,.49,1.07,2.26,2.272,red,silver);
      led(.49,.78,.49,.49); led(0,.28,.63,.63,steel);
      [pipeX,pipeY,pipeSize] = [.63,.29,.096];
      break;
    case 5: // Pantera: long bonnet, shaker scoop and triple claw lights.
      roadster(.78,.87,1,.84,1.01);
      cabin(-.52,.06,.91,1.47,.65,1.32,.86);
      shell([[-1.75,.34,1,.82],[-.6,.26,.87,.81]],[carbon,steel,black,black],black);
      bar(0,.96,.82,.91,2.04,2.26,deep,paint);
      for (const x of [.42,.59,.76]) panel(red,[x,.48,2.28],[x+.1,.48,2.28],
        [x+.15,.755,2.28],[x+.05,.755,2.28]);
      [pipeX,pipeY,pipeSize] = [.72,.29,.135];
      break;
    case 6: // Tiburón: low centre tunnel, raised wheel pods and dorsal sail.
      shell([[-2.3,.28,.35,.12],[-.88,.66,.61,.13],[.8,.71,.67,.12],[2.26,.54,.55,.14]]);
      for (const z of [-1.4,1.4]) {
        bar(.59,1.05,.41,.78,z-.74,z+.74,shade,light);
        panel(pearl,[.59,.78,z-.74],[.92,.89,z],[1.05,.78,z+.74],[.59,.78,z+.74]);
      }
      cabin(-1.83,-.77,-.26,1.32,.39,1.08,.62,glass);
      panel(paint,[0,1.04,-.26],[.035,1.32,1.74],[.035,.56,2.18]);
      wing(.96,.94,2.23,.7,.72,light);
      led(.65,.99,.58,.68,red,2.145); led(.63,1,.5,.6,red,2.145);
      [pipeX,pipeY,pipeSize] = [.24,.32,.15];
      break;
    case 7: // Dragón: widebody drift coupé, gold rims and double-deck spoiler.
      roadster(.66,.79,.93,.78,1);
      cabin(-1.04,-.42,.36,1.06,.62,1.28,.77);
      wing(1.05,1.25,2.23,.74,.7);
      bar(0,1,1.06,1.11,1.96,2.19,black,light);
      for (const z of [-axle,axle]) bar(.88,1.05,.71,.81,z-.47,z+.47,deep,light);
      ring(.7,.59,.134,red); ring(.4,.59,.077,0xff8e2b);
      [pipeX,pipeY,pipeSize] = [.74,.3,.165];
      break;
    case 8: // Titán: lifted chassis, roof rack, spare wheel and skid plate.
      radius = .48; axle = 1.56; inside = .64;
      shell([[-2.3,.87,.91,.39],[-.94,.94,1,.36],[2.26,.93,.98,.38]]);
      cabin(-1.03,-.69,1.87,2.25,.69,1.27,.96);
      bar(.49,.56,1.24,1.32,-.62,1.86,black,steel);
      bar(0,1.05,.31,.46,2,2.29,steel,black);
      bar(.71,.85,.51,.91,2.23,2.28,red);
      for (const z of [-axle,axle]) bar(.73,1.05,.91,1.01,z-.51,z+.51,carbon,steel);
      bar(.82,.88,.88,1.2,.42,.52,black);
      // Half a spare tyre, mirrored at the centre of the tailgate.
      for (let i=-6;i<6;i++) {
        const tyre = (j,r,z) => [r*Math.cos(j*Math.PI/12),.8+r*Math.sin(j*Math.PI/12),z];
        const section = j => [tyre(j,.37,2.18),tyre(j,.37,2.29),tyre(j,.21,2.29),tyre(j,.15,2.29)];
        strip(section(i),section(i+1),[carbon,black,steel]);
        panel(carbon,tyre(i,.15,2.29),tyre(i+1,.15,2.29),[0,.8,2.29]);
      }
      bar(0,.84,1.22,1.28,-.74,-.63,black,steel);
      for (const x of [.08,.32,.56]) bar(x,x+.16,1.23,1.3,-.76,-.73,0xffef9b);
      bar(0,.83,.68,.77,-2.3,-2.29,silver);
      [pipeX,pipeY,pipeSize] = [.55,.35,.107];
      break;
    case 9: // Volcán: open tubular roll cage and exposed engine.
      radius = .46; axle = 1.59; exposedWheels();
      shell([[-2.3,.35,.52,.28],[-.79,.64,.78,.27],[.82,.64,.72,.26],[2.26,.46,.63,.31]]);
      for (const x of [.43,.49]) {
        panel(x===.43 ? shade : light,[x,.66,-.93],[x,1.31,-.37],[x,1.31,-.23],[x,.66,-.76]);
        panel(paint,[x,1.31,.55],[x,.59,1.95],[x,.59,1.75],[x,1.31,.41]);
      }
      bar(0,.52,1.24,1.32,-.38,.57,black,paint);
      bar(.44,.51,.62,1.29,.42,.55,paint);
      bar(.11,.39,.66,1.06,.07,.3,carbon,steel);
      for (let i=0;i<4;i++) bar(.05,.36,.59,.81,1.2+i*.2,1.29+i*.2,carbon,steel);
      bar(0,1.05,.42,.5,-2.3,-2.17,black,light);
      ring(.31,.535,.074,red);
      led(0,.21,.53,.53,brakeStrip);
      [pipeX,pipeY,pipeSize] = [.19,.385,.1];
      break;
    case 10: // Fantasma: continuous glass teardrop and luminous rear loop.
      roadster(.48,.74,.94,.76,.96);
      cabin(-1.71,-.34,.19,2.14,.59,1.32,.75,0x29466b);
      led(0,.89,.62,.65); led(.18,.89,.49,.65,red,2.277);
      led(0,.84,.435,.435,cyan);
      panel(cyan,[.95,.26,-.95],[.99,.32,.98],[.99,.36,.98],[.95,.3,-.95]);
      [pipeX,pipeY,pipeSize] = [.4,.29,.1];
      break;
    case 11: // Cometa: single-seat open cockpit, tapered nose and sidepods.
      axle = 1.63; exposedWheels();
      shell([[-2.3,.13,.31,.16],[-.76,.28,.63,.18],[.47,.35,.72,.14],[2.26,.22,.54,.15]]);
      bar(0,1.05,.1,.19,-2.3,-1.98,black,light);
      bar(.98,1.05,.1,.34,-2.3,-1.98,shade,paint);
      bar(.3,.74,.15,.53,-.58,1.12,shade,paint);
      bar(0,.25,.63,.72,-.57,.38,black);
      shell([[-.32,.14,.88,.69],[-.14,.19,.98,.7],[.06,.16,.88,.69]],[silver,pearl,glass,black]);
      shell([[.16,.2,1.32,.68],[1.67,.08,.66,.55]],[paint,light,shade,black],black);
      wing(.81,1.12,2.26,.47,.14,paint);
      bar(0,.73,.86,.93,2.04,2.24,carbon,light);
      led(0,.12,.44,.44);
      led(.18,.72,.86,.86,brakeStrip,2.245);
      [pipeX,pipeY,pipeSize] = [.105,.29,.089];
      break;
    default: // 0: Brisa GT
      brisa();
  }

  // The exposed axles also need inner sidewalls, visible from behind.
  for (const z of [-axle,axle]) {
    const wheel = (i,r,x) => [x,radius+r*Math.cos(i*Math.PI/8),z+r*Math.sin(i*Math.PI/8)];
    const rim = j => [wheel(j,radius,inside),wheel(j,radius,1),wheel(j,.9*radius,1.035),
      wheel(j,.72*radius,1.035),wheel(j,.65*radius,1.04)];
    for (let i = 0; i < 16; i++) {
      const a = rim(i), b = rim(i+1);
      strip(a,b,[i%2 && radius>.4 ? carbon : black,carbon,black,steel]);
      panel(black,a[0],b[0],wheel(0,0,inside));
      panel(index===10 ? steel : black,a[4],b[4],wheel(0,0,1.04));
      if (i%2 === 0) panel(index===7 ? 0xffc04b : silver,wheel(i,.05,1.045),
        wheel(i+.6,.67*radius,1.045),wheel(i+1,.67*radius,1.045),wheel(i+.5,.05,1.045));
    }
  }

  // Twin outlets share one independently switched plume batch.
  function nozzle(i,r,z) {
    return [pipeX+r*Math.cos(i*Math.PI/4),pipeY+r*.82*Math.sin(i*Math.PI/4),z];
  }
  for (let i = 0; i < 8; i++) {
    const lip = j => [nozzle(j,pipeSize,2.3),nozzle(j,pipeSize*.8,2.3)];
    const left = lip(i), right = lip(i+1);
    strip(left,right,[index===10 ? cyan : i < 4 ? silver : steel]);
    panel(black,left[1],right[1],nozzle(0,0,2.3));
    const plume = j => [nozzle(j,pipeSize*.78,2.301),nozzle(j,pipeSize*.9,2.47),
      nozzle(j,.095,2.94),nozzle(j,0,3.65)];
    const a = plume(i), b = plume(i+1);
    panel(0xf2ffff,a[0],b[0],b[1],a[1],jets);
    panel(0x19eaff,a[1],b[1],b[2],a[2],jets);
    panel(0x235bff,a[2],b[2],a[3],null,jets);
  }

  function mesh(batch) {
    const geometry = new T.BufferGeometry();
    geometry.setAttribute('position',new T.Float32BufferAttribute(batch.positions,3));
    geometry.setAttribute('color',new T.Float32BufferAttribute(batch.colors,3));
    return new T.Mesh(geometry,new T.MeshBasicMaterial({ vertexColors:true, side:T.DoubleSide }));
  }
  // Box3 includes invisible children. Attach the trails only while boosting.
  const flames = new T.Group();
  const trails = mesh(jets);
  Object.defineProperty(flames, 'visible', {
    get() { return trails.parent === flames; },
    set(on) {
      if (on && !this.visible) flames.add(trails);
      if (!on && this.visible) flames.remove(trails);
    }
  });
  group.userData.flames = flames;
  // Keep the lights in one contiguous range of the existing body mesh.
  const offset = body.colors.length;
  body.positions.push(...lamps.positions);
  body.colors.push(...lamps.colors);
  const chassis = mesh(body);
  const colors = chassis.geometry.getAttribute('color');
  const off = colors.array.slice(offset);
  const on = new Float32Array(lamps.lit);
  let braking = false;
  group.userData.setBrake = active => {
    if (active === braking) return;
    braking = active;
    colors.array.set(active ? on : off,offset);
    colors.clearUpdateRanges();
    colors.addUpdateRange(offset,off.length);
    colors.needsUpdate = true;
  };
  group.add(chassis,flames);
  return group;
}
