(function () {
  'use strict';

  const length = 2700;
  const tick = 1 / 60;
  const lips = [560, 2120];
  const cars = [
    { top: 180, acceleration: 42, handling: 1.9 },
    { top: 183, acceleration: 36, handling: 1.8 },
    { top: 178, acceleration: 48, handling: 2.1 }
  ];

  function clamp(value, low, high) {
    return Math.max(low, Math.min(high, value));
  }

  function curve(d) {
    if (d < 100 || d >= 2500) return 0;
    return Math.sin((d - 100) * Math.PI / 300) *
      (0.7 + 0.3 * Math.sin(d / 117));
  }

  function shortcut(d) {
    return d >= 1180 && d < 1400;
  }

  function track(d) {
    const bridge = d >= 600 && d < 940;
    const arch = clamp((d - 500) / 540, 0, 1);
    return {
      curve: curve(d),
      height: 12 * Math.pow(Math.sin(Math.PI * arch), 2) + 5 * Math.sin(d / 135),
      bridge,
      tunnel: d >= 1620 && d < 1930,
      ramp: lips.some(lip => d >= lip - 35 && d < lip),
      shortcut: shortcut(d)
    };
  }

  function create(carIndex) {
    return {
      car: carIndex, d: 0, x: 0, speed: 0, nitro: 1, boost: false,
      drift: false, air: 0, time: 0, rank: 6, finished: false,
      lateral: 0, vertical: 0, remainder: 0, onShortcut: false,
      rivals: [160, 166, 172, 177, 181].map((pace, i) => ({
        x: i % 2 ? 0.52 : -0.52, d: 9 + i * 9, car: (i + 1) % 3,
        speed: 0, pace
      }))
    };
  }

  function opponents(s) {
    s.rank = 1;
    s.rivals.forEach((r, i) => {
      const bend = curve(r.d + 30);
      const lane = (i % 2 ? 0.52 : -0.52) + bend * 0.22;
      r.x += (lane - r.x) * 2 * tick;
      const target = r.pace - 6 * Math.abs(bend);
      r.speed += clamp(target - r.speed, -25 * tick, 39 * tick);
      r.d += r.speed * tick / 3.6;
      if (r.d > s.d) s.rank++;
    });
  }

  function advance(s, input) {
    const car = cars[s.car];
    const road = track(s.d);
    const turn = Number(!!input.right) - Number(!!input.left);
    s.drift = !!input.brake && turn !== 0 && s.speed > 60 && s.air === 0;
    s.boost = !!input.nitro && !input.brake && s.nitro > 0;
    const charge = s.boost ? -0.25 : s.drift ? 0.25 : input.nitro ? 0 : 0.04;
    s.nitro = clamp(s.nitro + charge * tick, 0, 1);

    if (s.nitro < 1e-12) {
      s.nitro = 0;
      s.boost = false;
    }

    // Road-relative steering follows bends automatically, with a gentle outward pull.
    const steering = turn ? turn * car.handling : -s.x * 1.6;
    const response = s.drift ? 5 : 10;
    s.lateral += (steering - road.curve * 0.32 - s.lateral) * response * tick;
    s.x = clamp(s.x + s.lateral * tick * Math.min(1, s.speed / 40), -1, 1);
    const edge = Math.abs(s.x) > 0.92 && !road.shortcut;
    const cruise = car.top - (edge ? 24 : 0) - 8 * Math.abs(road.curve);
    const target = input.brake ? (s.drift ? 120 : 0) : cruise + (s.boost ? 65 : 0);
    const acceleration = s.boost ? 95 : car.acceleration;
    s.speed += clamp(target - s.speed, -85 * tick, acceleration * tick);

    // d is progress along the main route: the right branch covers it in fewer metres.
    const rightBranch = s.x >= 0.45;
    const previous = s.d;
    s.d = Math.min(length, s.d + s.speed * tick / 3.6 * (road.shortcut && rightBranch ? 1.55 : 1));
    s.onShortcut = shortcut(s.d) && rightBranch;
    if (lips.some(lip => previous < lip && s.d >= lip)) {
      s.vertical = Math.min(9, s.speed / 24);
    }
    s.air = Math.max(0, s.air + s.vertical * tick - 4.905 * tick * tick);
    s.vertical = s.air > 0 ? s.vertical - 9.81 * tick : 0;
    s.time += tick;
    opponents(s);
    s.finished = s.d === length;
    if (s.finished) {
      s.boost = false;
      s.drift = false;
      s.remainder = 0;
    }
  }

  function step(s, input, dt) {
    if (s.finished || !Number.isFinite(dt) || dt <= 0) return;
    s.remainder += dt;
    while (!s.finished && s.remainder + 1e-12 >= tick) {
      s.remainder = Math.max(0, s.remainder - tick);
      advance(s, input);
    }
  }

  const Race = { create, step, track, length };
  if (typeof window !== 'undefined') window.Race = Race;
  if (typeof module !== 'undefined' && module.exports) module.exports = Race;
})();
