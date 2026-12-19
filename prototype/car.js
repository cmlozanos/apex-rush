// Linear light, before Three applies output encoding and fog. The distant LOD
// keeps the plain vertex-colour path; nearer cars share one program and batch.
function reflections(shader,environment) {
  Object.assign(shader.uniforms,environment);
  const varyings = `varying vec4 vCarSurface;
    varying vec4 vCarView;
    varying float vTread;
  `;
  shader.vertexShader = varyings + 'attribute float gloss;\n' + shader.vertexShader.replace(
    '#include <project_vertex>', `#include <project_vertex>
    vec3 carNormal = inverseTransformDirection(normalMatrix * wheelNormal, viewMatrix);
    vCarSurface = vec4(carNormal, gloss);
    // Contact shade follows the ground, not the rolling tyre. Darken the
    // inboard wheel faces and the recess between each arch and its tyre.
    float height = transformed.y / wheelCentre.y;
    float ao = mix(0.37, 1.0, smoothstep(0.0, 1.45, height));
    float inset = abs(position.x) - wheelCentre.x;
    vTread = inset / (1.0 - wheelCentre.x);
    if (wheel > 0.0) {
      ao *= mix(0.43, 1.0, smoothstep(-0.17, 0.08, inset));
    } else {
      vec2 arch = vec2(height - 1.0, (abs(position.z) - wheelCentre.z) / wheelCentre.y);
      ao *= 1.0 - 0.45 * (1.0 - smoothstep(0.94, 1.34, length(arch)))
        * smoothstep(-0.28, 0.0, inset);
    }
    vCarView = vec4(cameraPosition - (modelMatrix * vec4(transformed, 1.0)).xyz, ao);`);
  shader.fragmentShader = varyings + `uniform vec3 carHigh, carLow, carSun;
  ` + shader.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
    float finish = vCarSurface.w;
    if (finish > 0.0) {
      vec3 V = normalize(vCarView.xyz);
      vec3 N = normalize(vCarSurface.xyz);
      // Panels are double-sided and the original strips use both windings.
      if (dot(N,V) < 0.0) N = -N;
      vec3 R = reflect(-V,N);
      float edge = 1.0 - clamp(dot(N,V), 0.0, 1.0);
      float fresnel = edge * edge * edge * edge * edge;
      float day = smoothstep(0.02, 0.72, dot(carLow, vec3(0.21,0.72,0.07)));
      vec3 ground = vec3(0.022,0.024,0.031) + carLow * 0.075;
      vec3 sky = mix(carLow, carHigh, smoothstep(0.0, 0.91, R.y));
      vec3 env = mix(ground, sky, smoothstep(-0.065,0.075,R.y));
      // Dark roadside below a narrow sky reflection, broken up by azimuth.
      float horizon = R.y - 0.12 - 0.07*R.x*R.z;
      float belt = max(0.0, 1.0 - abs(horizon)*14.0);
      env *= 0.38 + 0.62*smoothstep(-0.09,0.02,horizon);
      env += carLow * (0.85 * belt * belt);
      float sun = clamp(dot(R,carSun),0.0,1.0);
      float broad = pow(sun, 12.0);
      float coat = broad * broad;
      coat *= coat;
      coat *= coat;
      vec3 key = vec3(1.0,0.93,0.81) * (0.16 + day);
      vec3 base = diffuseColor.rgb;
      float light = max(dot(N,carSun),0.0);
      vec3 lit = base * (0.38 + 0.31*N.y + 0.14*carHigh + 0.65*key*light);
      if (finish > 0.7) {
        // Smoked glass: dark interior, bright sky at grazing incidence.
        lit = base * 0.21 + env * (0.13 + 0.77*fresnel) + key * coat*coat;
      } else if (finish > 0.5) {
        lit = base * (0.14 + 0.38*light + env*1.08) + key * (0.26*broad + coat);
      } else if (finish > 0.2) {
        // Tinted metallic base under a colourless, tighter clear coat.
        lit += base * (0.42*env + 0.34*key*broad);
        lit = mix(lit,env,0.085 + 0.55*fresnel) + key*(0.22*coat + 0.92*coat*coat);
      } else {
        // Satin composite catches the horizon; tyre rubber diffuses it.
        vec3 sheen = finish > 0.08 ? sky * 0.32 : env;
        lit += finish * (sheen * (0.15 + 0.79*fresnel) + 0.46*key*broad);
        // Two recessed channels across the road tread without subdividing it.
        if (finish > 0.12) lit *= 0.24 + 0.76*smoothstep(0.035,0.102,abs(abs(vTread)-0.31));
      }
      diffuseColor.rgb = lit * vCarView.w;
    }`);
}

// Each octal digit is a three-pixel row. No canvas, font or texture lifetime.
const glyphs = {
  A:'25755', B:'65656', C:'34443', D:'65556', E:'74647', F:'74644', G:'34553',
  H:'55755', I:'72227', J:'11152', K:'55655', L:'44447', M:'57755', N:'57555',
  O:'25552', P:'65644', Q:'25573', R:'65655', S:'34216', T:'72222', U:'55557',
  V:'55552', W:'55775', X:'55255', Y:'55222', Z:'71247',
  0:'75557', 1:'26227', 2:'71747', 3:'71617', 4:'55711', 5:'74617',
  6:'34757', 7:'71122', 8:'75757', 9:'75713'
};

// Metres, ground at y=0. The two batches use baked facet colours, independent of scene lights.
export function car(T, color, index = 0, level = 1, style = {}) {
  const group = new T.Group();
  const environment = {
    carHigh:{value:new T.Color(0x518bce)}, carLow:{value:new T.Color(0xe1efff)},
    carSun:{value:new T.Vector3(-.48,.76,-.44).normalize()}
  };
  group.userData.setEnvironment = (high,low,sun) => {
    environment.carHigh.value.copy(high);
    environment.carLow.value.copy(low);
    environment.carSun.value.copy(sun);
  };
  const paint = new T.Color(color);
  const pearl = paint.clone().lerp(new T.Color(0xeaffff), 0.29);
  const light = paint.clone().lerp(new T.Color(0xffffff), 0.095);
  const shade = paint.clone().multiplyScalar(0.65);
  const deep = paint.clone().multiplyScalar(0.18);
  const black = 0x080a0d, carbon = 0x24272c, steel = 0x737981, silver = 0xd4d8dd;
  const body = { positions: [], colors: [] };
  const jets = { positions: [], colors: [] };
  const tint = new T.Color();
  const lamps = { positions: [], colors: [], lit: [] };
  const red = new T.Color(0xff1745);
  const brakeStrip = new T.Color(carbon);
  const hot = new T.Color(0xffb39c);

  const gold = 0xffb632;
  const ink = paint.r*.21 + paint.g*.72 + paint.b*.07 > .48 ? black : 0xf4faff;
  const segments = [8,16,24,32,48][level+1];
  const cyan = 0x78faff, glass = 0x132540;
  const normals = [], gloss = [];
  const glazing = new Set([glass,0x416588,0x142440,0x365779,0x203653,0x446583,0x16243e,0x244264,0x29466b]);
  const rubber = 0x202123, sidewall = 0x343436, roadTread = 0x1c1d1f;
  const sums = new WeakMap();
  const ab = new T.Vector3(), ac = new T.Vector3(), origin = new T.Vector3();

  // Only vertices shared by reference within a curved strip blend normals.
  // End caps, trim and lamp panels retain their sharp edges.
  function triangle(target,a,b,c,shine,smooth,lit,mirror = true) {
    ab.fromArray(b).sub(origin.fromArray(a));
    ac.fromArray(c).sub(origin);
    const n = ab.cross(ac);
    if (n.lengthSq() < 1e-14) return;
    n.normalize();
    for (const side of mirror ? [1,-1] : [1]) {
      const face = n.clone();
      face.x *= side;
      for (const point of side === 1 ? [a,b,c] : [a,c,b]) {
        const [x,y,z] = point;
        target.positions.push(side*x,y,z);
        target.colors.push(tint.r,tint.g,tint.b);
        if (target === lamps) lamps.lit.push(lit.r,lit.g,lit.b);
        if (target !== body || level < 0) continue;
        let normal = face;
        if (smooth) {
          let pair = sums.get(point);
          if (!pair) {
            pair = [new T.Vector3(),new T.Vector3()];
            sums.set(point,pair);
          }
          normal = pair[x === 0 || side === 1 ? 0 : 1].add(normal);
        }
        normals.push(normal);
        gloss.push(shine);
      }
    }
  }

  function panel(color, a, b, c, d, target = body, smooth = false) {
    if (color === red || color === brakeStrip) target = lamps;
    const lit = color === brakeStrip ? red : hot;
    tint.set(color);
    // Zero is unlit (lettering, LEDs and the brake range appended later).
    const shine = glazing.has(color) ? .85 :
      color === steel || color === silver || color === gold ? .55 : color.isColor ? .36 :
      color === roadTread ? .13 : color === rubber || color === sidewall ? .095 :
      color === carbon ? .065 : color === black ? .018 : 0;
    triangle(target,a,b,c,shine,smooth,lit);
    if (d) triangle(target,a,c,d,shine,smooth,lit);
  }

  function strip(a, b, colors, smooth = false) {
    colors.forEach((col, i) => panel(col, a[i], a[i+1], b[i+1], b[i], body, smooth));
  }

  // Non-mirrored lettering for the tail plate and the two race-number boards.
  function lettering(text,pixel,point) {
    tint.set(black);
    const half = (text.length*4-1)*pixel/2;
    for (let i=0;i<text.length;i++) {
      const glyph = glyphs[text[i]];
      for (let row=0;row<5;row++) {
        const bits = Number(glyph[row]);
        for (let col=0;col<3;col++) {
          if (!(bits & (4 >> col))) continue;
          const x = (4*i+col)*pixel-half;
          while (bits & (2 >> col)) col++;
          const u = (4*i+col+1)*pixel-half;
          const h = (2.5-row)*pixel;
          const a = point(x,h), c = point(u,h-pixel);
          triangle(body,a,point(u,h),c,0,false,null,false);
          triangle(body,a,c,point(x,h-pixel),0,false,null,false);
        }
      }
    }
  }

  // Pinstripes follow the centre panels rather than crossing the air above them.
  function stripe(a,b) {
    if (!style.stripe) return;
    const edge = (row,x) => {
      const [w,y,z] = row[1];
      const t = x/Math.max(w,.21);
      return [w*t,row[0][1]*(1-t)+y*t+.004,z];
    };
    for (const [x,u,col] of [[.018,.122,ink],[.143,.166,gold]]) {
      panel(col,edge(a,x),edge(a,u),edge(b,u),edge(b,x));
    }
  }

  // Slashed vinyl on both flanks, mapped to the local door profile.
  function decal(rows,side) {
    if (!style.decal) return;
    const at = (z,t) => {
      z = Math.max(rows[0][0][2]+.001,z);
      const i = rows.findIndex(row => row[0][2] >= z);
      const a = rows[i-1][side], b = rows[i][side];
      const c = rows[i-1][side+1], d = rows[i][side+1];
      const f = (z-a[2])/(b[2]-a[2]);
      const point = k => (a[k]*(1-f)+b[k]*f)*(1-t)+(c[k]*(1-f)+d[k]*f)*t;
      return [point(0)+.009,point(1),z];
    };
    for (const [z,w,col] of [[-.74,.48,ink],[-.2,.18,gold],[.05,.1,ink]]) {
      panel(col,at(z,.83),at(z+w,.83),at(z+w+.53,.12),at(z+.53,.12));
    }
  }

  function brisa() {
    // Build the wheel cutouts in the skin itself. The return into the
    // wheel well has its own normals so it cannot soften the painted lip.
    const hull = [];
    function station(z,w,h,f,y=.145,flare=0) {
      const shoulder = f-.064;
      hull.push([[0,h,z],[.48*w,h-.012,z],[.68*w,(h+f)*.5,z],
        [.81*w,f,z],[.91*w,f-.009,z],[.972*w,f-.031,z],[w,shoulder,z],
        [w-.012,shoulder*.73+y*.27,z],[w-.052+flare,shoulder*.22+y*.78,z],
        [w-.035+flare,y+.018,z],[w-.043+flare,y,z],[inside-.04,y,z],[0,.125,z]]);
    }
    function arch(z,w,h,f,slope) {
      const steps = segments/2;
      for (let i=0;i<=steps;i++) {
        const angle = Math.PI*(i/steps-.5);
        const dz = (radius+.045)*Math.sin(angle);
        station(z+dz,w-.04*Math.sin(angle)**2,h+slope*dz,
          f-.06*Math.sin(angle)**2,radius+(radius+.045)*Math.cos(angle),.06);
      }
    }
    station(-2.3,.79,.455,.475);
    station(-2.21,.9,.49,.54);
    station(-2.05,.972,.55,.665);
    station(-1.85,1.005,.616,.797,.145,.046);
    arch(-axle,1.052,.674,.874,.13);
    station(-.99,1.008,.73,.816,.145,.046);
    station(-.76,.986,.753,.826);
    station(-.3,.952,.77,.83);
    station(.18,.948,.784,.841);
    station(.56,.984,.8,.874);
    station(.83,1.025,.81,.909,.145,.02);
    station(.99,1.047,.816,.928,.145,.046);
    arch(axle,1.09,.837,.993,.046);
    station(1.85,1.048,.857,.93,.145,.046);
    station(2.04,1.02,.859,.906);
    station(2.17,.966,.875,.889);
    for (let i=1;i<hull.length;i++) {
      const a=hull[i-1], b=hull[i];
      stripe(a,b);
      strip(a,b,[paint,paint,paint,paint,paint,paint,paint,paint,shade,paint],true);
      strip(a.slice(10),b.slice(10),[black,black]);
    }
    decal(hull,7);
    const nose=hull[0];
    for (let i=1;i<nose.length-1;i++) panel(black,nose[0],nose[i],nose[i+1]);
    panel(carbon,[0,.15,-2.32],[.89,.15,-2.32],[.99,.14,-1.88],[0,.14,-1.88]);
    panel(paint,[0,.456,-2.302],[.79,.475,-2.302],[.77,.32,-2.302],[0,.36,-2.302]);
    panel(glass,[.39,.45,-2.31],[.8,.47,-2.31],[.9,.65,-2.04],[.63,.564,-2.12]);
    panel(0xdfffff,[.42,.46,-2.313],[.8,.48,-2.313],[.86,.555,-2.22],[.76,.503,-2.28]);
    panel(carbon,[.942,.145,-.99],[.971,.218,-.88],[1.06,.268,.98],[1.05,.125,.98]);
    panel(black,[.952,.61,.21],[1.045,.746,.938],[1.037,.31,.91],[.986,.36,.59]);

    // Fastback: crowned roof, continuous glass and widening rear buttresses.
    const canopy = [
      [-1.19,.68,.697,.78,.68],[-.95,.641,.883,.81,.766],
      [-.62,.589,1.108,.822,.795],[-.39,.552,1.235,.816,.806],
      [-.23,.539,1.285,.806,.81],[.06,.531,1.308,.8,.815],
      [.35,.526,1.297,.792,.822],[.56,.52,1.258,.79,.835],
      [.79,.516,1.188,.797,.85],[1.1,.534,1.068,.82,.866],
      [1.42,.562,.938,.845,.882],[1.74,.595,.838,.84,.84]
    ].map(([z,w,h,s,y]) => [[0,h,z],[w*.61,h-.009,z],[w-.045,h-.032,z],
      [w,h-.058,z],[(w+s)*.5+.017,(h+y)*.5-.034,z],[s,y,z]]);
    for (let i=1;i<canopy.length;i++) {
      const a=canopy[i-1], b=canopy[i];
      const top=i<=3 || i>7 ? glass : paint;
      const side=i<=3 || i===7 ? black : i>7 ? paint : glass;
      if (top===paint) stripe(a,b);
      strip(a,b,[top,top,paint],true);
      strip(a.slice(3),b.slice(3),[side,side],true);
    }

    // Roll the deck over a recessed lamp band. Each column follows the
    // same section around the corners, including the lens and its reveal.
    pipeX=.59; pipeY=.294; pipeSize=.122;
    const deck=hull.at(-1);
    let previous;
    for (const point of deck.slice(0,7)) {
      const x=point[0], t=x/.966, wrap=t**4;
      const at=(y,depth,inset=0)=>[x-inset*t,y+.043*t*t,depth-.035*wrap];
      const section=[point,at(.82,2.26),at(.77,2.28),at(.748,2.264),
        at(.725,2.223,.012),at(.68,2.23,.012),at(.646,2.231,.012),
        at(.579,2.22,.012),at(.548,2.274),at(.486,2.286),
        at(.39,2.263,.022),at(.33,2.22,.05),at(.148,2.207,.068)];
      if (previous) {
        strip(previous,section,[paint,paint,shade],true);
        strip(previous.slice(3),section.slice(3),[black,carbon,x<.5 ? brakeStrip : red,black,deep]);
        strip(previous.slice(8),section.slice(8),[paint,paint,shade,carbon],true);
        if (x>.5) panel(0xa40915,previous[6],section[6],at(.615,2.232,.012),
          [previous[6][0],previous[6][1]-.031,previous[6][2]+.001]);
      }
      previous=section;
    }
    const corner=[...previous,...deck.slice(7,11).reverse()];
    for (let i=1;i<corner.length;i++) panel(i>11 ? carbon : paint,
      [.975,.475,2.165],corner[i-1],corner[i]);
    panel(carbon,deck[10],previous.at(-1),[0,.148,2.207],deck[12]);
    panel(black,[0,.15,2.31],[.84,.15,2.27],[.75,.366,2.231],[0,.366,2.246]);
    panel(red,[0,.245,2.29],[.087,.245,2.29],[.072,.214,2.3],[0,.214,2.3]);
    if (level > 0) {
      // Brisa: stalks, sculpted mirror shells and reflective inserts.
      tube([.79,.84,-.53],[1.035,.97,-.45],.024,carbon);
      const pod = (x,h) => [[x,.98-h,-.37],[x,.98-h,-.5],
        [x,.98+h,-.58],[x,1+h,-.41],[x,.98-h,-.37]];
      const inner=pod(1,.053),outer=pod(1.19,.034);
      strip(inner,outer,[carbon,paint,light,glass]);
      panel(shade,...outer.slice(0,4));
      panel(carbon,...inner.slice(0,4));
      for (let i=0;i<2;i++) {
        const y=.586+i*.027;
        panel(steel,[0,y,2.236],[.57,y+.014,2.234],[.57,y+.021,2.234],[0,y+.007,2.236]);
      }
      for (const x of [.132,.31,.78]) {
        panel(carbon,[x,.124,2.335],[x,.152,2.16],[x,.361,2.247],[x,.245,2.335]);
        bar(x,x+.014,.124,.245,2.29,2.335,black,carbon);
      }
    }
    if (style.wing) return;
    // Swept carbon wing, twin pylons and upturned tips.
    // Give the wing supports thickness even from an oblique chase camera.
    const foot=[[.43,.81,1.77],[.5,.81,1.93],[.54,.81,1.93],[.47,.81,1.77],[.43,.81,1.77]];
    const mount=[[.51,1.08,1.94],[.57,1.08,2.04],[.61,1.08,2.04],[.55,1.08,1.94],[.51,1.08,1.94]];
    strip(foot,mount,[black,carbon,black,carbon]);
    strip([[0,1.045,1.91],[.78,1.08,1.79],[1,1.14,1.77]],
          [[0,1.08,2.14],[.78,1.11,2.07],[1,1.17,2.04]],[carbon,paint]);
    panel(black,[0,1.08,2.14],[.78,1.11,2.07],[.78,1.06,2.07],[0,1.03,2.14]);
    panel(light,[1,1.17,1.77],[1,1.21,2.07],[1,1.04,2.09],[1,1.06,1.89]);
  }

  const {axle, half} = Drive.cars[index];
  const raid = index === 12 || index === 13 || (index >= 16 && index <= 18);
  const kart = index === 19;
  const formula = index === 14 || index === 15;
  const radius = kart ? .215 : index === 18 ? .425 : raid ? .47 : index === 8 ? .48 : index === 9 ? .46 : .36;
  const outside = kart ? half+.12 : 1;
  const inside = 2 * half - outside;
  group.userData.axle = axle;
  // Contact patch spans the flat tread, excluding the rounded sidewall.
  group.userData.trackHalf = half;
  let [pipeX,pipeY,pipeSize] = [.51,.335,.17];

  // Closed, bevelled volumes. Each section is [z, half-width, top, floor].
  function shell(rows, colors = [paint,light,shade,deep], end = carbon) {
    const steps = level + 2;
    // Ease into the wheel shoulders without overshooting the footprint.
    const stations = [rows[0]];
    for (let i=1;i<rows.length;i++) {
      const [z,w,h,y] = rows[i-1];
      const [endZ,endW,endH,endY] = rows[i];
      const count = rows.length > 2 && level > 0 ? level+2 : 1;
      for (let j=1;j<count;j++) {
        const t = j/count;
        const ease = t*t*(3-2*t);
        stations.push([z+(endZ-z)*t,w+(endW-w)*ease,h+(endH-h)*ease,y+(endY-y)*t]);
      }
      stations.push(rows[i]);
    }
    const sections = stations.map(([z,w,h,y]) => {
      const row = [[0,h,z]];
      for (let j=0;j<=steps;j++) {
        const angle = Math.PI*.5*j/steps;
        row.push([w*(.72+.28*Math.sin(angle)),h-.018-(h-y)*.29*(1-Math.cos(angle)),z]);
      }
      row.push([w*.965,y+(h-y)*.11,z],[w*.84,y,z],[0,y,z]);
      return row;
    });
    const shoulder = Array.from({length:steps},(_,i) => new T.Color(colors[1])
      .lerp(new T.Color(colors[2]),(i/steps)**2));
    const bands = [colors[0],...shoulder,colors[2],colors[3],black];
    const mainShell = rows[0][0] < -2 && !formula && !raid;
    if (mainShell && index !== 11 && index !== 9) decal(sections,steps+1);
    sections.forEach((row,i) => {
      if (i && style.stripe) stripe(sections[i-1],row);
      if (i) strip(sections[i-1],row,bands,true);
      if (!i || i===sections.length-1) {
        for (let j=1;j<row.length-1;j++) panel(end,row[0],row[j],row[j+1]);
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

  // Arched fairings over the exposed tyre crowns.
  function fairing(z,x,span,base,rise,col) {
    const steps = segments/4;
    const rows = [];
    for (let i=0;i<=steps;i++) {
      const angle = i*Math.PI/steps;
      const v = z-span*Math.cos(angle), h = base+rise*Math.sin(angle);
      const flare = raid && level > 0 ? .055*Math.sin(angle) : 0;
      rows.push([[x,h-.04,v],[1+flare,h,v],[1.05+flare,h-.05,v],[1.05+flare*.6,h-.11,v]]);
    }
    for (let i=1;i<rows.length;i++) strip(rows[i-1],rows[i],[col,light,deep],true);
  }

  function cabin(front,start,stop,back,w,h,base,roof = paint) {
    const steps = level+2;
    const frame = (z,width,y) => {
      const row = [];
      for (let i=0;i<=steps;i++) {
        const t = i/steps;
        row.push([width*.89*t,y-.038*t*t,z]);
      }
      row.push([width,y-.075,z],[w*1.28,base-.07,z]);
      return row;
    };
    const frames = [frame(front,w*1.22,base),frame(start-.12,w*1.04,h-.055),
      frame(start,w,h),frame(stop,w*.96,h-.02),frame(stop+.1,w,h-.062),frame(back,w*1.15,base)];
    const band = (i,col,rail,side) => strip(frames[i],frames[i+1],
      [...Array(steps).fill(col),rail,side],true);
    band(0,0x416588,pearl,0x244264);
    band(1,0x416588,light,glass);
    stripe(frames[2],frames[3]);
    band(2,roof,light,glass);
    band(3,glass,light,glass);
    band(4,glass,shade,paint);
    if (level < 0 || w < .5) return;
    // Swept mirror pods, mounted at the foot of the A-pillars.
    const x = w*1.28, y = base+.09;
    tube([x-.09,y-.06,start],[x+.095,y+.014,start+.074],.021,carbon);
    const edge = (u,k) => [[u,y+.078*k,start+.035],[u,y+.048*k,start-.03],
      [u,y-.026*k,start+.06],[u,y-.02*k,start+.126],[u,y+.056*k,start+.119]];
    const inner = edge(x+.05,.86), outer = edge(x+.236,.59);
    strip(inner,outer,[light,paint,carbon,glass],true);
    panel(carbon,...inner.slice(0,4));
    panel(carbon,inner[0],inner[3],inner[4]);
    panel(shade,...outer.slice(0,4));
    panel(paint,outer[0],outer[3],outer[4]);
    panel(light,inner[0],inner[4],outer[4],outer[0]);
  }

  function wing(w,y,z,base,post,blade = carbon) {
    if (style.wing) return;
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
    for (const z of [-axle,axle]) {
      bar(.18,.85,radius-.07,radius+.04,z-.075,z+.075,black,steel);
      for (const dir of [-1,1]) panel(carbon,[.23,.51,z+dir*.5],[.24,.51,z+dir*.64],
        [.84,radius,z],[.77,radius,z]);
    }
  }

  // Polygonal tubes share the chassis batch. Build a local frame along each link.
  function tube(a,b,r,col) {
    const axis = new T.Vector3().fromArray(b).sub(new T.Vector3().fromArray(a)).normalize();
    const u = new T.Vector3(0,1,0);
    if (Math.abs(axis.y) > .95) u.set(0,0,1);
    u.cross(axis).normalize();
    const v = new T.Vector3().crossVectors(axis,u);
    const steps = Math.max(4,4+level*2);
    const ends = [a,b].map(p => Array.from({length:steps},(_,i) => {
      const t = i*2*Math.PI/steps;
      return new T.Vector3().fromArray(p).addScaledVector(u,r*Math.cos(t))
        .addScaledVector(v,r*Math.sin(t)).toArray();
    }));
    for (let i=0;i<steps;i++) {
      const j = (i+1)%steps;
      panel(i < steps/2 ? col : carbon,ends[0][i],ends[0][j],ends[1][j],ends[1][i],body,true);
    }
  }

  // A half profile revolved from chin to nape. The visor and crown bands
  // replace faces, rather than laying decals over a second helmet shell.
  function driver(z,y,r,accent) {
    const count = level < 0 ? 4 : 8 + 4*level;
    const suit = new T.Color(0x282f48);
    const profile = [[-.98,0],[-.89,.74],[-.49,.97],[-.36,1],[.16,1],
      [.24,.99],[.47,.91],[.74,.71],[.93,.42],[1,0]];
    const rows = Array.from({length:count+1},(_,j) => {
      const t = Math.PI*j/count, front = Math.cos(t);
      return profile.map(([h,w]) => [j===count ? 0 : r*w*Math.sin(t),y+h*r,
        z-r*w*front*(1.09 + (h<-.36 ? .2*Math.max(0,front) : 0))]);
    });
    for (let j=0;j<count;j++) {
      const visor = j < count*.44;
      const band = j < count*.17 || j >= count*.83;
      strip(rows[j],rows[j+1],[black,paint,visor ? black : accent,visor ? glass : paint,
        visor ? steel : accent,accent,band ? paint : silver,band ? paint : silver,paint],true);
    }
    const shoulder = [kart ? .196 : .155,y-r*.97,z+.065];
    const elbow = kart ? [.273,.52,.025] : [.196,y-r*1.27,z-.12];
    const wrist = kart ? [.22,.71,-.35] : [.133,y-r*1.04,z-.255];
    const chest = kart ? [0,.31,.19] : [0,y-r*1.41,z+.04];
    tube(chest,[.055,shoulder[1],shoulder[2]],kart ? .16 : .10,suit);
    tube([0,shoulder[1],shoulder[2]],shoulder,.081,paint);
    if (level < 0) return;
    tube(shoulder,elbow,.069,paint);
    tube(elbow,wrist,.054,suit);
    tube(wrist,[wrist[0]-.022,wrist[1]+.052,wrist[2]-.033],.059,accent);
    tube([r*.96,y-.018,z-.014],[r*1.035,y-.018,z-.014],r*.15,steel);
    if (kart) {
      tube([.12,.29,.21],[.182,.398,-.32],.099,suit);
      tube([.182,.398,-.32],[.207,.22,-.88],.074,paint);
      tube([.207,.22,-.88],[.213,.32,-.966],.067,black);
      tube([.12,.76,.33],[.078,.347,.04],.028,accent);
    }
  }

  function singleSeater(swept) {
    const accent = swept ? 0xffdb31 : 0x33f8ec;
    const nose = swept ? .165 : .105;
    const span = swept ? .69 : .79;
    const height = style.wing ? 1.01 : swept ? .95 : .84;
    [pipeX,pipeY,pipeSize] = [.084,.38,.072];
    shell([[-2.87,nose,.26,.145],[-1.68,.23,.51,.19],[-.73,.33,.63,.1],
      [.31,.36,.67,.09],[1.41,.21,.49,.13],[2.29,.19,.45,.11]]);
    shell([[.19,.18,1.02,.61],[.47,.17,swept ? 1.045 : .94,.55],[1.79,.075,.47,.38]],
      [accent,paint,shade,black],black);
    bar(0,swept ? .71 : .79,.058,.105,-.81,1.32,black,carbon);
    bar(.085,.107,.108,.22,-2.76,-2.56,carbon);
    bar(0,1,.066,.122,-2.88,-2.49,black,paint);
    bar(0,.62,height-.13,height,2.05,2.28,black,style.wing ? gold : paint);
    bar(.075,.11,.39,height,1.99,2.23,carbon);
    led(0,.11,.19,.19,red,2.295);
    const pods = [[-.67,.53,.46],[-.47,span,swept ? .48 : .58],[.18,span-.02,.51],
      [.9,swept ? .4 : .59,.31],[1.38,.28,.18]].map(([z,w,y]) =>
      [[.26,y,z],[w-.09,y+.025,z],[w,y-.05,z],[w-.07,.13,z],[.2,.11,z]]);
    pods.forEach((row,i) => { if (i) strip(pods[i-1],row,[paint,light,shade,carbon],true); });
    panel(black,...pods[0].slice(0,4));
    if (style.decal) {
      for (let i=1;i<4;i++) {
        const edge = (j,t) => {
          const a = pods[j][2], b = pods[j][3];
          return [a[0]+(b[0]-a[0])*t+.012,a[1]+(b[1]-a[1])*t,a[2]];
        };
        panel(i===1 ? gold : ink,edge(i,.14),edge(i,.6),edge(i+1,.72),edge(i+1,.3));
      }
    }
    driver(-.24,.855,.151,accent);
    if (level < 0) return;
    for (const z of [-axle,axle]) {
      for (const dir of [-1,1]) {
        tube([.17,.2,z+dir*.48],[.78,.26,z],.021,carbon);
        tube([.18,.44,z+dir*.41],[.77,.42,z],.019,steel);
      }
      tube([.21,.5,z-.21],[.75,.2,z],.017,accent);
    }
    // Cockpit lip and halo with a central front support.
    bar(0,.268,.57,.685,-.61,.18,carbon,black);
    tube([.24,.686,-.57],[.258,.686,.13],.017,accent);
    tube([.012,.64,-.73],[.012,.89,-.64],.018,carbon);
    const arc = j => [.292*Math.sin(j*Math.PI/12),.89-.053*j/6,-.31-.33*Math.cos(j*Math.PI/12)];
    for (let j=0;j<6;j++) tube(arc(j),arc(j+1),.028,accent);
    tube(arc(6),[.284,.73,.19],.028,accent);
    tube([.28,.62,-.54],[.55,.67,-.48],.015,carbon);
    bar(.51,.64,.64,.704,-.53,-.438,carbon,paint);
    // Stacked flaps, tip fences and a tapered diffuser.
    const flaps = level === 0 ? 2 : 4;
    for (let i=0;i<flaps;i++) {
      const z = -2.84+.35*i/flaps, h = .126+i*.034;
      strip([[.12,h,z],[.65,h+.035,z],[.99,h+.09,z+.09]],
            [[.12,h+.015,z+.075],[.65,h+.06,z+.075],[.99,h+.12,z+.165]],
            [i===0 ? accent : carbon,i%2 ? paint : black]);
    }
    bar(.974,1,.067,.31,-2.85,-2.32,shade,accent);
    bar(.59,.635,height-.31,height+.045,1.89,2.295,swept ? paint : carbon,accent);
    bar(0,.59,height-.265,height-.219,1.91,2.18,shade,accent);
    // Cambered flap meets the endplates, with a dipped centre on the swept car.
    const flap = (x,y,z) => [[x,y-.055,z],[x,y+.023,z],[x,y+.014,z-.1],[x,y-.055,z-.1]];
    const root = flap(0,height-(swept ? .038 : 0),2.29);
    const tip = flap(.61,height,2.27);
    strip(root,tip,[accent,black,carbon]);
    panel(black,root[0],root[3],tip[3],tip[0]);
    led(.49,.58,height-.19,height-.19,brakeStrip,2.298);
    if (style.wing) bar(0,.69,height+.026,height+.076,2.02,2.25,gold,ink);
    for (const x of [.16,.33,.52]) panel(carbon,[x,.09,1.33],[x,.08,2.27],[x,.23,2.27]);
    panel(black,[0,.09,1.32],[.55,.09,1.32],[.59,.24,2.23],[0,.24,2.23]);
    panel(accent,[.28,.62,-.81],[.33,.66,.16],[.33,.61,.16]);
    if (swept) {
      panel(paint,[0,1.036,.43],[.02,.84,1.67],[.02,.45,1.67]);
      panel(accent,[.16,.94,.43],[.022,.84,1.67],[.022,.76,1.67]);
      for (const z of [-.48,.1]) panel(accent,[.7,.14,z],[.69,.4,z+.13],[.69,.14,z+.42]);
    } else {
      bar(.22,.235,.44,.63,-.52,.27,black,accent);
      panel(accent,[.797,.39,-.47],[.778,.37,.18],[.598,.18,.9],[.78,.23,.18]);
      bar(.72,.772,.12,.28,-.75,-.43,carbon,accent);
    }
    if (level>0) for (let j=0;j<5;j++) {
      const z = .18+j*.09;
      panel(carbon,[.34,.55-j*.026,z],[.5,.54-j*.025,z],[.47,.534-j*.025,z+.05]);
    }
  }

  function rallyRaid() {
    const santana = index === 12, ebro = index === 13, ford = index === 16, aston = index === 17;
    // Factory paint stays selectable; the race trim belongs to each body.
    const accent = santana ? 0x008c85 : ebro ? 0xec3264 : ford ? 0xff8326 : aston ? 0xc5fc38 : 0xe32235;
    const trim = santana ? carbon : ebro ? 0x143b76 : ford ? 0xffffff : black;
    const nose = santana ? 1.02 : ebro ? .91 : ford ? 1.08 : aston ? .79 : .93;
    const roof = santana ? 1.81 : ebro ? 1.73 : ford ? 1.76 : aston ? 1.62 : 1.83;
    const door = santana ? .88 : ebro ? .84 : ford ? .89 : aston ? .8 : .85;
    const deck = ebro ? 1.28 : aston ? 1.05 : .88;
    [pipeX,pipeY,pipeSize] = [.39,.61,.085];
    shell([[-2.29,ford || santana ? .88 : .71,nose,.55],[-axle,.64,aston ? .99 : 1.1,.42],
      [-.84,door-.02,1.16,.37],[.82,door-.02,1.13,.37],
      [axle,.62,deck+.06,.46],[2.29,ebro ? .81 : .78,deck,.49]]);
    const [screen,front,back,hatch,width] = santana ? [-1.08,-.48,.58,1.38,.64] :
      ebro ? [-1.23,-.55,1.23,2.12,.63] : ford ? [-1.06,-.5,.49,1.08,.63] :
      aston ? [-.88,-.18,.46,1.85,.56] : [-.89,-.37,.69,.95,.65];
    cabin(screen,front,back,hatch,width,roof,santana ? 1.09 : ebro ? 1.14 : 1.12,ebro ? trim : paint);
    for (const z of [-axle,axle]) {
      fairing(z,.57,aston ? .63 : .59,.77,ford ? .44 : .36,santana || ebro ? trim : paint);
      if (level >= 0) {
        tube([.32,.55,z-.33],[half,.46,z],.038,steel);
        tube([.49,1.04,z],[half,.49,z],.054,accent);
      }
    }
    bar(0,.56,.49,.73,2.22,2.295,black,steel);
    if (santana) {
      // Square utility cab, paired round lamps and an exposed spare rack.
      bar(0,.81,.66,.96,-2.31,-2.28,black,accent);
      ring(.62,.81,.119,0xfff4cd,-2.316);
      bar(.47,.82,.6,.86,2.04,2.28,carbon,accent);
      led(.51,.78,.73,.73,red,2.3);
      if (level >= 0) {
        tube([.57,roof-.06,.56],[.71,.83,2.18],.046,trim);
        bar(0,.48,roof,roof+.09,-.43,-.29,black,steel);
        for (let i=0;i<5;i++) led(.012+i*.094,.086+i*.094,roof+.012,roof+.012,0xffffdb,-.435);
        // Twin spare tyres leaned forward against the rear cage.
        const count = segments/2;
        const tyre = (i,r,d) => {
          const t = 2*Math.PI*i/count;
          return [.38+r*Math.cos(t),1.15+r*.87*Math.sin(t)+d*.5,1.89-r*.5*Math.sin(t)+d*.87];
        };
        const section = i => [tyre(i,.36,-.16),tyre(i,.36,.14),tyre(i,.2,.14),tyre(i,.14,.145)];
        for (let i=0;i<count;i++) {
          strip(section(i),section(i+1),[i%2 ? black : carbon,black,steel]);
          panel(carbon,tyre(i,.14,.145),tyre(i+1,.14,.145),tyre(0,0,.145));
        }
        for (const x of [.33,.69]) panel(accent,[x,.89,2.219],[x+.045,.89,2.219],
          [x+.045,1.55,1.855],[x,1.55,1.855]);
      }
    } else if (ebro) {
      // Enclosed long-roof SUV, wraparound hatch glass and split light bars.
      bar(0,.7,.62,.86,-2.31,-2.28,trim,paint);
      led(.04,.67,.76,.8,0xf3ffff,-2.318);
      bar(.61,.83,.85,1.26,.83,2.27,trim,paint);
      bar(0,.77,1.17,1.39,2.01,2.295,glass,trim);
      bar(0,.83,1.49,1.55,1.69,2.05,trim,accent);
      led(0,.78,1.09,1.09,red,2.3);
      led(.68,.78,.87,1.09,red,2.302);
      if (level >= 0) {
        tube([.8,1.09,.68],[.59,roof-.06,.95],.048,trim);
        bar(.39,.46,roof-.05,roof+.035,-.41,1.25,trim,accent);
        bar(0,.52,.48,.56,-2.32,-2.22,steel,accent);
      }
    } else if (ford) {
      // Blunt grille, hooked lights and diagonal braces over a vented short deck.
      bar(0,.82,.66,1.03,-2.31,-2.27,black,paint);
      led(.51,.8,.94,.94,0xfff6cb,-2.315);
      led(.74,.8,.73,.95,accent,-2.317);
      bar(.55,.89,.69,1.09,1.92,2.29,shade,light);
      led(.59,.84,.98,.98,red,2.299);
      led(.78,.84,.75,.95,red,2.301);
      tube([.56,roof-.05,.53],[.74,1.04,2.14],.059,carbon);
      if (level >= 0) {
        bar(0,.49,.89,1.02,1.14,2.23,carbon,black);
        tube([0,1.04,2.19],[.58,1.44,1.08],.038,accent);
        for (let i=0;i<3;i++) {
          const y = .72+i*.085;
          bar(0,.48,y,y+.024,-2.32,-2.308,steel);
          bar(.04,.46,1.02,1.06,1.36+i*.22,1.46+i*.22,steel,carbon);
        }
      }
    } else if (aston) {
      // Long bonnet, low fastback and a flared tail with a kicked-up lip.
      bar(0,.62,.54,.76,-2.31,-2.28,black,accent);
      led(.38,.69,.65,.71,0xfff6d9,-2.318);
      bar(.51,.87,.81,1.13,1.79,2.29,shade,paint);
      strip([[0,1.11,1.91],[.69,1.15,1.91],[.89,1.12,1.91]],
        [[0,1.19,2.29],[.75,1.24,2.29],[.9,1.19,2.29]],[paint,accent]);
      if (style.wing) {
        bar(.46,.51,1.09,1.44,1.91,2.04,black);
        bar(0,1.04,1.44,1.52,1.84,2.16,carbon,gold);
      }
      led(.04,.84,.91,1.04,red,2.3);
      if (level >= 0) {
        bar(0,.31,.99,1.1,-1.62,-1.15,carbon,paint);
        bar(0,.25,1.025,1.08,-1.63,-1.619,black);
        for (const x of [.12,.27,.53]) bar(x,x+.025,.39,.54,1.87,2.29,carbon);
      }
    } else {
      // Upright cab, snorkel and high-sided pickup bed with a horizontal spare.
      bar(.56,.88,.69,1.17,1.93,2.29,shade,paint);
      bar(.57,.69,1.08,1.18,.84,2.28,shade,light);
      bar(0,.57,.86,1.05,2.17,2.29,shade,paint);
      led(.68,.81,.76,1.05,red,2.299);
      led(.32,.65,.77,.85,0xfff6cd,-2.299);
      if (level >= 0) {
        tube([.83,.94,-.79],[.73,1.89,-.4],.055,black);
        bar(.66,.8,1.85,1.95,-.54,-.32,carbon);
        bar(0,.32,.58,.78,-2.305,-2.28,black,steel);
        bar(0,.56,.87,.98,1.03,2.17,carbon,black);
        const tyre = (t,r,y) => [r*Math.sin(t),y,1.59+r*Math.cos(t)];
        const section = t => [tyre(t,.42,.97),tyre(t,.42,1.19),tyre(t,.24,1.19),tyre(t,.17,1.13),tyre(t,0,1.13)];
        for (let i=0;i<segments/2;i++) strip(section(i*2*Math.PI/segments),section((i+1)*2*Math.PI/segments),[black,carbon,steel,black]);
        bar(.12,.17,1.19,1.22,1.06,2.17,accent);
      }
    }
    if (level < 0) return;
    // Follow the crowned roof between the windscreen and the rear glass.
    const rail = (t,rear) => [width*.89*t*(rear ? .96 : 1),
      roof+.006-.038*t*t-(rear ? .02 : 0),rear ? back : front];
    const band = (x,u,v,w,col) => panel(col,rail(x,false),rail(u,false),rail(w,true),rail(v,true));
    if (aston) band(.45,.54,.75,.84,accent);
    else if (ebro) band(.82,.98,.39,.55,accent);
    else if (ford) {
      band(.45,.72,.45,.72,trim);
      band(.75,.86,.75,.86,accent);
    } else if (santana) band(.61,.96,.61,.96,accent);
    else {
      band(.43,.98,.78,.98,trim);
      band(.43,.65,.43,.75,accent);
    }
    bar(door-.15,door,.49,1.12,-.82,.82,shade,light);
    bar(door-.07,door+.045,.4,.5,-.88,.88,carbon,accent);
    // Contrasting door cuts, clear of both number boards.
    const cut = (z,w,sweep,col) => {
      const x = door+.009;
      panel(col,[x,.51,z],[x,.51,z+w],[x,1.11,z+w+sweep],[x,1.11,z+sweep]);
    };
    const sweep = ebro || aston ? -.27 : .26;
    const start = sweep < 0 ? .37 : .1;
    cut(start,.24,sweep,trim);
    cut(start+.24,aston ? .05 : .14,sweep,accent);
    if (style.decal) cut(start+.402,.045,sweep,gold);
    const number = style.number ?? Drive.cars[index].raid.number;
    panel(0xffffff,[door+.005,.65,-.61],[door+.005,.65,.07],[door+.005,1.04,.07],[door+.005,1.04,-.61]);
    for (const side of [-1,1]) lettering(number,.052,(x,y) => [side*(door+.01),.845+y,-.27-side*x]);
    if (level > 0) {
      bar(door-.11,door+.15,1.17,1.26,-.67,-.55,carbon,light);
      bar(door+.01,door+.14,1.18,1.25,-.548,-.542,silver);
      tube([door-.03,1.1,.15],[aston ? .55 : .64,roof-.045,.15],.032,carbon);
    }
  }

  function juniorKart() {
    [pipeX,pipeY,pipeSize] = [.31,.245,.06];
    // Low floor, wraparound bumpers, side pods and a bucket seat.
    bar(0,.37,.074,.125,-1.17,1.15,carbon,steel);
    bar(.29,.35,.105,.19,-1.4,1.39,paint);
    bar(.31,.53,.11,.17,-.57,.57,steel);
    for (const z of [-axle,axle]) bar(.24,half,.18,.25,z-.036,z+.036,steel);
    shell([[-1.59,.61,.26,.1],[-1.44,.77,.36,.09],[-1.29,.55,.29,.11]]);
    shell([[-1.37,.17,.29,.115],[-.62,.235,.69,.14],[-.52,.21,.61,.14]]);
    if (level <= 0) bar(.38,.79,.095,.385,-.71,.72,shade,paint);
    else {
      // Tuck the pod ends inboard, keeping a flat central face for the vinyl.
      const pod = (z,x,h) => [[.38,h,z],[x-.065,h,z],[x,h-.033,z],[x-.012,.095,z],[.38,.095,z]];
      const pods = [pod(-.71,.755,.338),pod(-.53,.79,.385),pod(.32,.79,.385),pod(.72,.74,.324)];
      for (let i=1;i<pods.length;i++) {
        const a = pods[i-1], b = pods[i];
        strip(a,b,[paint,light,shade,carbon]);
        panel(carbon,a[0],a[4],b[4],b[0]);
      }
      for (const row of [pods[0],pods[3]]) {
        panel(carbon,row[0],row[1],row[2]);
        panel(black,row[0],row[2],row[3],row[4]);
      }
    }
    bar(0,.77,.127,.31,1.29,1.43,carbon,paint);
    led(.45,.69,.2,.2,red,1.435);
    bar(0,.28,.13,.21,-.17,.56,black,carbon);
    strip([[0,.2,.41],[.23,.22,.39],[.28,.36,.12]],
          [[0,.81,.68],[.29,.77,.67],[.32,.66,.48]],[black,carbon]);
    bar(0,.31,.19,.51,.76,1.23,black,steel);
    if (style.wing) bar(0,.76,.31,.39,1.29,1.44,gold,ink);
    if (style.decal) panel(ink,[.795,.14,-.52],[.795,.14,-.25],[.795,.35,.19],[.795,.35,-.08]);
    driver(.316,.939,.207,0xff4836);
    if (level < 0) return;
    tube([.31,.15,.62],[.25,.74,.67],.028,light);
    tube([.03,.16,-.92],[.03,.71,-.35],.024,steel);
    tube([0,.71,-.35],[.22,.71,-.35],.024,silver);
    const rim = t => [.22*Math.sin(t),.71+.15*Math.cos(t),-.35-.15*Math.cos(t)];
    const count = segments/4;
    for (let i=0;i<count;i++) tube(rim(i*Math.PI/count),rim((i+1)*Math.PI/count),.031,black);
    bar(.39,.73,.15,.29,-.725,-.707,carbon);
    bar(.41,.71,.16,.29,.719,.731,black);
    if (level > 0) {
      for (let i=0;i<5;i++) bar(.04,.27,.51,.56,.79+i*.09,.83+i*.09,steel,silver);
      tube([.25,.42,.96],[.31,.245,1.3],.048,steel);
      tube([0,.33,1.39],[.73,.33,1.39],.024,silver);
    }
  }

  if (kart) juniorKart();
  else if (raid) rallyRaid();
  else if (formula) singleSeater(index === 15);
  else if (level === -1 && index !== 11) {
    // Distant silhouettes: no small trim, cabin rails, spokes or individual lenses.
    const open = index === 9;
    const tall = index === 4 || index === 8;
    const w = open ? .49 : .99;
    const deck = tall ? .96 : open ? .62 : .8;
    shell([[-2.3,w*.82,deck*.72,.18],[0,w,deck,.16],[2.29,w*.94,deck,.17]]);
    const roof = tall ? 1.6 : .48;
    const top = [[0,1.32,roof],[w*.62,1.29,roof],[w*.81,deck,roof]];
    const front = [[0,1.3,-.38],[w*.62,1.27,-.38],[w*.81,deck,-.38]];
    strip([[0,deck-.14,-1.4],[w*.7,deck-.14,-1.4],[w*.81,deck-.22,-1.4]],front,[glass,glass]);
    stripe(front,top);
    strip(front,top,[paint,glass]);
    strip(top,[[0,deck,2],[w*.7,deck,2],[w*.81,deck-.1,2]],[glass,shade]);
    led(w*.26,w*.84,deck-.23,deck-.18,red,2.3);
    pipeX = w*.48;
  } else switch (index) {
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
        bar(.59,1.01,.41,.705,z-.74,z+.74,shade,paint);
        fairing(z,.59,.74,.755,.175,paint);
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
      if (!style.wing) bar(0,1,1.06,1.11,1.96,2.19,black,light);
      for (const z of [-axle,axle]) fairing(z,.88,.47,.57,.26,light);
      ring(.7,.59,.134,red); ring(.4,.59,.077,0xff8e2b);
      [pipeX,pipeY,pipeSize] = [.74,.3,.165];
      break;
    case 8: // Titán: lifted chassis, roof rack, spare wheel and skid plate.
      shell([[-2.3,.87,.91,.39],[-.94,.94,1,.36],[2.26,.93,.98,.38]]);
      cabin(-1.03,-.69,1.87,2.25,.69,1.27,.96);
      bar(.49,.56,1.24,1.32,-.62,1.86,black,steel);
      bar(0,1.05,.31,.46,2,2.29,steel,black);
      bar(.71,.85,.51,.91,2.23,2.28,red);
      for (const z of [-axle,axle]) fairing(z,.73,.54,.72,.32,steel);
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
      exposedWheels();
      shell([[-2.3,.35,.52,.28],[-.79,.64,.78,.27],[.82,.64,.72,.26],[2.26,.46,.63,.31]]);
      for (const x of [.43,.49]) {
        panel(x===.43 ? shade : light,[x,.66,-.93],[x,1.31,-.37],[x,1.31,-.23],[x,.66,-.76]);
        panel(paint,[x,1.31,.55],[x,.59,1.95],[x,.59,1.75],[x,1.31,.41]);
      }
      bar(0,.52,1.24,1.32,-.38,.57,black,paint);
      stripe([[0,1.32,-.38],[.52,1.32,-.38]],[[0,1.32,.57],[.52,1.32,.57]]);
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
      exposedWheels();
      shell([[-2.3,.13,.31,.16],[-.76,.28,.63,.18],[.47,.35,.72,.14],[2.26,.22,.54,.15]]);
      bar(0,1.05,.1,.19,-2.3,-1.98,black,light);
      bar(.98,1.05,.1,.34,-2.3,-1.98,shade,paint);
      bar(.3,.74,.15,.53,-.58,1.12,shade,paint);
      bar(0,.25,.63,.72,-.57,.38,black);
      driver(-.14,.902,.169,0x40edff);
      shell([[.16,.2,1.32,.68],[1.67,.08,.66,.55]],[paint,light,shade,black],black);
      wing(.81,1.12,2.26,.47,.14,paint);
      if (!style.wing) bar(0,.73,.86,.93,2.04,2.24,carbon,light);
      led(0,.12,.44,.44);
      if (!style.wing) led(.18,.72,.86,.86,brakeStrip,2.245);
      [pipeX,pipeY,pipeSize] = [.105,.29,.089];
      break;
    default: // 0: Brisa GT
      brisa();
  }

  if (style.decal && (index === 9 || index === 11)) {
    const x = level < 0 ? .5 : index === 9 ? .647 : .745;
    const y = index === 9 ? .43 : .27;
    for (const z of [-.46,-.19,.08]) {
      panel(z < -.2 ? gold : ink,[x,y,z],[x,y,z+.14],[x,y+.24,z+.45],[x,y+.24,z+.31]);
    }
  }
  if (style.wing && !formula && !kart && index !== 17) {
    const post = index === 11 ? .13 : index === 9 || raid ? .34 : .49;
    bar(post,post+.055,.46,1.23,2.04,2.15,carbon);
    strip([[0,1.16,1.95],[.69,1.21,1.89],[1.04,1.29,1.81]],
          [[0,1.21,2.27],[.69,1.24,2.23],[1.04,1.31,2.16]],[black,ink]);
    panel(carbon,[0,1.21,2.27],[.69,1.24,2.23],[.69,1.18,2.23],[0,1.15,2.27]);
    panel(gold,[1.04,1.32,1.81],[1.04,1.32,2.18],[1.04,1.09,2.18],[1.04,1.18,1.92]);
    led(0,.62,1.151,1.18,brakeStrip,2.275);
  }

  // Reuse each radial section at both neighbouring faces, including the seam.
  const wheelStart = body.positions.length/3;
  for (const z of [-axle,axle]) {
    const wheel = (angle,r,x) => [x,radius+r*Math.cos(angle),z+r*Math.sin(angle)];
    const rimPoint = (angle,r,offset) => wheel(angle,r,outside+offset);
    const rings = [];
    const grooves = level >= 1 && !formula && !kart && radius < .4 && index !== 11;
    const bands = level < 0 ? [black] : [rubber,sidewall,rubber,sidewall,style.rims ? gold : steel];
    if (grooves) bands[0] = roadTread;
    for (let i=0;i<segments;i++) {
      const angle = 2*Math.PI*i/segments;
      const row = [wheel(angle,radius,level < 0 ? inside-.05 : inside)];
      if (level >= 0) {
        row.push(rimPoint(angle,radius,0),rimPoint(angle,.96*radius,.026),
          rimPoint(angle,.87*radius,.035),rimPoint(angle,.72*radius,.035),rimPoint(angle,.65*radius,.04));
      } else row.push(rimPoint(angle,radius,.05));
      rings.push(row);
    }
    for (let i=0;i<segments;i++) {
      const a = rings[i], b = rings[(i+1)%segments];
      if (raid && level>0 && i%2===0) {
        const t = i*2*Math.PI/segments;
        const step = Math.PI/segments;
        const pad = j => [wheel(j,radius-.003,.71),wheel(j,radius+.012*Math.abs(Math.sin(j)),.82),wheel(j,radius-.003,.98)];
        strip(pad(t),pad(t+step),[0x303545,0x212737]);
      }
      if (level >= 0 && radius>.4) bands[0] = i%2 ? rubber : sidewall;
      strip(a,b,bands,true);
      if (level >= 1) {
        // A machined rotor behind the spokes, plus a sidewall balance mark.
        // Hidden behind the spokes: half the tyre resolution is sufficient.
        if (i%2===0) {
          const rotor = j => rimPoint(j*2*Math.PI/segments,.55*radius,.042);
          panel(steel,rotor(i),rotor(i+2),rimPoint(0,0,.042));
        }
        if (i===0 || (formula && i<segments/4)) {
          const mark = (j,r) => rimPoint(j*2*Math.PI/segments,r*radius,.036);
          panel(formula ? gold : silver,mark(i,.77),mark(i,.815),mark(i+1,.815),mark(i+1,.77));
        }
      }
      panel(black,a[0],b[0],wheel(0,0,inside));
      panel(style.rims && level < 0 ? gold : index===10 ? steel : black,a.at(-1),b.at(-1),rimPoint(0,0,level < 0 ? .05 : .04));
      if (level >= 1 && i%2===0) {
        const hub = j => rimPoint(j*2*Math.PI/segments,.16*radius,.047);
        panel(i<segments/2 ? silver : steel,hub(i),hub(i+2),rimPoint(0,0,.063));
      }
    }
    if (level >= 0) {
      const spokes = style.rims ? 5 : [8,5,6,10,5,5,7,6,6,5,9,8][index] ?? 8;
      const step = 2*Math.PI/spokes;
      for (let i=0;i<spokes;i++) {
        // Dished spokes rise towards the hub, clear of the rotor.
        const spoke = (t,r) => rimPoint((i+t)*step,r*radius,.043+(.7-r)*.015);
        if (style.rims) {
          panel(gold,spoke(-.13,.09),spoke(.04,.7),spoke(.31,.7),spoke(.16,.09));
          panel(0xffefab,spoke(.16,.09),spoke(.31,.7),spoke(.47,.7));
          continue;
        }
        panel(index===7 ? 0xffc04b : silver,spoke(0,.1),spoke(.24,.7),
          spoke(.43,.7),spoke(.34,.1));
        if (level >= 2) panel(steel,spoke(.34,.1),spoke(.43,.7),spoke(.55,.69));
      }
    }
  }

  const wheelEnd = body.positions.length/3;
  const angles = new T.Vector4(1,0,1,0);
  group.userData.setWheels = (metres, steering) => {
    // Forward is -Z. Match the normal steering angles in Drive.steer.
    const roll = -metres/radius;
    const turn = Math.max(-1,Math.min(1,steering)) * (kart ? .29 : .2);
    angles.set(Math.cos(roll),Math.sin(roll),Math.cos(turn),Math.sin(turn));
  };

  const tail = kart ? 1.44 : 2.3;
  const plate = style.plate;
  if (typeof plate === 'string' && /^[A-Z0-9]{1,6}$/.test(plate)) {
    const y = [.455,.586,.51,.584,.625,.61,.515,.56,.38,.69,.31,.605,.54,.54,.56,.56,.61,.61,.61,.22][index] ?? .455;
    if (formula || index === 11 || index === 9) bar(0,.16,y-.057,y+.057,2.12,2.295,carbon);
    const pixel = .021;
    const half = (plate.length*4-1)*pixel/2;
    const width = half+.032;
    const board = (w,h,z,col) => panel(col,[0,y-h,z],[w,y-h,z],[w,y+h,z],[0,y+h,z]);
    board(width,.082,tail-.004,black);
    board(width-.01,.07,tail-.002,0xffec93);
    lettering(plate,pixel,(x,h) => [x,y+h,tail]);
  }

  if (style.glow) {
    const y = kart ? .065 : raid ? .39 : index === 8 || index === 9 ? .25 : formula ? .055 : .095;
    const w = kart ? .76 : formula ? .56 : index === 11 || index === 9 ? .47 : .94;
    const span = kart ? .7 : .91;
    bar(w-.055,w,y,y+.046,-span,span,0x15fff5,cyan);
    bar(0,w,y,y+.042,tail-.14,tail,0x15fff5,cyan);
    panel(0x036fc1,[0,y,tail],[w,y,tail],[w-.09,y-.05,tail-.03],[0,y-.05,tail-.03]);
  }
  if (style.trail) {
    const start = kart ? 1.31 : 2.11;
    for (const [x,col,end] of [[kart ? .5 : .78,0x00fff2,tail+2.35],[kart ? .65 : .91,0xb84fff,tail+1.83]]) {
      panel(col,[x,.175,start],[x+.085,.175,start],[x+.14,.11,end],null,jets);
      panel(col,[x,.175,start],[x,.24,start],[x+.14,.11,end],null,jets);
    }
  }

  // Twin outlets share one independently switched plume batch.
  function nozzle(i,r,z) {
    return [pipeX+r*Math.cos(i*Math.PI/4),pipeY+r*.82*Math.sin(i*Math.PI/4),tail+z];
  }
  for (let i = 0; i < 8; i++) {
    const lip = j => [nozzle(j,pipeSize,0),nozzle(j,pipeSize*.8,0)];
    const left = lip(i), right = lip(i+1);
    if (level >= 0) {
      strip(left,right,[index===10 ? cyan : i < 4 ? silver : steel]);
      panel(black,left[1],right[1],nozzle(0,0,0));
    }
    const plume = j => [nozzle(j,pipeSize*.78,.001),nozzle(j,pipeSize*.9,.17),
      nozzle(j,style.flame ? .135 : .095,.64),nozzle(j,0,style.flame ? 1.82 : 1.35)];
    const a = plume(i), b = plume(i+1);
    panel(0xf2ffff,a[0],b[0],b[1],a[1],jets);
    panel(style.flame ? 0xffd328 : 0x19eaff,a[1],b[1],b[2],a[2],jets);
    panel(style.flame ? 0xff4212 : 0x235bff,a[2],b[2],a[3],null,jets);
  }

  function mesh(batch) {
    const geometry = new T.BufferGeometry();
    geometry.setAttribute('position',new T.Float32BufferAttribute(batch.positions,3));
    geometry.setAttribute('color',new T.Float32BufferAttribute(batch.colors,3));
    const material = new T.MeshBasicMaterial({ vertexColors:true, side:T.DoubleSide });
    if (batch === body && level >= 0) {
      const count = batch.positions.length/3;
      const vectors = new Float32Array(count*3);
      // Normalized bytes preserve all finish thresholds on WebGL 1.
      const finish = new Uint8Array(count);
      for (let i=0;i<gloss.length;i++) finish[i] = Math.round(gloss[i]*255);
      normals.forEach((n,i) => n.normalize().toArray(vectors,3*i));
      for (let i=normals.length;i<count;i++) vectors[3*i+2] = 1;
      geometry.setAttribute('normal',new T.BufferAttribute(vectors,3));
      geometry.setAttribute('gloss',new T.BufferAttribute(finish,1,true));
    }
    if (batch === body) {
      // One byte per vertex. Mirrored wheels never cross either centre plane.
      const wheels = new Uint8Array(batch.positions.length/3);
      wheels.fill(1,wheelStart,wheelEnd);
      geometry.setAttribute('wheel',new T.BufferAttribute(wheels,1));
      material.customProgramCacheKey = () => level < 0 ? 'wheels' : 'wheels-coat';
      material.onBeforeCompile = shader => {
        shader.uniforms.wheelCentre = { value:new T.Vector3(half,radius,axle) };
        shader.uniforms.wheelAngles = { value:angles };
        shader.vertexShader = `attribute float wheel;
          uniform vec3 wheelCentre;
          uniform vec4 wheelAngles;
          mat2 rotation2D(vec2 cs) { return mat2(cs.x, cs.y, -cs.y, cs.x); }
        ` + shader.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
          vec3 wheelNormal = normal;
          if (wheel > 0.0) {
            vec3 centre = wheelCentre * vec3(sign(position.x), 1.0, sign(position.z));
            transformed -= centre;
            mat2 roll = rotation2D(wheelAngles.xy);
            transformed.yz = roll * transformed.yz;
            wheelNormal.yz = roll * wheelNormal.yz;
            if (centre.z < 0.0) {
              mat2 turn = rotation2D(wheelAngles.zw);
              transformed.xz = turn * transformed.xz;
              wheelNormal.xz = turn * wheelNormal.xz;
            }
            transformed += centre;
          }`);
        if (level >= 0) reflections(shader,environment);
      };
    }
    return new T.Mesh(geometry,material);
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
