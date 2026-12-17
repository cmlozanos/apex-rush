'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const Drive = require('../prototype/physics.js');

const browser = { window: {} };
vm.runInNewContext(fs.readFileSync(require.resolve('../prototype/physics.js'), 'utf8'), browser);
assert.deepEqual(Object.keys(browser.window.Drive), Object.keys(Drive));
assert.equal(browser.window.Drive.offset(1000, 1), 16);

let heading = 0, low = 0, high = 0;
for (let d = 0; d < 2400; d++) {
  const k = Drive.curve(d);
  assert.ok(Math.abs(k) <= 0.012);
  heading += k;
  low = Math.min(low, heading);
  high = Math.max(high, heading);
  assert.ok(Math.abs(Drive.height(d + 1) - Drive.height(d)) < 0.15);
  assert.equal(Drive.offset(d, 0), 0);
  const right = Drive.offset(d, 1);
  assert.equal(Drive.offset(d, -1) + right, 0);
  if (d <= 800 || d >= 1200) assert.equal(right, 0);
  else assert.ok(right > 0 && right <= 16);
}
assert.ok(low > -0.73 && low < -0.67 && high > 0.67 && high < 0.73);
assert.ok(Math.abs(heading) < 0.01);
for (const [start, side] of [[400, 1], [1550, -1]]) {
  for (const x of [1, 3, 5.5]) {
    assert.equal(Drive.ramp(start, side * x), 0);
    const top = Drive.ramp(start + 30, side * x);
    assert.equal(Drive.ramp(start + 15, side * x), top / 2);
    if (side === 1 || x === 1) assert.equal(top, 2.5);
    else assert.ok(top > Drive.ramp(start + 30, -x + 1));
    assert.equal(Drive.ramp(start + 31, side * x), 0);
  }
  for (const x of [-3, 0, 0.99, 5.51]) assert.equal(Drive.ramp(start + 20, side * x), 0);
}
assert.ok(Drive.curve(1565) < 0);

const dt = 1 / 60;
function ticks(s, count, input = {}) {
  for (let i = 0; i < count; i++) Drive.step(s, input, dt);
}
const demo = browser.window.Drive.create(true);
browser.window.Drive.step(demo, {}, dt);
assert.ok(demo.d > 0);

for (const side of [-1, 1]) {
  const s = Drive.create(false);
  s.d = (side === 1 ? 400 : 1550) - 1;
  s.x = side * 3;
  s.v = 46;
  ticks(s, 20);
  assert.ok(s.air > 0 && s.air === Drive.ramp(s.d, s.x));
  ticks(s, 30);
  assert.ok(s.air > 2.5);
  ticks(s, 100);
  assert.equal(s.air, 0);

  const fork = Drive.create(true);
  Object.assign(fork, { d: 799.8, x: side * 2, v: 45 });
  ticks(fork, 1);
  assert.equal(fork.branch, side);
  ticks(fork, 240);
  assert.equal(fork.branch, side);
  ticks(fork, 300);
  assert.equal(fork.branch, 0);
  assert.ok(Math.abs(fork.x) < 0.01);
}

const manual = Drive.create(false);
manual.d = 760;
manual.v = 45;
ticks(manual, 60);
assert.ok(manual.x > 1);
manual.nitro = 0;
ticks(manual, 10, { left: true, brake: true });
assert.ok(manual.drift && manual.yaw < 0 && manual.nitro > 0);
for (let i = 0; i < 150 && manual.v > 0; i++) ticks(manual, 1, { brake: true });
assert.equal(manual.v, 0);

const wall = Drive.create(true);
wall.d = 250;
wall.v = 48;
ticks(wall, 50, { right: true });
assert.ok(wall.crash > 0 && wall.v < 25);
ticks(wall, 120);
assert.ok(wall.crash === 0 && wall.v > 25);

for (const scenario of ['hit', 'air', 'split']) {
  const s = Drive.create(true);
  Object.assign(s, { d: scenario === 'split' ? 1000 : 200, v: 48, branch: -1, air: scenario === 'air' ? 3 : 0 });
  const r = s.rivals[0];
  Object.assign(r, { d: s.d + 4, x: 0, v: 20, branch: 1 });
  ticks(s, 1);
  if (scenario === 'hit') {
    assert.ok(s.crash > 0 && s.v < 40 && r.v > 30 && Math.abs(r.x - s.x) >= 1.99);
    ticks(s, 100);
    assert.equal(s.crash, 0);
  } else assert.ok(s.crash === 0 && s.v >= 47 && r.v < 21);
}

