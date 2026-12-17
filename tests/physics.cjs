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
ticks(manual, 150, { brake: true });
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

function race(assisted, controls) {
  const s = Drive.create(assisted);
  assert.equal(s.rank, 6);
  assert.equal(s.rivals.length, 5);
  for (let frame = 0; frame < 5400 && !s.finished; frame++) {
    Drive.step(s, controls(s, frame), dt);
    assert.equal(s.rank, 1 + s.rivals.filter(r => r.d > s.d).length);
    assert.ok(s.nitro >= 0 && s.nitro <= 1 && s.air >= 0 && Math.abs(s.x) <= 6);
    assert.ok(Number.isInteger(s.boost) && s.boost >= 0 && s.boost <= 4);
    assert.ok([s.v, s.yaw, s.roll, s.spin, s.time].every(Number.isFinite));
  }
  assert.ok(s.finished && s.d === 2400);
  const snapshot = structuredClone(s);
  ticks(s, 1, { left: true, brake: true, nitro: true });
  assert.deepEqual(s, snapshot);
  return s;
}
for (const assisted of [false, true]) assert.ok(race(assisted, () => ({})).rank > 1);

function rolling(d, x = 0) {
  const s = Drive.create(true);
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
const spin = rolling(200);
ticks(spin, 1, brake);
ticks(spin, 7);
ticks(spin, 24, brake);
assert.ok(Math.abs(spin.spin - Math.PI) < 0.01 && spin.nitro === 0);
ticks(spin, 60, brake);
assert.equal(spin.spin, 0);
assert.equal(spin.nitro, 0.35);
const held = rolling(200);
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
  ticks(s, 80, nitro);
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
for (const assisted of [true, false]) {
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
      right: error > 0.15, left: error < -0.15,
      nitro: s.syncWindow || (!s.boost && s.nitro > 0.3)
    };
  });
  assert.equal(jumps, 2);
  assert.equal(winner.rank, 1);
  console.log(`${assisted ? 'Assisted' : 'Manual'} + both ramps + perfect nitro: #${winner.rank}, ${winner.time.toFixed(2)} s`);
}
