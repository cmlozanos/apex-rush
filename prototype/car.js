// Metres, ground at y=0. The two batches use baked facet colours, independent of scene lights.
export function car(T, color) {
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

  // Build one half and mirror across the spine (double-sided panels).
  function panel(color, a, b, c, d, target = body) {
    tint.set(color);
    for (const side of [1, -1]) {
      for (const [x,y,z] of d ? [a,b,c, a,c,d] : [a,b,c]) {
        target.positions.push(side*x,y,z);
        target.colors.push(tint.r,tint.g,tint.b);
      }
    }
  }

  function strip(a, b, colors) {
    colors.forEach((col, i) => panel(col, a[i], a[i+1], b[i+1], b[i]));
  }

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
  panel(0xff1344,[.08,.69,2.27],[.93,.75,2.27],[.83,.67,2.27],[.26,.64,2.27]);
  panel(0xff9b99,[.17,.68,2.272],[.9,.735,2.272],[.82,.71,2.272]);
  panel(0xff1841,[.93,.75,2.27],[.89,.57,2.27],[.66,.58,2.27],[.82,.62,2.27]);
  panel(0xff2542,[0,.27,2.3],[.095,.27,2.3],[.07,.22,2.3],[0,.22,2.3]);
  for (const x of [.16,.29,.74,.84]) {
    panel(black,[x,.16,2.3],[x+.052,.16,2.3],[x+.015,.41,2.29]);
  }

  // Swept carbon wing, twin pylons and upturned tips.
  panel(black,[.43,.81,1.77],[.5,.81,1.93],[.57,1.08,2.04],[.51,1.08,1.94]);
  strip([[0,1.045,1.91],[.78,1.08,1.79],[1,1.14,1.77]],
        [[0,1.08,2.14],[.78,1.11,2.07],[1,1.17,2.04]],[carbon,paint]);
  panel(black,[0,1.08,2.14],[.78,1.11,2.07],[.78,1.06,2.07],[0,1.03,2.14]);
  panel(light,[1,1.17,1.77],[1,1.21,2.07],[1,1.04,2.09],[1,1.06,1.89]);

  for (const z of [-1.42,1.42]) {
    const wheel = (i,r,x) => [x,.36+r*Math.cos(i*Math.PI/8),z+r*Math.sin(i*Math.PI/8)];
    for (let i = 0; i < 16; i++) {
      const rim = j => [wheel(j,.36,.74),wheel(j,.36,1),wheel(j,.32,1.035),
        wheel(j,.26,1.035),wheel(j,.235,1.04),wheel(j,0,1.04)];
      strip(rim(i),rim(i+1),[black,carbon,black,steel,black]);
      if (i%2 === 0) panel(silver,wheel(i,.05,1.045),wheel(i+.6,.24,1.045),
        wheel(i+1,.24,1.045),wheel(i+.5,.05,1.045));
    }
  }

  // Octagonal twin exhausts and tapered blue plumes with white-hot cores.
  function nozzle(i,r,z) {
    return [.51+r*Math.cos(i*Math.PI/4),.335+r*.82*Math.sin(i*Math.PI/4),z];
  }
  for (let i = 0; i < 8; i++) {
    const lip = j => [nozzle(j,.17,2.3),nozzle(j,.135,2.3),nozzle(j,0,2.3)];
    strip(lip(i),lip(i+1),[i < 4 ? silver : steel,black]);
    const plume = j => [nozzle(j,.13,2.301),nozzle(j,.15,2.47),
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
  group.add(mesh(body),flames);
  return group;
}