function race(assisted, controls, model = 0) {
  const s = Drive.create(assisted, model);
  assert.equal(s.rank, 6);
  assert.equal(s.rivals.length, 5);
  for (let frame = 0; frame < 5400 && !s.finished; frame++) {
    const previousCharge = s.nitro;
    Drive.step(s, controls(s, frame), dt);
    assert.equal(s.rank, 1 + s.rivals.filter(r => r.d > s.d).length);
    assert.ok(s.nitro >= 0 && s.nitro <= Math.max(1, previousCharge) + s.draftRate * dt && s.air >= 0 && Math.abs(s.x) <= 6);
    assert.ok(s.boostTail >= 0 && s.boostTail <= 1);
    assert.ok(s.draft >= 0 && s.draft <= 1 && s.draftRate >= 0 && s.draftRate <= 0.18);
    assert.equal(s.draftRate > 0, !!s.rivals[s.draftTarget]);
    assert.ok(Number.isInteger(s.boost) && s.boost >= 0 && s.boost <= 4);
    assert.ok([s.v, s.yaw, s.roll, s.spin, s.time].every(Number.isFinite));
  }
  assert.ok(s.finished && s.d === 2400);
  const snapshot = structuredClone(s);
  ticks(s, 1, { left: true, brake: true, nitro: true });
  assert.deepEqual(s, snapshot);
  return s;
}
for (const assisted of [false, true]) assert.ok(race(assisted, () => ({ gas: true })).rank > 1);

function rolling(d, x = 0, assisted = true, model = 0) {
  const s = Drive.create(assisted, model);
  Object.assign(s, { d, x, v: 48, nitro: 0 });
  return s;
}
const left = rolling(799.9, -2), right = rolling(799.9, 2);
ticks(left, 245);
ticks(right, 245);
assert.ok(right.v > left.v + 6 && right.d > left.d + 10);

for (const side of [-1, 1]) {
  const s = rolling(side === 1 ? 399 : 1549);
  let maxRoll = 0;
  for (let i = 0; i < 150; i++) {
    ticks(s, 1, { right: i < 20 && side === 1, left: i < 20 && side === -1 });
    maxRoll = Math.max(maxRoll, Math.abs(s.roll));
    if (s.flight) assert.equal(s.nitro, 0);
  }
  assert.equal(s.air, 0);
  assert.ok(Math.abs(s.roll) < 0.1);
  assert.ok(side === 1 ? maxRoll < 0.2 : maxRoll > 6 && maxRoll <= 2 * Math.PI);
  assert.equal(s.nitro, side === 1 ? 0.5 : 0.8);
}

const brake = { brake: true }, nitro = { nitro: true };
const spin = rolling(200, 0, false);
ticks(spin, 1, brake);
ticks(spin, 7);
ticks(spin, 24, brake);
assert.ok(Math.abs(spin.spin - Math.PI) < 0.01 && spin.nitro === 0);
ticks(spin, 60, brake);
assert.equal(spin.spin, 0);
assert.equal(spin.nitro, 0.35);
const held = rolling(200, 0, false);
ticks(held, 60, brake);
assert.equal(held.nitro, 0);
assert.equal(held.spin, 0);

function impulse(charge, delay, mode) {
  const s = rolling(200);
  s.nitro = charge;
  ticks(s, 1, nitro);
  assert.equal(s.boost, 1);
  ticks(s, delay - 1);
  assert.equal(s.syncWindow, mode === 2);
  ticks(s, 1, nitro);
  assert.equal(s.boost, mode);
  // Compare thrust at equal elapsed time, regardless of the second tap.
  ticks(s, 130 - delay, nitro);
  assert.equal(s.boost, mode);
  const speed = s.v;
  ticks(s, 210, nitro);
  assert.equal(s.nitro, 0);
  assert.equal(s.boost, 0);
  assert.equal(s.syncWindow, false);
  return speed;
}
const normal = impulse(1, 49, 1);
const perfect = impulse(1, 30, 2);
const double = impulse(0.8, 10, 3);
const wave = impulse(1, 10, 4);
assert.ok(normal < perfect && perfect < double && double < wave);
impulse(1, 29, 1);
impulse(1, 48, 2);

