(function () {
  'use strict';

  function offset(d, branch) {
    if (!branch || d <= 800 || d >= 1200) return 0;
    return branch * 16 * Math.sin(Math.PI * (d - 800) / 400) ** 2;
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
  let track = tracks[0];

  function setTrack(index) {
    if (!Number.isInteger(index) || !tracks[index]) throw new RangeError('Invalid track');
    track = tracks[index];
  }

  // Differentiate a bounded heading so the integrated road never spirals.
  function curve(d) {
    const k = track[0] * Math.PI / 1200;
    const k2 = track[2] * Math.PI / 1200;
    return track[1] * k * Math.cos(k * d) + 0.12 * k2 * Math.cos(k2 * d);
  }

  function height(d) {
    return track[3] * Math.sin(d * Math.PI / (1200 / track[4])) +
      track[5] * Math.sin(d * Math.PI / (1200 / track[6]));
  }

  function ramp(d, x) {
    if (x >= 1 && x <= 5.5 && d >= 400 && d <= 430) return (d - 400) / 12;
    if (x >= -5.5 && x <= -1 && d >= 1550 && d <= 1580) return (d - 1550) / 12 * (1 + 0.35 * ((x + 1) / 4.5) ** 2);
    return 0;
  }

  const finish = 2400;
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
    car('Cometa', 0xff3070, 95, 78, 97, 46, 60, 45, 50)
  ];

  function create(assisted, model = 0) {
    if (!Number.isInteger(model) || !cars[model]) throw new RangeError('Invalid model');
    return {
      assisted, model, d: 0, x: 0, v: 0, yaw: 0, roll: 0, spin: 0, air: 0,
      drift: false, nitro: 1, boost: 0, boostTail: 0, momentum: 0, rank: 6, time: 0, finished: false,
      draft: 0, draftTarget: -1, draftRate: 0,
      crash: 0, branch: 0, vertical: 0,
      syncWindow: false, nitroDown: false, brakeDown: false, fullTap: false,
      boostTicks: 0, brakeAge: 1, spinTime: 0, flight: 0, barrel: false,
      rivals: paces.map((_, i) => ({
        model: (model + i + 1) % cars.length,
        d: 9 * (i + 1), x: i % 2 ? 3 : -3, v: 0, branch: 0
      }))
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
    if (car.d >= 800 && car.d < 1200) {
      if (!car.branch) car.branch = car.x < 0 ? -1 : 1;
    } else car.branch = 0;
  }

  function recharge(s, amount) {
    if (s.nitro < 1) s.nitro = Math.min(1, s.nitro + amount);
  }

  function suspension(s, previous, oldX, dt) {
    const ground = ramp(s.d, s.x);
    const lip = previous <= 430 && s.d > 430 ? 430 : previous <= 1580 && s.d > 1580 ? 1580 : 0;
    if (lip && ramp(lip, s.x) && s.air === ramp(previous, oldX)) {
      s.air = ramp(lip, s.x);
      s.vertical = s.v * s.air / 30 * (1 + (cars[s.model].jump - 75) / 100);
      s.flight = (s.vertical + Math.sqrt(s.vertical ** 2 + 2 * 9.81 * s.air)) / 9.81;
      s.barrel = lip === 1580;
      if (s.barrel) s.roll = 0;
      dt *= (s.d - lip) / (s.d - previous);
    }
    s.air += s.vertical * dt - 4.905 * dt * dt;
    s.vertical -= 9.81 * dt;
    if (s.barrel) {
      s.roll += tau * dt / s.flight;
    }
    if (s.air <= ground) {
      if (s.flight) {
        recharge(s, s.barrel ? 0.8 : 0.5);
        s.flight = 0;
        s.barrel = false;
        s.roll = 0;
      }
      s.air = ground;
      s.vertical = 0;
    }
  }

  function steer(s, turn, dt) {
    const bend = curve(s.d) * s.v;
    const centering = s.assisted && !turn ? -s.x * 0.055 : 0;
    const stats = cars[s.model];
    const guide = s.drift && !turn ? bend * 0.34 : 0;
    const target = turn * (s.drift ? 0.33 + (stats.drift - 75) * 0.003 : 0.2) + centering + guide;
    const response = 7 + (stats.grip - 75) * 0.06;
    s.yaw += ((target - s.yaw) * response - (s.assisted ? 0 : bend)) * dt;
    if (!s.barrel) s.roll += ((bend - s.yaw * 3) * 0.16 - s.roll) * 6 * dt;
    s.x += Math.sin(s.yaw) * s.v * dt;
    if (Math.abs(s.x) > 5.5) {
      const side = Math.sign(s.x);
      s.x = side * 5.5;
      if (Math.abs(s.yaw) > 0.12 && s.v > 25) {
        s.crash = s.assisted ? 0.45 : 0.75;
        s.v *= 0.45 + (stats.strength - 75) * 0.005;
        s.drift = false;
      }
      s.yaw = -side * Math.sign(s.v) * 0.06;
    }
  }

  function contact(a, b) {
    const gap = b.d - a.d;
    if (Math.abs(gap) >= 4.4) return;
    const dx = b.x + offset(b.d, b.branch) - a.x - offset(a.d, a.branch);
    if (Math.abs(dx) >= 2 || Math.abs((a.air ?? ramp(a.d, a.x)) - (b.air ?? ramp(b.d, b.x))) > 1.4) return;
    const rear = gap >= 0 ? a : b;
    const front = rear === a ? b : a;
    const impact = Math.max(0, rear.v - front.v);
    const rearMass = cars[rear.model].strength;
    const frontMass = cars[front.model].strength;
    const impulse = 1.3 * impact / (rearMass + frontMass);
    rear.v -= impulse * frontMass;
    front.v += impulse * rearMass;
    const push = (dx < 0 ? -1 : 1) * (2 - Math.abs(dx));
    const old = a.x;
    a.x = clamp(old - push / 2, -5.5, 5.5);
    const other = b.x;
    b.x = clamp(other + push + a.x - old, -5.5, 5.5);
    a.x = clamp(old - push + b.x - other, -5.5, 5.5);
    if (impact > 16 && rear === a && a.crash === 0) {
      a.crash = a.assisted ? 0.35 : 0.6;
      a.drift = false;
    }
    return true;
  }

  function opponents(s, dt) {
    s.rivals.forEach((r, i) => {
      const stats = cars[r.model];
      const lane = (i % 2 ? 3 : -3) + curve(r.d + 20) * 95;
      r.x += (lane - r.x) * (0.5 + stats.grip / 50) * dt;
      const pace = paces[i] - (s.assisted ? 0.35 : 0) + (stats.speed - 75) * 0.012 + routeSpeed(r) - 400 * Math.abs(curve(r.d));
      r.v += clamp(pace - r.v, -12 * dt, (8.5 + stats.accel / 50) * dt);
      advance(r, r.v * dt);
    });
    let collided = false;
    s.rank = 1;
    s.rivals.forEach((r, i) => {
      for (let j = 0; j < i; j++) contact(r, s.rivals[j]);
      if (contact(s, r)) collided = true;
      if (r.d > s.d) s.rank++;
    });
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
    if (gap < 5 || gap > 35 || s.branch !== r.branch || r.crash || r.air || r.flight) return 0;
    if (crossesRamp(s, r, 400, 1) || crossesRamp(s, r, 1550, -1)) return 0;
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
      s.nitro -= drain[s.boost] * dt;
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
      if (!s.spinTime) recharge(s, 0.35);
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
      s.x *= 1 - 3 * dt;
      s.yaw *= 1 - 6 * dt;
      s.roll *= 1 - 6 * dt;
    } else {
      const stats = cars[s.model];
      const bend = Math.abs(curve(s.d));
      const guided = s.assisted && bend > 0.0023;
      s.drift = !s.spinTime && !!input.brake && (!!turn || guided) && s.v > 17 && s.air === 0;
      if (s.drift) recharge(s, stats.drift / 300 * dt);
      const cruise = 50 + (stats.speed - 75) * 0.035 - 400 * bend * (1 + (75 - stats.grip) / 150) + routeSpeed(s);
      let target = cruise;
      let acceleration = 12 + (stats.accel - 75) * 0.1;
      // With gas held, blend drag back in and ease toward cruise from above.
      if (input.brake || (!s.assisted && !input.gas)) s.momentum = 0;
      const drag = 1 - Math.max(s.boostTail, s.momentum);
      let braking = input.brake ? 24 : drag * clamp((s.v - cruise) * 4, 0, 1.8);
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
        const power = thrust[s.boost] + (stats.nitro - 75) * 0.002;
        acceleration = s.v < cruise ? 20 + (stats.accel - 75) * 0.05 : (s.assisted ? 6.8 : 6.3) * power;
        s.v += acceleration * dt;
      } else {
        s.v += clamp(target - s.v, -braking * dt, acceleration * dt);
      }
      steer(s, turn, dt);
    }
    advance(s, s.v * Math.cos(s.yaw) * dt);
    s.d = Math.min(finish, s.d);
    if (!s.d && s.v < 0) s.v = 0;
    suspension(s, previous, oldX, dt);
    const collided = opponents(s, dt);
    s.time += dt;
    s.finished = s.d === finish;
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

  const Drive = { cars, setTrack, create, step, offset, curve, height, ramp };
  if (typeof window !== 'undefined') window.Drive = Drive;
  if (typeof module !== 'undefined' && module.exports) module.exports = Drive;
})();
