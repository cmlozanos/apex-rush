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
  let track, layout, straight, trackDrag, series, trackSeries;

  function setTrack(index, drag = false, category = '') {
    if (!Number.isInteger(index) || index < 0 || index >= 24) throw new RangeError('Invalid track');
    const variant = Math.floor(index / 8), theme = index % 8;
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
    layout = Object.freeze({
      length: 2400 + variant * (500 + 35 * theme),
      first: 400 + variant * (55 + 5 * theme),
      second: 1550 + variant * (340 + 25 * theme),
      split, join: split + 400
    });
  }
  setTrack(0);

  // Differentiate a bounded heading so the integrated road never spirals.
  function curve(d) {
    if (straight) return 0;
    const k = track[0] * Math.PI / (layout.length / 2);
    const k2 = track[2] * Math.PI / (layout.length / 2);
    return track[1] * k * Math.cos(k * d) + 0.12 * k2 * Math.cos(k2 * d);
  }

  function height(d) {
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
      if (lateral >= 6.6 && lateral < 11) return 'tierra';
      return terrain[Math.floor(Math.max(0, d) / 300) % 4];
    }
    if (category === 'formula') {
      if (lateral >= 10.3) return 'grava';
      if (lateral >= 8.5) return 'hierba';
      if (lateral >= 6.6) return 'escapatoria';
      if (lateral >= 5) return 'piano';
    }
    return 'asfalto';
  }

  function ramp(d, x) {
    if (straight || series === 'formula') return 0;
    const start = x > 0 ? layout.first : layout.second;
    if (Math.abs(x) < 1 || Math.abs(x) > 5.5 || d < start || d > start + 30) return 0;
    return (d - start) / 12 * (x > 0 ? 1 : 1 + 0.35 * ((x + 1) / 4.5) ** 2);
  }

  const paces = [42, 44, 46, 48, 54];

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
    car('Duna Norte', 0xf6b533, 68, 72, 89, 58, 65, 98, 86),
    car('Zarpa', 0xfe5428, 80, 84, 69, 92, 76, 72, 99),
    car('Vórtice', 0x2456ff, 100, 94, 91, 42, 82, 49, 40),
    car('Cénit', 0x12ddb0, 94, 96, 100, 38, 85, 53, 43)
  ];

  const axles = [1.42,1.42,1.42,1.42,1.66,1.42,1.42,1.42,1.56,1.59,1.42,1.63,1.49,1.55,1.79,1.75];
  cars.forEach((stats, i) => {
    stats.axle = axles[i];
    stats.half = i >= 14 ? .8175 : i >= 12 ? .83 : i === 8 ? .82 : i === 9 || i === 11 ? .815 : .87;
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
    const pool = series === 'raid' ? 12 : series === 'formula' ? 14 : 0;
    return {
      difficulty, assistance, tuning: setup, free, drag, series,
      assisted, model, d: 0, x: 0, v: 0, yaw: 0, roll: 0, spin: 0, air: 0,
      drift: false, nitro: 1, boost: 0, boostTail: 0, momentum: 0, rank: count + 1, time: 0, finished: false,
      draft: 0, draftTarget: -1, draftRate: 0,
      crash: 0, branch: 0, vertical: 0,
      syncWindow: false, nitroDown: false, brakeDown: false, fullTap: false,
      boostTicks: 0, brakeAge: 1, spinTime: 0, flight: 0, barrel: false,
      rivals: paces.slice(0, count).map((_, i) => {
        const profile = (i + model) % profiles.length;
        return {
          model: pool + (model + i + 1) % (pool ? 2 : 12),
          profile, name: profiles[profile].name,
          d: 9 * (i + 1), x: i % 2 ? 3 : -3, v: 0, branch: 0, out: false,
          air: 0, vertical: 0, flight: 0, barrel: false, roll: 0, boost: 0, nitro: 1,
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
    return offset(car.d, car.branch) / 4;
  }

  function advance(car, distance) {
    car.d = Math.max(0, car.d + distance);
    if (!straight && !openCourse() && car.d >= layout.split && car.d < layout.join) {
      if (!car.branch) car.branch = car.x < 0 ? -1 : 1;
    } else car.branch = 0;
  }

  function recharge(s, amount) {
    if (s.nitro < 1) s.nitro = Math.min(1, s.nitro + amount);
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
        surface(previous) === 'dunas' && Math.abs(s.x) > 6.6) {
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

  function openCourse() { return series === 'raid' || series === 'formula'; }
  function limit() { return series === 'raid' ? 30 : series === 'formula' ? 14 : 5.5; }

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
  const road = { grip: 1, rough: 0, speed: 0, pace: 1, pull: 0, rearSlip: 0 };
  function handling(car) {
    if (!openCourse()) return road;
    const m = car.model, type = m >= 14 ? 0 : m === 12 ? 2 : m === 13 ? 3 : 1;
    const yaw = car.yaw || 0, sin = Math.sin(yaw), cos = Math.cos(yaw);
    const {axle, half} = cars[m];
    function tyre(z, x) {
      return soils[surface(car.d + z*cos - x*sin, series, car.x + z*sin + x*cos)];
    }
    const fl = tyre(axle,-half), fr = tyre(axle,half), rl = tyre(-axle,-half), rr = tyre(-axle,half);
    const front = (fl[type]+fr[type])/2, rear = (rl[type]+rr[type])/2;
    const pace = (front+rear)/2;
    const pull = (fl[type]+rl[type]-fr[type]-rr[type]) * .055;
    const load = type === 0 ? Math.min(1, (car.v/70)**2) * (m === 15 ? .45 : .32) : 0;
    const rough = (fl[5]+fr[5]+rl[5]+rr[5]) * .25 * (type === 2 ? .65 : 1) /
      (1 + (car.tuning?.suspension ?? 0) * .3);
    const grip = ((fl[4]+fr[4])* .32 + (rl[4]+rr[4])* .18 + (type === 2 ? .14 : 0)) *
      (1 + load) * (.35 + .65 * front);
    const slope = series === 'raid' ? Math.max(0, height(car.d+1)-height(car.d)) : 0;
    return { grip: grip * (1 - slope*2), rough, pace, pull, rearSlip: Math.max(0,front-rear),
      speed: (type === 0 ? (m === 15 ? 17 : 20) : 0) - slope*25 - rough*3 };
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

  // Shorter path on the inside of a bend, longer on the outside.
  function travel(car, dt) {
    const scale = series === 'raid' ? 1 - car.x * curve(car.d) : 1;
    advance(car, car.v * Math.cos(car.yaw || 0) * dt / scale);
  }

  function steer(s, turn, dt, feel) {
    const bend = curve(s.d) * s.v;
    const centering = s.assistance && !turn ? clamp(-s.x * 0.055, -.32, .32) * (s.assistance / 3) : 0;
    const stats = cars[s.model];
    const guide = s.drift && !turn ? bend * 0.34 : 0;
    const target = turn * (s.drift ? 0.33 + (stats.drift - 75) * 0.003 : 0.2) + centering + guide + feel.pull + turn * feel.rearSlip * .18;
    if (series === 'formula' && !s.assisted && !s.spinTime && s.v > 58 && Math.abs(turn) > .85 &&
        (feel.rearSlip > .18 || feel.pace < .6) && Math.abs(s.yaw) > .15) {
      s.spinTime = .8;
      s.sliding = true;
    }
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

  function contact(a, b) {
    const gap = b.d - a.d;
    if (Math.abs(gap) >= 4.4) return;
    const dx = b.x + offset(b.d, b.branch) - a.x - offset(a.d, a.branch);
    if (Math.abs(dx) >= 2 || Math.abs((a.air ?? ramp(a.d, a.x)) - (b.air ?? ramp(b.d, b.x))) > 1.4) return;
    const rear = gap >= 0 ? a : b;
    const front = rear === a ? b : a;
    const impact = Math.max(0, rear.v - front.v);
    const rearMass = cars[rear.model].strength + (rear.tuning?.chassis ?? 0) * 6;
    const frontMass = cars[front.model].strength + (front.tuning?.chassis ?? 0) * 6;
    const impulse = 1.3 * impact / (rearMass + frontMass);
    rear.v -= impulse * frontMass;
    front.v += impulse * rearMass;
    const push = (dx < 0 ? -1 : 1) * (2 - Math.abs(dx));
    const old = a.x;
    a.x = clamp(old - push / 2, -limit(), limit());
    const other = b.x;
    b.x = clamp(other + push + a.x - old, -limit(), limit());
    a.x = clamp(old - push + b.x - other, -limit(), limit());
    if (impact > 16 && rear === a && a.crash === 0) {
      a.crash = a.assisted ? 0.35 : 0.6;
      a.drift = false;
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
      if (other === r || other.out || other.branch !== r.branch) return;
      const gap = other.d - r.d;
      if (gap <= 0 || gap > 35) return;
      if (!r.air && !r.flight) r.draftRate = Math.max(r.draftRate, draftRate(r, other));
      if (!ahead || other.d < ahead.d) ahead = other;
    }
    observe(s);
    s.rivals.forEach(observe);
    // Repeatable late corrections: less frequent and shorter for skilled drivers.
    const period = 6 + 6 * skill;
    r.mistake = (s.time + r.profile * 1.3) % period > period - (1 - skill);
    if (r.mistake) {
      r.lane = -p.lane * 0.4;
      r.passing = 0;
    } else if (ahead && ahead.d - r.d < p.pass && r.v >= ahead.v - 1) {
      if (!r.passing) r.passing = ahead.x > 0 ? -3 : 3;
      r.lane = r.passing;
    } else {
      r.passing = 0;
      r.lane = ahead && ahead.d - r.d > p.pass ? ahead.x : p.lane;
    }
    // Lift at the driver's chosen pace instead of spending the entire tank at once.
    const feel = handling(r);
    const attack = (feel.speed + 34 + 1.9 * s.difficulty + 5 * p.skill) * feel.pace;
    if (r.mistake || r.v >= attack + 4) r.boost = 0;
    if (!r.boost && !r.mistake && r.nitro > 0.3 && r.v > 25 && r.v < attack &&
        (r.d >= r.nextBoost || r.passing)) {
      r.boost = skill > 0.8 ? 2 : 1;
      r.nextBoost = r.d + p.boostAt;
    }
  }

  function opponents(s, dt) {
    const quick = s.difficulty === undefined;
    if (!quick) for (const r of s.rivals) if (!r.out) planRival(s, r);
    s.rivals.forEach((r, i) => {
      if (r.out) return;
      if (r.crash) r.crash = Math.max(0, r.crash-dt);
      const previous = r.d, oldX = r.x;
      const stats = cars[r.model];
      const feel = handling(r);
      const lane = quick ? (i % 2 ? 3 : -3) : r.lane;
      const aim = clamp(lane + curve(r.d + 20) * 95, -limit(), limit());
      const shift = (aim - r.x) * (0.5 + stats.grip / 50) * feel.grip;
      r.yaw = openCourse() ? clamp(shift/Math.max(10,r.v),-.25,.25) + feel.pull : 0;
      r.x += openCourse() ? Math.sin(r.yaw)*r.v*dt : shift*dt;
      boundary(r, oldX);
      const skill = profiles[r.profile].skill;
      const base = quick ? paces[i] - (s.assisted ? 0.35 : 0) : 32 + 1.6 * s.difficulty + 4 * skill;
      const pace = (base + feel.speed + (stats.speed - 75) * 0.012 + routeSpeed(r) - 400 * Math.abs(curve(r.d)) / feel.grip) * feel.pace;
      const accel = quick ? 8.5 + stats.accel / 50 : 6 + s.difficulty * 0.5 + stats.accel / 50;
      if (r.boost) {
        r.v += 6.3 * feel.grip * (thrust[r.boost] + (stats.nitro - 75) * 0.002) * dt;
      } else {
        r.v += clamp((r.mistake ? pace * 0.72 : pace) - r.v, -12 * feel.grip * dt, accel * feel.grip * dt);
      }
      resistance(r, feel, pace, dt);
      travel(r, dt);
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
      if (r.d > s.d) s.rank++;
    });
    if (!quick) for (const r of s.rivals) {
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
    const gap = r.d - s.d;
    if (r.out || gap < 5 || gap > 35 || s.branch !== r.branch || r.crash || r.air || r.flight) return 0;
    if (!straight && series !== 'formula' && (crossesRamp(s, r, layout.first, 1) || crossesRamp(s, r, layout.second, -1))) return 0;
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
    s.brakeDown = !!input.brake;
    s.nitroDown = !!input.nitro;
    if (s.crash > 0) return;

    s.brakeAge += dt;
    if (brakeTap) {
      if (s.brakeAge <= 0.3 && s.v > 17 && !s.spinTime) {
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
    else if (nitroTap && s.nitro > 0) {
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
    } else {
      const stats = cars[s.model];
      const bend = Math.abs(curve(s.d));
      const guided = s.assisted && s.assistance > 0 && bend > 0.0023;
      s.drift = !s.spinTime && !!input.brake && (!!turn || guided) && s.v > 17 && s.air === 0;
      if (s.drift) recharge(s, stats.drift / 300 * dt);
      const setup = s.tuning;
      const feel = handling(s);
      const cornerLoss = 400 * bend * (1 + (75 - stats.grip) / 150 - setup.aero * 0.1) / feel.grip;
      const cruise = (50 + setup.gear * 1.2 + (stats.speed - 75) * 0.035 - cornerLoss + routeSpeed(s) + feel.speed) * feel.pace;
      let target = cruise;
      let acceleration = (12 + setup.engine + setup.weight * 0.5 + (stats.accel - 75) * 0.1) * feel.grip;
      // With gas held, blend drag back in and ease toward cruise from above.
      if (input.brake || (!s.assisted && !input.gas)) s.momentum = 0;
      const drag = 1 - Math.max(s.boostTail, s.momentum);
      let braking = input.brake ? (24 + 2 * setup.brakes) * feel.grip : drag * clamp((s.v - cruise) * 4, 0, 1.8 + feel.rough * 4);
      if (input.brake && !s.spinTime) {
        if (s.drift) target = s.assisted ? 34 : Math.min(34, s.v - 6 * dt);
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
        acceleration = s.v < cruise ? 20 + setup.engine + setup.turbo + (stats.accel - 75) * 0.05 : (s.assisted ? 6.8 : 6.3) * power;
        s.v += acceleration * feel.grip * dt;
      } else {
        s.v += clamp(target - s.v, -braking * dt, acceleration * dt);
      }
      if (!input.brake) resistance(s, feel, cruise, dt);
      steer(s, turn, dt, feel);
    }
    travel(s, dt);
    if (s.free) s.d %= layout.length;
    else s.d = Math.min(layout.length, s.d);
    if (!s.d && s.v < 0) s.v = 0;
    suspension(s, previous, oldX, dt);
    const collided = opponents(s, dt);
    s.time += dt;
    s.finished = s.d === layout.length;
    updateDraft(s, dt, collided);
    updateBoost(s, input, dt);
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

  const Drive = { cars, handling, rockX, limit, setTrack, surface, course: () => layout, create, step, offset, curve, height, ramp };
  if (typeof window !== 'undefined') window.Drive = Drive;
  if (typeof module !== 'undefined' && module.exports) module.exports = Drive;
})();