for (const second of [null, 10, 36]) {
  const s = race(true, (_, i) => ({ nitro: second === null || i === 0 || i === second }));
  assert.ok(s.rank > 1);
  console.log(`Initial nitro (second tap: ${second}): #${s.rank}, ${s.time.toFixed(2)} s`);
}
// Follow the lane with button presses only, anticipating residual steering.
function win(assisted, model) {
  let jumps = 0, airborne = false;
  const winner = race(assisted, s => {
    if (s.flight && !airborne) jumps++;
    airborne = !!s.flight;
    assert.equal(s.crash, 0);
    if (s.d >= 800 && s.d < 1200) assert.equal(s.branch, 1);
    let lane = 0;
    if (s.d > 365 && s.d < 431) lane = 3;
    if (s.d > 770 && s.d < 803) lane = 1;
    if (s.d > 1515 && s.d < 1581) lane = -3;
    const error = lane - s.x - s.yaw * s.v / 7;
    return {
      gas: true, right: error > 0.15, left: error < -0.15,
      nitro: s.syncWindow || (!s.boost && s.nitro > 0.3)
    };
  }, model);
  assert.equal(jumps, 2);
  assert.equal(winner.rank, 1);
  return winner.time;
}

const names = ['Brisa GT', 'Fuego RS', 'Rayo X', 'Tornado', 'Avispa', 'Pantera',
  'Tiburón', 'Dragón', 'Titán', 'Volcán', 'Fantasma', 'Cometa'];
assert.deepEqual(Drive.cars.map(c => c.name), names);
assert.equal(Drive.create(true).model, 0);
for (const car of Drive.cars) {
  assert.ok(Number.isInteger(car.color) && car.color >= 0 && car.color <= 0xffffff);
  for (const key of ['speed', 'accel', 'grip', 'drift', 'nitro', 'strength', 'jump']) {
    assert.ok(Number.isFinite(car[key]) && car[key] >= 0 && car[key] <= 100);
  }
}
for (const bad of [-1, 1.5, NaN, Infinity, '2', null]) {
  assert.throws(() => Drive.setTrack(bad), RangeError);
  assert.throws(() => Drive.create(false, bad), RangeError);
}
assert.throws(() => Drive.create(false, 12), RangeError);
assert.throws(() => Drive.setTrack(8), RangeError);
assert.equal(Drive.curve(0), -0.7 * (Math.PI / 400));

const parked = Drive.create(false);
ticks(parked, 90, nitro);
assert.equal(parked.v, 0);
assert.equal(parked.nitro, 1);
ticks(parked, 60, brake);
assert.equal(parked.d, 0);
ticks(parked, 60, { gas: true });
const moving = parked.v;
ticks(parked, 30);
assert.ok(parked.v > 0 && parked.v < moving);
const stoppedAt = manual.d;
ticks(manual, 60, brake);
assert.ok(manual.v < 0 && manual.d < stoppedAt);
ticks(manual, 120, { gas: true });
assert.ok(manual.v > 0 && manual.d > stoppedAt);
const reversing = rolling(1, 0, false);
reversing.v = 0;
ticks(reversing, 120, brake);
assert.equal(reversing.d, 0);
assert.equal(reversing.v, 0);

for (const d of [400, 800]) {
  const guided = rolling(d);
  ticks(guided, 12, brake);
  assert.ok(guided.drift && guided.nitro > 0 && guided.yaw * Drive.curve(d) > 0);
  const unguided = rolling(d, 0, false);
  ticks(unguided, 12, brake);
  assert.ok(!unguided.drift && unguided.nitro === 0);
}
const straight = rolling(200);
ticks(straight, 12, brake);
assert.ok(!straight.drift && straight.v < 48);
const slow = Drive.create(true);
ticks(slow, 120, brake);
assert.ok(!slow.drift && slow.v === 0);

