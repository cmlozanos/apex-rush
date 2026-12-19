(function () {
  'use strict';

  function offset(d, branch) {
    if (straight || openCourse() || !branch || d <= layout.split || d >= layout.join) return 0;
    return branch * 16 * Math.sin(Math.PI * (d - layout.split) / 400) ** 2;
  }

  // Signed turns per lap, heading amplitude, secondary turns, hill amplitudes and frequencies.
  const tracks = [
    [-3, 0.70, 0, 8, 3, 2, 8],   // Costa
    [5, 0.53, 8, 3, 4, 1, 10],   // Neon City
    [-4, 0.56, 7, 9, 2, 3, 7],   // Red Canyon
    [3, 0.54, 9, 11, 3, 2, 9],   // Frozen Peaks
    [-5, 0.55, 10, 7, 5, 3, 6],  // Volcano Island
    [4, 0.57, 11, 6, 4, 2, 11],  // Jungle Rush
    [-2, 0.58, 6, 10, 4, 2, 7],  // Sky Circuit
    [2, 0.55, 5, 5, 2, 3, 5]     // Galaxy Speedway
  ];
  let variant, track, layout, straight, trackDrag, series, trackSeries;

  function setTrack(index, drag = false, category = '') {
    if (!Number.isInteger(index) || index < 0 || index >= 24) throw new RangeError('Invalid track');
    variant = Math.floor(index / 8);
    const theme = index % 8;
    track = tracks[theme].slice();
    if (variant) track[1] = Math.min(0.59, track[1]);
    // Alternate routes change turn sequence and crest placement, not just scale.
    if (variant === 1) {
      track[0] *= -1;
      track[2] += 2;
      track[4] += 1;
    } else if (variant === 2) {
      track[0] += Math.sign(track[0]);
      track[2] += 3;
      track[6] += 2;
    }
    straight = trackDrag = drag;
    series = trackSeries = category;
    const split = 800 + variant * (150 + 15 * theme);
    const distance = 2400 + variant * (500 + 35 * theme);
    const length = series === 'kart' ? 900 + 120 * variant : circuit() ? Math.round(distance/10)*10 : distance;
    layout = Object.freeze({
      length, laps: circuit() ? 2 : 1,
      first: 400 + variant * (55 + 5 * theme),
      second: 1550 + variant * (340 + 25 * theme),
      split, join: split + 400
    });
  }
  setTrack(0);

  // Differentiate a bounded heading so the integrated road never spirals.
  function circuit() { return series === 'formula' || series === 'kart'; }
  function curve(d) {
    // Opposite half-laps have opposite tangents. Their displacements cancel.
    if (circuit()) {
      const k = 2*Math.PI/layout.length, a = k*d;
      return k * (1 - 1.25*Math.cos(2*a) + (series === 'kart' ? .65 : 1.35)*Math.sin((4+2*variant)*a));
    }
    if (straight) return 0;
    const k = track[0] * Math.PI / (layout.length / 2);
    const k2 = track[2] * Math.PI / (layout.length / 2);
    return track[1] * k * Math.cos(k * d) + 0.12 * k2 * Math.cos(k2 * d);
  }

  function height(d) {
    if (circuit()) {
      const a = 2*Math.PI*d/layout.length;
      return (series === 'kart' ? 1 : 4) * Math.sin(a) * Math.sin((2+variant)*a);
    }
    if (straight) return 0;
    // Sinusoidal crests meet the neighbouring sectors with zero slope.
    const dunes = surface(d) === 'dunas' ? 1.4 * Math.sin(d * Math.PI / 100) ** 2 : 0;
    return dunes + track[3] * Math.sin(d * Math.PI / (layout.length / 2 / track[4])) +
      track[5] * Math.sin(d * Math.PI / (layout.length / 2 / track[6]));
  }

  const terrain = ['arena', 'dunas', 'roca', 'grava'];
  function surface(d, category = series, x = 0) {
    const lateral = Math.abs(x);
    if (category === 'raid') {
      if (lateral >= 24 && terrain[Math.floor(Math.max(0,d)/300)%4] === 'arena') return 'arena profunda';
      if (lateral >= 6.6 && lateral < 11) return 'tierra';
      return terrain[Math.floor(Math.max(0, d) / 300) % 4];
    }
    if (category === 'formula' || category === 'kart') {
      if (lateral >= 10.3) return 'grava';
      if (lateral >= 8.5) return 'hierba';
      if (lateral >= 6.6) return 'escapatoria';
      if (lateral >= 5) return 'piano';
    }
    return 'asfalto';
  }

  function ramp(d, x) {
    if (straight || openCourse() || series === 'street') return 0;
    const start = x > 0 ? layout.first : layout.second;
    if (Math.abs(x) < 1 || Math.abs(x) > 5.5 || d < start || d > start + 30) return 0;
    return (d - start) / 12 * (x > 0 ? 1 : 1 + 0.35 * ((x + 1) / 4.5) ** 2);
  }

  const paces = [46, 47, 48, 49, 54.5];

  const thrust = [0, 1, 1.08, 1.16, 1.24];
  const drain = [0, 0.25, 0.25, 0.33, 0.4];
  const tau = 2 * Math.PI;

  function car(name, color, speed, accel, grip, drift, nitro, strength, jump) {
    return { name, color, speed, accel, grip, drift, nitro, strength, jump };
  }

  const cars = [
    car('Brisa GT', 0x15cdda, 75, 75, 75, 75, 75, 75, 75),
    car('Fuego RS', 0xf44225, 73, 99, 72, 78, 72, 65, 69),
    car('Rayo X', 0xffc400, 100, 66, 69, 60, 70, 58, 65),
    car('Tornado', 0x2855ef, 80, 74, 100, 54, 69, 68, 67),
    car('Avispa', 0xb6ed32, 66, 91, 89, 83, 76, 50, 82),
    car('Pantera', 0x532585, 90, 80, 55, 86, 65, 94, 58),
    car('Tiburón', 0x398cf7, 77, 71, 79, 67, 100, 70, 74),
    car('Dragón', 0xe63374, 76, 73, 65, 100, 83, 71, 77),
    car('Titán', 0x598246, 62, 65, 82, 63, 73, 100, 92),
    car('Volcán', 0xff8124, 65, 84, 72, 90, 74, 82, 100),
    car('Fantasma', 0xd5e9ff, 79, 96, 84, 61, 88, 61, 63),
    car('Cometa', 0xff3070, 95, 78, 97, 46, 60, 45, 50),
    car('400 T1+', 0xd52130, 86, 90, 95, 58, 65, 98, 86),
    car('S800 XRR', 0x2388bf, 87, 84, 89, 82, 76, 92, 94),
    car('Vórtice', 0x2456ff, 100, 94, 91, 42, 82, 49, 40),
    car('Cénit', 0x12ddb0, 94, 96, 100, 38, 85, 53, 43),
    car('Raptor T1+', 0x15398b, 91, 87, 92, 65, 70, 98, 92),
    car('AMR Dreadnought', 0x006b54, 88, 99, 91, 67, 72, 89, 88),
    car('Hilux GR', 0xf5f5f5, 84, 82, 96, 61, 68, 100, 86),
    car('Kart Chispa', 0xffbd22, 62, 96, 93, 84, 65, 48, 41)
  ];

  // Stable garage IDs keep each slot's upgrades, custom paint and saved cup.
  const raidModels = [12, 13, 16, 17, 18];
  function crew(number, make, driver, navigator) {
    return { number, make, driver, navigator };
  }
  cars[12].raid = crew('211', 'Santana', 'Cristina Gutiérrez', 'Marc Solà');
  cars[13].raid = crew('212', 'Ebro', 'Laia Sanz', 'Maurizio Gerini');
  cars[16].raid = crew('225', 'Ford', 'Carlos Sainz', 'Daniel Oliveras');
  cars[17].raid = crew('214', 'Aston Martin', 'Fernando Alonso', 'Marc Coma');
  cars[18].raid = crew('202', 'Toyota', 'Henk Lategan', 'Brett Cummings');
  // The sixth starter shares the Hilux chassis, not the player's identity.
  const miura = crew('204', 'Toyota', 'Akira Miura', 'Armand Monleón');

  const axles = [1.42,1.42,1.42,1.42,1.66,1.42,1.42,1.42,1.56,1.59,1.42,1.63,1.49,1.55,1.79,1.75,1.50,1.54,1.45,1.05];
  cars.forEach((stats, i) => {
    stats.axle = axles[i];
    stats.half = i === 19 ? .68 : i === 18 ? .84 : i >= 16 ? .83 : i >= 14 ? .8175 : i >= 12 ? .83 : i === 8 ? .82 : i === 9 || i === 11 ? .815 : .87;
  });

  const profiles = [
    { name: 'Vega', skill: 0.89, pass: 16, boostAt: 280, lane: -3 },
    { name: 'Nico', skill: 0.76, pass: 10, boostAt: 410, lane: 3 },
    { name: 'Luna', skill: 0.94, pass: 19, boostAt: 550, lane: -2.5 },
    { name: 'Axel', skill: 0.81, pass: 12, boostAt: 180, lane: 2.6 },
    { name: 'Kira', skill: 0.98, pass: 14, boostAt: 680, lane: -3.5 },
    { name: 'Leo', skill: 0.73, pass: 9, boostAt: 350, lane: 3.5 },
    { name: 'Sol', skill: 0.86, pass: 18, boostAt: 460, lane: 2.2 }
  ];

  function level(value, max) {
    if (!Number.isInteger(value) || value < 0 || value > max) throw new RangeError('Invalid level');
    return value;
  }

  const parts = ['engine', 'gear', 'tyres', 'suspension', 'aero', 'turbo', 'tank', 'brakes', 'chassis', 'weight'];

  function create(assisted, model = 0, options = {}) {
    if (!Number.isInteger(model) || !cars[model]) throw new RangeError('Invalid model');
    const { difficulty, count = 5, assistance = assisted ? 3 : 0, tuning = {}, free = false, drag = trackDrag } = options;
    if (difficulty !== undefined) level(difficulty, 9);
    level(count, 5);
    level(assistance, 3);
    const setup = {};
    for (const part of parts) setup[part] = level(tuning[part] ?? 0, 3);
    straight = drag;
    series = options.series ?? trackSeries;
    const pool = series === 'raid' ? raidModels : series === 'formula' ? [14,15] : series === 'kart' ? [19] : null;
    const arcade = !pool && series !== 'dunes';
    return {
      difficulty, assistance, tuning: setup, free, drag, series, arcade,
      assisted, model, d: 0, x: 0, v: 0, yaw: 0, roll: 0, spin: 0, air: 0,
      drift: false, nitro: arcade ? 1 : 0, boost: 0, boostTail: 0, momentum: 0, rank: count + 1, time: 0, finished: false,
      draft: 0, draftTarget: -1, draftRate: 0,
      crash: 0, branch: 0, vertical: 0,
      syncWindow: false, nitroDown: false, brakeDown: false, fullTap: false,
      boostTicks: 0, brakeAge: 1, spinTime: 0, flight: 0, barrel: false,
      rivals: paces.slice(0, count).map((_, i) => {
        const profile = (i + model) % profiles.length;
        const extra = series === 'raid' && i === raidModels.length-1;
        const id = extra ? 18 : pool ? pool[(pool.indexOf(model)+i+1)%pool.length] : (model+i+1)%12;
        const raid = series === 'raid' ? (extra ? miura : cars[id].raid) : null;
        return {
          model: id, raid, profile, name: raid ? raid.driver : profiles[profile].name,
          d: 9 * (i + 1), x: i % 2 ? 3 : -3, v: 0, branch: 0, out: false,
          air: 0, vertical: 0, flight: 0, barrel: false, roll: 0, boost: 0, nitro: arcade ? 1 : 0,
          draftRate: 0, passing: 0, mistake: false, nextBoost: profiles[profile].boostAt
        };
      })
    };
  }

  function clamp(n, min, max) {
    return Math.max(min, Math.min(n, max));
  }

  // Player and rivals use the same speed difference, fading at the junctions.
  function routeSpeed(car) {
    return series === 'street' ? 0 : offset(car.d, car.branch) / 4;
  }

  function advance(car, distance) {
    car.d = Math.max(0, car.d + distance);
    if (!straight && !openCourse() && car.d >= layout.split && car.d < layout.join) {
      if (!car.branch) car.branch = car.x < 0 ? -1 : 1;
    } else car.branch = 0;
  }

  function recharge(s, amount) {
    if (s.arcade && s.nitro < 1) s.nitro = Math.min(1, s.nitro + amount);
  }

  function suspension(s, previous, oldX, dt) {
    const ground = ramp(s.d, s.x);
    const lip = previous <= layout.first + 30 ? layout.first + 30 : layout.second + 30;
    if (!s.flight && previous <= lip && s.d > lip && ramp(lip, s.x) && s.air === ramp(previous, oldX)) {
      s.air = ramp(lip, s.x);
      s.vertical = s.v * s.air / 30 * (1 + (cars[s.model].jump - 75) / 100 + (s.tuning?.suspension ?? 0) * 0.08);
      s.flight = (s.vertical + Math.sqrt(s.vertical ** 2 + 2 * 9.81 * s.air)) / 9.81;
      s.barrel = lip === layout.second + 30;
      if (s.barrel) s.roll = 0;
      dt *= (s.d - lip) / (s.d - previous);
    }
    // Compare the vertical acceleration needed to follow the crest with gravity.
    if (series === 'raid' && !s.flight && !s.air && !ground && s.v > 25 &&
        surface(previous) === 'dunas') {
      const slope = (height(previous+1)-height(previous-1))/2;
      const curvature = height(previous+1)+height(previous-1)-2*height(previous);
      if (curvature*s.v*s.v < -9.81 && slope > 0) {
        s.dune = true;
        s.flight = 1;
        s.vertical = slope * (s.d-previous)/dt;
      }
    }
    if (s.dune) s.air += height(previous)-height(s.d);
    s.air += s.vertical * dt - 4.905 * dt * dt;
    s.vertical -= 9.81 * dt;
    if (s.barrel) {
      s.roll += tau * dt / s.flight;
    }
    if (s.air <= ground) {
      if (s.flight) {
        recharge(s, s.barrel ? 0.8 : 0.5);
        s.flight = 0;
        s.dune = false;
        s.barrel = false;
        s.roll = 0;
      }
      s.air = ground;
      s.vertical = 0;
    }
  }

  function openCourse() { return series === 'raid' || circuit(); }
  function limit() { return series === 'raid' ? 30 : circuit() ? 14 : 5.5; }

  // Relative cruising pace: single-seater, road car, 4x4, buggy; then grip and roughness.
  const soils = {
    asfalto:     [1, 1, 1, 1, 1, 0],
    piano:       [.95, .97, .99, .99, .65, .6],
    escapatoria: [.90, .95, 1, 1, .90, .05],
    hierba:      [.55, .75, .95, .92, .52, .3],
    tierra:      [.45, .70, 1, 1, .86, .25],
    grava:       [.30, .55, .95, .98, .83, .45],
    arena:       [.20, .40, .95, 1, .67, .2],
    dunas:       [.15, .30, .90, .95, .55, .7],
    roca:        [.10, .25, .85, .75, .78, 1]
  };
  // The same material is faster on the packed line than on loose ground.
  const packed = {
    arena:[0,0,1,1,.88,.10], dunas:[0,0,1,1,.76,.32],
    roca:[0,0,1,1,.82,.58], grava:[0,0,1,1,.92,.22]
  };
  const desert = {
    'arena profunda':[0,0,.78,.78,.58,.38],
    tierra:[0,0,.96,.96,.86,.25], arena:[0,0,.89,.89,.67,.2],
    dunas:[0,0,.70,.70,.55,.7], roca:[0,0,.62,.62,.78,1], grava:[0,0,.92,.92,.83,.45]
  };
  const road = { grip: 1, rough: 0, speed: 0, pace: 1, pull: 0, rearSlip: 0 };
  function handling(car) {
    if (!openCourse()) return road;
    const m = car.model, type = m === 14 || m === 15 ? 0 : cars[m].raid ? 2 : 1;
    const yaw = car.yaw || 0, sin = Math.sin(yaw), cos = Math.cos(yaw);
    const {axle, half} = cars[m];
    function tyre(z, x) {
      const d = car.d + z*cos - x*sin, lateral = car.x + z*sin + x*cos;
      const ground = surface(d, series, lateral);
      return series === 'raid' && (type === 2 || type === 3) ?
        (Math.abs(lateral)<6.6 ? packed[ground] : desert[ground]) : (soils[ground] || soils.arena);
    }
    const fl = tyre(axle,-half), fr = tyre(axle,half), rl = tyre(-axle,-half), rr = tyre(-axle,half);
    const front = (fl[type]+fr[type])/2, rear = (rl[type]+rr[type])/2;
    const pace = (front+rear)/2;
    const traction = type === 2 ? .14 + (cars[m].grip-89)*.005 : 0;
    const pull = (fl[type]+rl[type]-fr[type]-rr[type]) * .055;
    const load = type === 0 ? Math.min(1, (car.v/70)**2) * (m === 15 ? .45 : .32) : 0;
    const rough = (fl[5]+fr[5]+rl[5]+rr[5]) * .25 * (type === 2 ? .65 : 1) /
      (1 + (car.tuning?.suspension ?? 0) * .3);
    const grip = ((fl[4]+fr[4])* .32 + (rl[4]+rr[4])* .18 + traction) *
      (1 + load) * (.35 + .65 * front);
    return { grip, rough, pace, pull, rearSlip: Math.max(0,front-rear),
      speed: (type === 0 ? (m === 15 ? 19.5 : 20) : m === 19 ? -20 : (cars[m].speed-75)*.04) - rough*3 };
  }

  function rockX(d, side) {
    if (d < 0 || d > layout.length || d % 10 || surface(d) !== 'roca') return 0;
    return side * (17 + 4 * Math.sin(d*1.37 + side*7));
  }

  function boundary(car, previous) {
    const edge = limit(), side = Math.sign(car.x);
    if (series === 'raid' && Math.abs(car.x) >= 9) {
      const d = Math.round(car.d/10)*10, rock = rockX(d, side);
      const clearance = Math.max(0, Math.abs(car.d-d)-1.7);
      if (rock && Math.hypot(clearance, Math.max(0, Math.abs(car.x-rock)-1)) < 2.5) {
        const away = car.x < rock ? -1 : 1;
        car.x = rock + away * (1 + Math.sqrt(6.25-clearance**2));
        if (!car.onRock) car.v *= .72;
        car.onRock = true;
        car.yaw = 0;
        return;
      }
    }
    car.onRock = false;
    if (Math.abs(car.x) <= edge) return;
    car.x = side * edge;
    if (series === 'raid') return;
    if (Math.abs(previous) < edge && Math.abs(car.yaw) > .12 && car.v > 25) {
      car.crash = .75 - .1 * (car.assistance || 0);
      car.v *= .45 + (cars[car.model].strength - 75)*.005 + (car.tuning?.chassis ?? 0)*.05;
      car.drift = false;
    }
    car.yaw = 0;
  }

  function resistance(car, feel, target, dt) {
    if (car.air || car.v <= target) return;
    car.v -= Math.min(car.v-target, (1-feel.pace)*19*dt);
  }

  // Signed grade along the wheelbase. Extend a ramp's tangent at the lip:
  // sampling the road beyond it would turn the drop into a downhill boost.
  function gravity(car) {
    if (straight || car.flight) return 0;
    const axle = cars[car.model].axle, reach = axle * Math.cos(car.yaw || 0);
    let rise = height(car.d + reach) - height(car.d - reach);
    if (ramp(car.d,car.x)) {
      const foot = car.x > 0 ? layout.first : layout.second;
      rise += 2 * reach * ramp(foot + 30,car.x) / 30;
    }
    return -9.81 * rise / Math.hypot(2 * axle,rise);
  }

  // Adjust equilibrium too, or the speed controller cancels gravity at cruise.
  // 0.55 seconds of grade in arcade/raid; linearized quadratic drag on circuits.
  function hillPace(pace, g, thrust) {
    return pace + g * (circuit() ? pace / (2 * thrust) : .55);
  }

  // Shorter path on the inside of a bend, longer on the outside.
  function travel(car, dt) {
    // Preserve the take-off heading in raid track coordinates. Neither driver
    // can apply tyre forces until the existing suspension detects touchdown.
    if (car.dune) car.x = clamp(car.x + car.v * Math.sin(car.yaw) * dt, -limit(), limit());
    // A tow helps on the straight, without creating a bank of energy.
    if (circuit() && car.draftRate && car.v > 0 && !car.brakeDown && (car.assisted || car.gas || car.profile !== undefined)) {
      car.v += Math.min(.18,car.draftRate) * 9 * dt;
    }
    let scale = openCourse() ? 1 - car.x * curve(car.d) : 1;
    if (series === 'street') {
      const x = offset(car.d,car.branch);
      const lateral = (offset(car.d+1,car.branch)-offset(car.d-1,car.branch))/2;
      scale = Math.hypot(1-(car.x+x)*curve(car.d),lateral);
    }
    car.before = car.d;
    car.wheelMetres = (car.wheelMetres || 0) + Math.max(-car.d*scale, car.v*dt);
    advance(car, car.v * Math.cos(car.yaw || 0) * dt / scale);
  }

  function steer(s, turn, dt, feel) {
    const bend = curve(s.d) * s.v;
    const centering = s.assistance && !turn ? clamp(-s.x * 0.055, -.32, .32) * (s.assistance / 3) : 0;
    const stats = cars[s.model];
    const guide = s.drift && !turn ? bend * 0.34 : 0;
    const target = turn * (series === 'kart' ? .29 : s.drift ? 0.33 + (stats.drift - 75) * 0.003 : 0.2) + centering + guide + feel.pull + turn * feel.rearSlip * .18;
    if (series === 'formula' && !s.assisted && !s.spinTime && s.v > 58 && Math.abs(turn) > .85 &&
        (feel.rearSlip > .18 || feel.pace < .6) && Math.abs(s.yaw) > .15) {
      s.spinTime = .8;
      s.sliding = true;
    }
    s.steering = clamp(turn + centering*4 + 2*stats.axle*curve(s.d)/.2, -1, 1);
    const response = (7 + s.tuning.tyres * 0.6 + (stats.grip - 75) * 0.06) * feel.grip;
    s.yaw += ((target - s.yaw) * response - bend * (1 - s.assistance / 3)) * dt;
    if (!s.barrel) s.roll += ((bend - s.yaw * 3) * 0.16 - s.roll) * 6 * dt;
    if (feel.rough && !s.air) s.roll += feel.rough * Math.sin(s.d * 0.8) * s.v * 0.035 * dt;
    const previous = s.x;
    let shift = Math.sin(s.yaw) * s.v * dt;
    if (series === 'raid' && shift*s.x > 0) shift *= clamp((30-Math.abs(s.x))/5, 0, 1);
    s.x += shift;
    boundary(s, previous);
  }

  function gapTo(a, b) {
    return signedGap(b.d - a.d);
  }

  function signedGap(gap) {
    return circuit() ? gap - Math.round(gap/layout.length)*layout.length : gap;
  }

  function contact(a, b) {
    if (a.done || b.done) return;
    const gap = gapTo(a,b);
    const span = series === 'kart' ? 2.7 : 4.4;
    const before = openCourse() ? signedGap(b.before-a.before) : gap;
    const swept = openCourse() && gap*before < 0 && Math.abs(before)>span && Math.abs(gap-before)<layout.length/2;
    if (Math.abs(gap) >= span && !swept) return;
    const dx = b.x + offset(b.d, b.branch) - a.x - offset(a.d, a.branch);
    const width = series === 'kart' ? 1.4 : 2;
    if (Math.abs(dx) >= width || Math.abs((a.air ?? ramp(a.d, a.x)) - (b.air ?? ramp(b.d, b.x))) > 1.4) return;
    const rear = (swept ? before : gap) >= 0 ? a : b;
    const front = rear === a ? b : a;
    const overlap = width - Math.abs(dx);
    const side = openCourse() && !swept && (Math.abs(gap)<span*.55 || overlap<.32);
    const impact = Math.max(0, rear.v - front.v) * (side ? .08 : 1);
    const rearMass = cars[rear.model].strength + (rear.tuning?.chassis ?? 0) * 6;
    const frontMass = cars[front.model].strength + (front.tuning?.chassis ?? 0) * 6;
    const impulse = 1.3 * impact / (rearMass + frontMass);
    rear.v -= impulse * frontMass;
    front.v += impulse * rearMass;
    const sign = dx < 0 ? -1 : 1;
    const push = sign * overlap;
    if (side) {
      const closing = Math.max(0, sign*(a.v*Math.sin(a.yaw||0)-b.v*Math.sin(b.yaw||0)));
      const deflect = Math.min(.09, closing*.006);
      a.yaw = (a.yaw||0) - sign*deflect;
      b.yaw = (b.yaw||0) + sign*deflect;
    }
    const old = a.x;
    a.x = clamp(old - push / 2, -limit(), limit());
    const other = b.x;
    b.x = clamp(other + push + a.x - old, -limit(), limit());
    a.x = clamp(old - push + b.x - other, -limit(), limit());
    if (impact > 16 && !rear.crash && (openCourse() || rear === a && a.crash === 0)) {
      rear.crash = rear.assisted ? .35 : .6;
      rear.drift = false;
    }
    return true;
  }

  // Decide from visible traffic, never the player's rank or distance to the leader.
  function planRival(s, r) {
    const p = profiles[r.profile];
    const skill = p.skill * (0.55 + s.difficulty * 0.05);
    let ahead = null;
    r.draftRate = 0;
    function observe(other) {
      if (other === r || other.done || other.out || other.branch !== r.branch) return;
      const gap = gapTo(r,other);
      if (gap <= 0 || gap > 35) return;
      if (!r.air && !r.flight) r.draftRate = Math.max(r.draftRate, draftRate(r, other));
      if (!ahead || gap < gapTo(r,ahead)) ahead = other;
    }
    observe(s);
    s.rivals.forEach(observe);
    // Repeatable late corrections: less frequent and shorter for skilled drivers.
    const period = 6 + 6 * skill;
    r.mistake = (s.time + r.profile * 1.3) % period > period - (1 - skill);
    if (r.mistake) {
      r.lane = -p.lane * 0.4;
      r.passing = 0;
    } else if (ahead && gapTo(r,ahead) < p.pass && r.v >= ahead.v - 1) {
      if (!r.passing) r.passing = ahead.x > 0 ? -3 : 3;
      r.lane = r.passing;
    } else {
      r.passing = 0;
      r.lane = ahead && gapTo(r,ahead) > p.pass ? ahead.x : p.lane;
    }
    if (!s.arcade) return;
    // Lift at the driver's chosen pace instead of spending the entire tank at once.
    const attack = 40 + s.difficulty * 1.3 + 5 * p.skill;
    if (r.mistake || r.v >= attack + 4) r.boost = 0;
    if (!r.boost && !r.mistake && r.nitro > 0.3 && r.v > 25 && r.v < attack &&
        (r.d >= r.nextBoost || r.passing)) {
      r.boost = skill > 0.8 ? 2 : 1;
      r.nextBoost = r.d + p.boostAt;
    }
  }

  function aheadOf(a,b) {
    return a.d>b.d || (a.d===b.d && a.finishTime<b.finishTime);
  }

  function opponents(s, dt) {
    const quick = s.difficulty === undefined;
    if (!quick) for (const r of s.rivals) if (!r.out && !r.done) planRival(s, r);
    s.rivals.forEach((r, i) => {
      if (r.out || r.done) return;
      if (r.crash) r.crash = Math.max(0, r.crash-dt);
      const previous = r.d, oldX = r.x;
      if (r.dune) {
        travel(r, dt);
        suspension(r, previous, oldX, dt);
        return;
      }
      const stats = cars[r.model];
      const feel = handling(r);
      const lane = quick ? (i % 2 ? 3 : -3) : r.lane;
      const aim = clamp(lane + curve(r.d + 20) * 95, -limit(), limit());
      const shift = (aim - r.x) * (0.5 + stats.grip / 50) * feel.grip;
      r.yaw = openCourse() ? clamp(shift/Math.max(10,r.v),-.25,.25) + feel.pull : 0;
      r.x += openCourse() ? Math.sin(r.yaw)*r.v*dt : shift*dt;
      r.steering = clamp(shift/12 + 2*stats.axle*curve(r.d)/.2, -1, 1);
      boundary(r, oldX);
      const skill = profiles[r.profile].skill;
      const level = s.difficulty;
      // Pace is chosen from event difficulty and driver skill, never from race position.
      // Karts need a separate baseline because their chassis subtracts 20 m/s.
      let base;
      if (quick) base = paces[i] - (s.assisted ? .35 : 0);
      else if (openCourse()) {
        const pace = series === 'kart' ? 51.3 : series === 'formula' ? 50.1 : 49.95;
        base = pace + (level-6)*.16 - (1-skill)*4;
      } else if (series === 'street') base = 49.2 + (level-3)*.4 + (skill-.8)*4;
      else base = (series === 'cup' ? 41.5 : 40) + level*.94 + (skill-.8)*4;
      const g = gravity(r);
      const pace = (base + feel.speed + (stats.speed - 75) * (quick ? .012 : .035) + routeSpeed(r) - 400 * Math.abs(curve(r.d)) / feel.grip) * feel.pace;
      const accel = quick ? 8.5 + stats.accel / 50 : openCourse() ? 10.5 + level*.22 + (stats.accel-75)*.1 : 7 + level*.33 + stats.accel/50;
      const cruise = hillPace(pace, g, accel * feel.grip);
      if (r.crash) r.yaw *= 1-6*dt;
      else if (r.boost) {
        r.v += (6.3 * feel.grip * (thrust[r.boost] + (stats.nitro - 75) * 0.002) + g) * dt;
      } else {
        r.v += clamp((r.mistake ? cruise * 0.72 : cruise) - r.v, (-12 * feel.grip + g) * dt, (accel * feel.grip + g) * dt);
      }
      resistance(r, feel, cruise, dt);
      travel(r, dt);
      if (circuit() && r.d >= layout.length*layout.laps) {
        r.finishTime = s.time + dt*(layout.length*layout.laps-previous)/(r.d-previous);
        r.d = layout.length*layout.laps;
        r.done = true;
      }
      if (s.free && r.d >= layout.length) {
        r.d %= layout.length;
        r.nextBoost = profiles[r.profile].boostAt;
      }
      suspension(r, previous, oldX, dt);
    });
    let collided = false;
    s.rank = 1;
    s.rivals.forEach((r, i) => {
      if (r.out) return;
      for (let j = 0; j < i; j++) {
        const other = s.rivals[j];
        if (!other.out && contact(r, other)) r.draftRate = other.draftRate = 0;
      }
      if (contact(s, r)) {
        collided = true;
        r.draftRate = 0;
      }
      if (aheadOf(r,s)) s.rank++;
    });
    if (!quick && s.arcade) for (const r of s.rivals) {
      if (r.out) continue;
      if (r.air || r.mistake) r.draftRate = 0;
      if (r.draftRate) {
        if (r.boost) r.v += 6 * r.draftRate / 0.18 * dt;
        r.nitro += r.draftRate * dt;
      } else if (r.boost) {
        r.nitro = Math.max(0, r.nitro - drain[r.boost] * dt);
        if (!r.nitro) r.boost = 0;
      }
    }
    return collided;
  }

  function crossesRamp(s, r, start, side) {
    if (r.d <= start || s.d > start + 30) return false;
    // Clip the wake to the ramp length and project both ends toward its lane.
    const slope = (r.x - s.x) / (r.d - s.d);
    const entry = side * (s.x + slope * Math.max(0, start - s.d));
    const exit = side * (s.x + slope * Math.min(r.d - s.d, start + 30 - s.d));
    return Math.max(entry, exit) >= 1 && Math.min(entry, exit) <= 5.5;
  }

  function draftRate(s, r) {
    if (series === 'raid') return 0;
    const gap = gapTo(s,r);
    if (r.out || r.done || gap < 5 || gap > 35 || s.branch !== r.branch || r.crash || r.air || r.flight) return 0;
    if (!straight && !openCourse() && series !== 'street' && (crossesRamp(s, r, layout.first, 1) || crossesRamp(s, r, layout.second, -1))) return 0;
    // Scale with the slower car; ignore launch creep and reverse travel.
    const speed = clamp((Math.min(s.v, r.v) - 1) / (s.assisted ? 33 : 39), 0, 1);
    const alignment = clamp((2 - Math.abs(s.x - r.x)) / 1.75, 0, 1);
    return (gap < 10 ? 0.18 : gap < 20 ? 0.12 : 0.06) * speed * alignment;
  }

  function updateDraft(s, dt, collided) {
    s.draftRate = 0;
    s.draftTarget = -1;
    if (!collided && !s.finished && !s.crash && !s.air && !s.flight) {
      s.rivals.forEach((r, i) => {
        const rate = draftRate(s, r);
        if (rate > s.draftRate) {
          s.draftRate = rate;
          s.draftTarget = i;
        }
      });
    }
    // Only the visual trail persists after leaving the wake.
    s.draft = s.finished ? 0 : s.draftRate ? s.draftRate / 0.18 : Math.max(0, s.draft - 3 * dt);
  }

  // Resolve the net energy once, after collisions and ramp occlusion are known.
  function updateBoost(s, input, dt) {
    if (s.boost) {
      s.boostTicks++;
      s.boostTail = 1;
    } else {
      s.boostTail *= Math.exp(-3 * dt);
      s.momentum *= Math.exp(-0.25 * dt);
    }
    if (s.draftRate) {
      s.nitro += s.draftRate * dt;
      if (!input.brake && (s.assisted || input.gas)) s.v += 6 * s.draftRate / 0.18 * dt;
    } else if (s.boost) {
      s.nitro -= drain[s.boost] * dt / (1 + s.tuning.tank * 0.1);
      if (s.nitro < 1e-10) {
        s.nitro = 0;
        s.boost = 0;
      }
    }
    s.syncWindow = s.boost === 1 && s.boostTicks >= 30 && s.boostTicks <= 48;
  }

  function controls(s, input, dt) {
    const brakeTap = input.brake && !s.brakeDown;
    const nitroTap = input.nitro && !s.nitroDown;
    if (brakeTap) s.brakeEntry = s.v;
    s.brakeDown = !!input.brake;
    s.gas = !!input.gas;
    s.nitroDown = !!input.nitro;
    if (s.crash > 0) return;

    s.brakeAge += dt;
    if (brakeTap) {
      if (s.arcade && s.brakeAge <= 0.3 && s.v > 17 && !s.spinTime) {
        s.spinTime = 0.8;
        s.brakeAge = 1;
      } else s.brakeAge = 0;
    }
    if (s.spinTime) {
      s.spinTime = Math.max(0, s.spinTime - dt);
      if (s.spinTime < 1e-10) s.spinTime = 0;
      s.spin = s.spinTime ? tau * (1 - s.spinTime / 0.8) : 0;
      if (!s.spinTime) {
        if (!s.sliding) recharge(s, 0.35);
        s.sliding = false;
      }
    }

    if (input.brake || (!s.assisted && (!input.gas || s.v < 0))) s.boost = 0;
    else if (s.arcade && nitroTap && s.nitro > 0) {
      if (!s.boost) {
        // A rolling start carries more momentum than launching from rest.
        s.momentum = 0.75 * clamp(s.v / 40, 0, 1);
        s.boost = 1;
        s.fullTap = s.nitro >= 1;
        s.boostTicks = 0;
      } else if (s.syncWindow) s.boost = 2;
      else if (s.boost === 1 && s.boostTicks <= 18) s.boost = s.fullTap ? 4 : 3;
    }
  }

  function step(s, input, dt) {
    if (s.finished) return;
    const previous = s.d, oldX = s.x;
    const turn = input.steer == null ? Number(!!input.right) - Number(!!input.left) : clamp(input.steer, -1, 1);
    controls(s, input, dt);
    if (s.crash > 0) {
      s.crash = Math.max(0, s.crash - dt);
      if (!openCourse()) s.x *= 1 - 3 * dt;
      s.yaw *= 1 - 6 * dt;
      s.roll *= 1 - 6 * dt;
    } else if (!s.dune) {
      const stats = cars[s.model];
      const bend = Math.abs(curve(s.d));
      const guided = s.assisted && s.assistance > 0 && bend > 0.0023;
      s.drift = s.arcade && !s.spinTime && !!input.brake && (!!turn || guided) && s.v > 17 && s.air === 0;
      if (s.drift) recharge(s, stats.drift / 300 * dt);
      const setup = s.tuning;
      const feel = handling(s);
      const cornerLoss = 400 * bend * (1 + (75 - stats.grip) / 150 - setup.aero * 0.1) / feel.grip;
      const pace = (50 + setup.gear * 1.2 + (stats.speed - 75) * 0.035 - cornerLoss + routeSpeed(s) + feel.speed) * feel.pace;
      let acceleration = (12 + setup.engine + setup.weight * 0.5 + (stats.accel - 75) * 0.1) * feel.grip;
      const g = gravity(s);
      const cruise = hillPace(pace, g, acceleration);
      let target = cruise;
      // With gas held, blend drag back in and ease toward cruise from above.
      if (input.brake || (!s.assisted && !input.gas)) s.momentum = 0;
      const drag = 1 - Math.max(s.boostTail, s.momentum);
      let braking = input.brake ? (24 + 2 * setup.brakes) * feel.grip : drag * clamp((s.v - cruise) * 4, 0, 1.8 + feel.rough * 4);
      if (input.brake) {
        if (s.drift) target = Math.min(34, s.v - 6 * dt);
        else if (s.assisted || s.v > 0 || s.d === 0) target = 0;
        else {
          target = -10;
          braking = 6;
        }
      } else if (!s.assisted && !input.gas) {
        target = 0;
        acceleration = braking = 4;
      }
      // Boost adds thrust, not a target speed. Keep the momentum when it runs out.
      if (s.boost) {
        const power = thrust[s.boost] + setup.turbo * 0.08 + (stats.nitro - 75) * 0.002;
        acceleration = s.v < pace ? 20 + setup.engine + setup.turbo + (stats.accel - 75) * 0.05 : (s.assisted ? 6.8 : 6.3) * power;
        s.v += (acceleration * feel.grip + g) * dt;
      } else {
        // Fade resistance and grade together while the boost impulse tails off.
        const decel = braking - g * (input.brake || target === 0 ? 1 : drag * drag);
        s.v += clamp(target - s.v, -Math.max(0,decel) * dt, (acceleration + g) * dt);
      }
      if (!input.brake) resistance(s, feel, cruise, dt);
      steer(s, turn, dt, feel);
    }
    travel(s, dt);
    if (s.free) s.d %= layout.length;
    else if (s.d >= layout.length*layout.laps) {
      const finish = layout.length*layout.laps;
      s.finishTime = s.time + dt*(finish-previous)/(s.d-previous || 1);
      s.d = finish;
    }
    if (!s.d && s.v < 0) s.v = 0;
    suspension(s, previous, oldX, dt);
    const collided = opponents(s, dt);
    s.finished = s.d === layout.length*layout.laps;
    s.time = circuit() && s.finished ? s.finishTime : s.time + dt;
    updateDraft(s, dt, collided);
    if (s.arcade) updateBoost(s, input, dt);
    if (s.finished || s.crash > 0) {
      s.boostTail = 0;
      s.momentum = 0;
      s.syncWindow = false;
      s.spin = 0;
      s.spinTime = 0;
      s.brakeAge = 1;
      s.boost = 0;
      s.drift = false;
    }
  }

  const Drive = { cars, raidModels, gapTo, aheadOf, handling, rockX, limit, setTrack, surface, course: () => layout, create, step, offset, curve, height, ramp };
  if (typeof window !== 'undefined') window.Drive = Drive;
  if (typeof module !== 'undefined' && module.exports) module.exports = Drive;
})();
