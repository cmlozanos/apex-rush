(function () {
  'use strict';

  function offset(d, branch) {
    if (!branch || d <= 800 || d >= 1200) return 0;
    return branch * 16 * Math.sin(Math.PI * (d - 800) / 400) ** 2;
  }

  // Derivative of the road heading, in radians per metre.
  function curve(d) {
    const phase = Math.PI / 400;
    return -0.7 * phase * Math.cos(phase * d);
  }

  function height(d) {
    return 8 * Math.sin(d * Math.PI / 400) + 2 * Math.sin(d * Math.PI / 150);
  }

  function ramp(d, x) {
    if (x >= 1 && x <= 5.5 && d >= 400 && d <= 430) return (d - 400) / 12;
    if (x >= -5.5 && x <= -1 && d >= 1550 && d <= 1580) return (d - 1550) / 12 * (1 + 0.35 * ((x + 1) / 4.5) ** 2);
    return 0;
  }

  const finish = 2400;
  const paces = [42, 44, 46, 48, 52.5];

  const extraSpeed = [0, 14, 22, 26, 32];
  const drain = [0, 0.25, 0.25, 0.33, 0.4];
  const tau = 2 * Math.PI;

  function create(assisted) {
    return {
      assisted, d: 0, x: 0, v: 0, yaw: 0, roll: 0, spin: 0, air: 0,
      drift: false, nitro: 1, boost: 0, rank: 6, time: 0, finished: false,
      crash: 0, branch: 0, vertical: 0,
      syncWindow: false, nitroDown: false, brakeDown: false, fullTap: false,
      boostTicks: 0, brakeAge: 1, spinTime: 0, flight: 0, barrel: false,
      rivals: paces.map((_, i) => ({ d: 9 * (i + 1), x: i % 2 ? 3 : -3, v: 0, branch: 0 }))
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
    car.d += distance;
    if (car.d >= 800 && car.d < 1200) {
      if (!car.branch) car.branch = car.x < 0 ? -1 : 1;
    } else car.branch = 0;
  }

  function suspension(s, previous, oldX, dt) {
    const ground = ramp(s.d, s.x);
    const lip = previous <= 430 && s.d > 430 ? 430 : previous <= 1580 && s.d > 1580 ? 1580 : 0;
    if (lip && ramp(lip, s.x) && s.air === ramp(previous, oldX)) {
      s.air = ramp(lip, s.x);
      s.vertical = s.v * s.air / 30;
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
        s.nitro = Math.min(1, s.nitro + (s.barrel ? 0.8 : 0.5));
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
    const target = turn * (s.drift ? 0.33 : 0.2) + centering;
    s.yaw += ((target - s.yaw) * 7 - (s.assisted ? 0 : bend)) * dt;
    if (!s.barrel) s.roll += ((bend - s.yaw * 3) * 0.16 - s.roll) * 6 * dt;
    s.x += Math.sin(s.yaw) * s.v * dt;
    if (Math.abs(s.x) > 5.5) {
      const side = Math.sign(s.x);
      s.x = side * 5.5;
      if (Math.abs(s.yaw) > 0.12 && s.v > 25) {
        s.crash = 0.75;
        s.v *= 0.45;
        s.drift = false;
      }
      s.yaw = -side * 0.06;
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
    rear.v -= impact * 0.65;
    front.v += impact * 0.65;
    const push = (dx < 0 ? -1 : 1) * (2 - Math.abs(dx));
    const old = a.x;
    a.x = clamp(old - push / 2, -5.5, 5.5);
    const other = b.x;
    b.x = clamp(other + push + a.x - old, -5.5, 5.5);
    a.x = clamp(old - push + b.x - other, -5.5, 5.5);
    if (impact > 16 && rear === a && a.crash === 0) {
      a.crash = 0.6;
      a.drift = false;
    }
  }

  function opponents(s, dt) {
    s.rivals.forEach((r, i) => {
      const lane = (i % 2 ? 3 : -3) + curve(r.d + 20) * 110;
      r.x += (lane - r.x) * 2 * dt;
      r.v += clamp(paces[i] + routeSpeed(r) - r.v, -12 * dt, 10 * dt);
      advance(r, r.v * dt);
    });
    s.rank = 1;
    s.rivals.forEach((r, i) => {
      for (let j = 0; j < i; j++) contact(r, s.rivals[j]);
      contact(s, r);
      if (r.d > s.d) s.rank++;
    });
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
      if (!s.spinTime) s.nitro = Math.min(1, s.nitro + 0.35);
    }

    if (input.brake) s.boost = 0;
    else if (nitroTap && s.nitro > 0) {
      if (!s.boost) {
        s.boost = 1;
        s.fullTap = s.nitro === 1;
        s.boostTicks = 0;
      } else if (s.syncWindow) s.boost = 2;
      else if (s.boost === 1 && s.boostTicks <= 18) s.boost = s.fullTap ? 4 : 3;
    }
    if (s.boost) {
      s.boostTicks++;
      s.nitro = Math.max(0, s.nitro - drain[s.boost] * dt);
      if (s.nitro < 1e-10) {
        s.nitro = 0;
        s.boost = 0;
      }
    }
    // The HUD describes the next accepted rising edge, not the one just consumed.
    s.syncWindow = s.boost === 1 && s.boostTicks >= 30 && s.boostTicks <= 48;
  }

  function step(s, input, dt) {
    if (s.finished) return;
    const previous = s.d, oldX = s.x;
    const turn = Number(!!input.right) - Number(!!input.left);
    controls(s, input, dt);
    if (s.crash > 0) {
      s.crash = Math.max(0, s.crash - dt);
      s.x *= 1 - 3 * dt;
      s.yaw *= 1 - 6 * dt;
      s.roll *= 1 - 6 * dt;
    } else {
      s.drift = !s.spinTime && !!input.brake && !!turn && s.v > 17 && s.air === 0;
      if (s.drift) s.nitro = Math.min(1, s.nitro + 0.25 * dt);
      const cruise = 50 - 400 * Math.abs(curve(s.d)) + routeSpeed(s);
      const target = input.brake && !s.spinTime ? (s.drift ? 34 : 0) : cruise + extraSpeed[s.boost];
      s.v += clamp(target - s.v, -24 * dt, (s.boost ? 26 : 12) * dt);
      steer(s, turn, dt);
    }
    advance(s, s.v * Math.cos(s.yaw) * dt);
    s.d = Math.min(finish, s.d);
    suspension(s, previous, oldX, dt);
    opponents(s, dt);
    s.time += dt;
    s.finished = s.d === finish;
    if (s.finished || s.crash > 0) {
      s.syncWindow = false;
      s.spin = 0;
      s.spinTime = 0;
      s.brakeAge = 1;
      s.boost = 0;
      s.drift = false;
    }
  }

  const Drive = { create, step, offset, curve, height, ramp };
  if (typeof window !== 'undefined') window.Drive = Drive;
  if (typeof module !== 'undefined' && module.exports) module.exports = Drive;
})();