// Compare the same manoeuvre across models, not just the catalogue values.
function probe(model, count, input, initial = {}) {
  const s = Object.assign(rolling(200, 0, true, model), initial);
  ticks(s, count, input);
  return s;
}
assert.ok(probe(1, 30, {}, { v: 0 }).v > probe(0, 30, {}, { v: 0 }).v);
assert.ok(probe(2, 30, {}).v > probe(0, 30, {}).v);
assert.ok(probe(3, 5, { right: true }).yaw > probe(0, 5, { right: true }).yaw);
assert.ok(probe(7, 10, { right: true, brake: true }).nitro > probe(0, 10, { right: true, brake: true }).nitro);
assert.ok(probe(6, 60, nitro, { nitro: 1 }).v > probe(0, 60, nitro, { nitro: 1 }).v);
const wallStart = { x: 5.49, yaw: 0.2 };
assert.ok(probe(8, 1, { right: true }, wallStart).v > probe(0, 1, { right: true }, wallStart).v);
const lip = { d: 429.9, x: 3, air: Drive.ramp(429.9, 3) };
assert.ok(probe(9, 15, {}, lip).air > probe(0, 15, {}, lip).air);
assert.ok(probe(0, 10, {}).rivals[0].v > probe(1, 10, {}).rivals[0].v);

const curves = new Set(), heights = new Set();
for (let track = 0; track < 8; track++) {
  Drive.setTrack(track);
  curves.add(Drive.curve(137));
  heights.add(Drive.height(137));
  let angle = 0;
  for (let d = 0; d < 2400; d++) {
    const k = Drive.curve(d);
    angle += k;
    assert.ok(Math.abs(k) <= 0.012 && Math.abs(angle) < 0.73);
    assert.ok(Drive.height(d) > -14 && Math.abs(Drive.height(d + 1) - Drive.height(d)) < 0.15);
  }
  assert.ok(Math.abs(angle) < 0.01);
  const times = [];
  for (let model = 0; model < 12; model++) {
    const grid = Drive.create(true, model);
    assert.equal(grid.model, model);
    const ids = [model, ...grid.rivals.map(r => r.model)];
    assert.ok(ids.every(id => Number.isInteger(id) && Drive.cars[id]));
    assert.equal(new Set(ids).size, 6);
    for (const assisted of [true, false]) times.push(win(assisted, model));
    assert.ok(race(true, () => ({}), model).rank > 1);
    for (const metre of [500, 1000, 1200, 1600]) {
      let used = false;
      const simple = race(true, s => {
        if (used || s.d < metre) return {};
        used = true;
        return { nitro: true };
      }, model);
      assert.equal(simple.rank, 1, `Single boost at ${metre}: ${track}/${model}`);
    }
    const initial = race(true, (s, i) => ({ nitro: i === 0 || s.syncWindow }), model);
    assert.ok(initial.rank > 1, `Initial perfect nitro won: track ${track}, model ${model}`);
  }
  console.log(`Track ${track}: 24 skilled wins, 48 single-boost wins, 24 passive/initial-only losses, ${Math.min(...times).toFixed(2)}–${Math.max(...times).toFixed(2)} s`);
}
assert.equal(curves.size, 8);
assert.equal(heights.size, 8);
Drive.setTrack(0);

// The wheel must preserve analogue travel, not collapse it into a left/right flag.
const partial = probe(0, 4, {gas:true, steer:0.25}, {assisted:false});
const full = probe(0, 4, {gas:true, steer:1}, {assisted:false});
assert.ok(partial.yaw > 0 && full.yaw > partial.yaw * 3);
assert.ok(probe(0, 4, {gas:true, steer:-0.5}, {assisted:false}).yaw < 0);

// Match end-of-tick speeds (player +12 m/s², rival -12 m/s²) at the band edges.
function drafting(assisted, gap = 8) {
  const s = rolling(200, 0, assisted);
  assert.deepEqual([s.draft, s.draftTarget, s.draftRate], [0, -1, 0]);
  Object.assign(s.rivals[0], { d: s.d + gap, x: 0, v: 48.4 });
  return s;
}
for (const assisted of [true, false]) {
  const gas = { gas: true };
  for (const [gap, rate] of [[4.9, 0], [5, .18], [9.99, .18], [10, .12], [19.99, .12], [20, .06], [35, .06], [35.01, 0], [-8, 0]]) {
    const s = drafting(assisted, gap);
    ticks(s, 1, gas);
    assert.equal(s.draftRate, rate, `gap ${gap}, assisted ${assisted}`);
    assert.equal(s.draftTarget, rate ? 0 : -1);
    assert.equal(s.nitro, rate * dt);
    assert.equal(s.draft, rate / 0.18);
  }
  for (const [player, rival] of [
    [{ v: 0 }, {}], [{}, { v: 0 }], [{ v: -5 }, {}], [{}, { v: -5 }],
    [{ air: 2 }, {}], [{}, { air: 2 }], [{ crash: 0.3 }, {}], [{}, { crash: 0.3 }],
    [{ d: 805, branch: -1 }, { d: 813, branch: 1 }], [{}, { x: 3 }]
  ]) {
    const s = drafting(assisted);
    Object.assign(s, player);
    Object.assign(s.rivals[0], rival);
    ticks(s, 1, gas);
    assert.deepEqual([s.draftRate, s.draftTarget, s.nitro], [0, -1, 0]);
  }
  for (const changes of [{ x: 1 }, { v: 20 }]) {
    const s = drafting(assisted);
    Object.assign(s.rivals[0], changes);
    ticks(s, 1, gas);
    assert.ok(s.draftRate > 0 && s.draftRate < 0.18);
  }
  const impact = drafting(assisted);
  Object.assign(impact.rivals[1], { d: 203, x: 1.9, v: 46 });
  ticks(impact, 1, gas);
  assert.ok(impact.x < 0 && impact.draftRate === 0 && impact.nitro === 0);
  const overflow = drafting(assisted);
  overflow.nitro = 0.999;
  ticks(overflow, 1, gas);
  assert.equal(overflow.nitro, 0.999 + 0.18 * dt);
  const s = drafting(assisted);
  Object.assign(s.rivals[1], { d: 215, x: 0, v: 48.4 });
  ticks(s, 1, gas);
  assert.equal(s.nitro, 0.18 * dt);
  s.rivals[0].x = 1.6;
  ticks(s, 1, gas);
  assert.equal(s.draftTarget, 1);
  assert.equal(s.nitro, 0.18 * dt + 0.12 * dt);
  const before = s.draft, charge = s.nitro;
  // Keep both outside range: the AI steers back into its lane autonomously.
  s.rivals[0].d = 300;
  s.rivals[1].d = 320;
  ticks(s, 1, gas);
  assert.ok(s.draft > 0 && s.draft < before);
  assert.deepEqual([s.draftRate, s.draftTarget, s.nitro], [0, -1, charge]);
  ticks(s, 60, gas);
  assert.equal(s.draft, 0);
  assert.equal(s.nitro, charge);
}

// Neither car touches the ramp, but the wake crosses its raised surface.
for (const assisted of [true, false]) {
  for (const [start, side] of [[400, 1], [1550, -1]]) {
    for (const blocked of [true, false]) {
      const x = blocked ? side * 3 : 0;
      const s = rolling(start - 2, x, assisted);
      const r = s.rivals[0];
      Object.assign(r, { d: start + 31, x, v: 48 });
      ticks(s, 1, { gas: true });
      assert.ok(s.d < start && r.d > start + 30 && r.d - s.d < 35);
      assert.equal(s.draftRate, blocked ? 0 : 0.06);
      assert.equal(s.draftTarget, blocked ? -1 : 0);
      assert.equal(s.nitro, s.draftRate * dt);
    }
  }
}

// No speed ceiling while boosting; engine drag and braking are independent.
for (const assisted of [true, false]) {
  const s = rolling(200, 0, assisted);
  Object.assign(s, { v: 90, nitro: 0.1 });
  ticks(s, 20, { gas: true, nitro: true });
  assert.ok(s.v > 90);
  const peak = s.v;
  ticks(s, 60, { gas: true });
  assert.equal(s.boost, 0);
  assert.ok(s.v < peak && s.v > peak - 2);
  const coast = s.v;
  ticks(s, 30, { brake: true });
  assert.ok(s.v < coast - 10);
}
const assistedDraft = drafting(true), manualDraft = drafting(false);
for (const s of [assistedDraft, manualDraft]) {
  s.v = s.rivals[0].v = 25;
  ticks(s, 1, { gas: true });
}
assert.ok(assistedDraft.draftRate > manualDraft.draftRate);

for (const assisted of [true, false]) {
  const gas = { gas: true };
  for (const mode of [0, 1, 2, 3, 4]) {
    const wake = drafting(assisted), clear = drafting(assisted, 80);
    for (const s of [wake, clear]) {
      Object.assign(s, { nitro: 3, boost: mode, v: 60 });
      ticks(s, 1, gas);
    }
    assert.ok(wake.v > clear.v);
    assert.equal(wake.nitro, 3 + 0.18 * dt);
    wake.rivals[0].d += 100;
    ticks(wake, 1, gas);
    assert.equal(wake.draftRate, 0);
    assert.ok(wake.nitro > 1);
    assert.equal(wake.nitro < 3 + 0.18 * dt, mode !== 0);
  }
  const last = drafting(assisted);
  Object.assign(last, { nitro: 0.001, boost: 2 });
  ticks(last, 1, gas);
  assert.equal(last.boost, 2);
  assert.equal(last.nitro, 0.001 + 0.18 * dt);
  assert.equal(last.boostTail, 1);
  last.rivals[0].d += 100;
  last.v = 74;
  ticks(last, 1, gas);
  assert.equal(last.boost, 0);
  assert.equal(last.nitro, 0);
  assert.ok(last.v >= 74 && last.boostTail > 0.95);
  for (let i = 0; i < 120; i++) {
    const speed = last.v, tail = last.boostTail;
    ticks(last, 1, gas);
    assert.ok(last.v <= speed && speed - last.v <= 1.81 * dt);
    assert.ok(last.boostTail <= tail && last.boostTail >= 0);
    if (i === 1) assert.ok(speed - last.v < 0.01);
  }
  assert.ok(last.boostTail < 0.01 && last.v > 70 && last.v < 74);
}
for (const charge of [0.999, 1.6]) {
  const expected = Math.max(1, charge);
  const drift = rolling(400);
  drift.nitro = charge;
  ticks(drift, 1, brake);
  assert.ok(drift.drift && drift.nitro === expected);
  const stunt = rolling(200);
  Object.assign(stunt, { nitro: charge, spinTime: dt });
  ticks(stunt, 1);
  assert.equal(stunt.nitro, expected);
  const landing = rolling(465);
  Object.assign(landing, { nitro: charge, flight: 1, air: 0.01, vertical: -5 });
  ticks(landing, 1);
  assert.equal(landing.nitro, expected);
}

// Hold a real wake across multiple ticks, then spend the overflow below 100%.
for (const assisted of [true, false]) {
  const s = drafting(assisted, 18);
  s.nitro = 1;
  for (let i = 0; i < 24; i++) {
    const previous = s.nitro;
    ticks(s, 1, { gas: true, nitro: i === 0 || i === 6 });
    assert.equal(s.boost, i < 6 ? 1 : 4);
    assert.ok(s.nitro > previous && s.nitro === previous + s.draftRate * dt);
  }
  const reserve = s.nitro;
  s.rivals[0].d += 100;
  ticks(s, 12, { gas: true });
  assert.ok(s.nitro < 1 && Math.abs(s.nitro - (reserve - 0.4 * 12 * dt)) < 1e-10);
  assert.equal(s.boost, 4);
  const braking = drafting(assisted);
  ticks(braking, 1, { gas: true, brake: true, nitro: true });
  assert.equal(braking.boost, 0);
  assert.equal(braking.v, 48 - 24 * dt);
}

// Full normal boost at speed, then three seconds of uninterrupted throttle.
// Baseline losses with the camera fade alone: 1.216, 2.986 and 4.785 m/s.
for (const assisted of [true, false]) {
  const s = Drive.create(assisted);
  Object.assign(s, { d: 1200, v: 50 });
  function drive(nitro = false) {
    const steer = Math.max(-1, Math.min(1, -s.x * 0.4 - s.yaw));
    ticks(s, 1, { gas: true, steer, nitro });
    assert.ok(!s.crash && !s.air && !s.draftRate);
  }
  drive(true);
  for (let i = 1; i < 240; i++) drive();
  assert.equal(s.boost, 0);
  assert.equal(s.boostTail, 1);
  const peak = s.v, losses = [];
  for (const baseline of [1.216, 2.986, 4.785]) {
    for (let i = 0; i < 60; i++) drive();
    const loss = peak - s.v;
    assert.ok(loss > 0 && loss <= baseline * 0.6, `Loss ${loss} vs ${baseline} m/s`);
    losses.push(loss.toFixed(3));
  }
  assert.ok(peak - s.v >= 4.785 * 0.4);
  assert.ok(s.boostTail < 0.001);
  console.log(`${assisted ? 'Assisted' : 'Manual'} loss at 1/2/3 s: ${losses.join('/')} m/s`);
}
