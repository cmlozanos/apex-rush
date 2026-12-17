'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const Race = require('../src/race.js');
const dt = 1 / 60;

// Classic script, without a module loader.
const browser = { window: {} };
vm.runInNewContext(fs.readFileSync(require.resolve('../src/race.js'), 'utf8'), browser);
const web = browser.window.Race;
assert.equal(web.length, Race.length);
const demo = web.create(0);
web.step(demo, {}, dt);
assert.ok(demo.d > 0);
assert.equal(web.track(0).curve, 0);

const zones = { bridge: 0, tunnel: 0, ramp: 0, shortcut: 0 };
let previous = {};
let leftBend = false;
let rightBend = false;
for (let d = 0; d <= Race.length; d++) {
  const road = Race.track(d);
  assert.ok(Number.isFinite(road.height) && Math.abs(road.curve) <= 1);
  leftBend ||= road.curve < 0;
  rightBend ||= road.curve > 0;
  for (const flag of Object.keys(zones)) {
    assert.equal(typeof road[flag], 'boolean');
    if (road[flag] && !previous[flag]) zones[flag]++;
  }
  previous = road;
}
assert.ok(leftBend && rightBend);
assert.deepEqual(zones, { bridge: 1, tunnel: 1, ramp: 2, shortcut: 1 });

function run(car, fps, drive = () => ({})) {
  const s = Race.create(car);
  assert.equal(s.d, 0);
  assert.equal(s.rank, 6);
  assert.equal(s.rivals.length, 5);
  let jumps = 0;
  let usedShortcut = false;
  for (let frame = 0; frame < 70 * fps && !s.finished; frame++) {
    const grounded = s.air === 0;
    Race.step(s, drive(s), 1 / fps);
    if (grounded && s.air > 0) jumps++;
    usedShortcut ||= s.onShortcut;
    assert.ok(Math.abs(s.x) <= 1 && s.nitro >= 0 && s.nitro <= 1 && s.air >= 0);
    assert.equal(s.rank, 1 + s.rivals.filter(r => r.d > s.d).length);
    for (const r of s.rivals) {
      assert.ok(Math.abs(r.x) <= 1 && [0, 1, 2].includes(r.car) && r.d > 0);
    }
  }
  assert.equal(jumps, 2);
  assert.equal(s.air, 0);
  assert.equal(s.finished, true);
  assert.equal(s.d, Race.length);
  const result = JSON.stringify(s);
  Race.step(s, { brake: true, right: true }, 1);
  assert.equal(JSON.stringify(s), result);
  return { s, usedShortcut };
}

for (const car of [0, 1, 2]) {
  const neutral = run(car, 60);
  assert.ok(neutral.s.time >= 45 && neutral.s.time <= 70);
  assert.equal(neutral.usedShortcut, false);
  for (const fps of [10, 15, 20, 30, 120]) assert.deepEqual(run(car, fps), neutral);
  const branch = s => ({ right: Race.track(s.d + 30).shortcut || Race.track(s.d).shortcut });
  const short = run(car, 60, branch);
  assert.ok(short.usedShortcut && short.s.time < neutral.s.time);
  const fast = run(car, 60, s => ({ ...branch(s), nitro: s.d > 300 }));
  assert.equal(fast.s.rank, 1);
  assert.ok(fast.s.time < short.s.time);
  console.log(`Car ${car}: neutral ${neutral.s.time.toFixed(2)}s, shortcut ${short.s.time.toFixed(2)}s, +nitro ${fast.s.time.toFixed(2)}s`);
}

const s = Race.create(0);
for (const invalid of [0, -1, NaN, Infinity]) Race.step(s, { right: true }, invalid);
assert.deepEqual(s, Race.create(0));
Race.step(s, {}, 5);
const cruise = s.speed;
Race.step(s, { nitro: true }, 1);
assert.ok(s.boost && s.speed > cruise && s.nitro < 1);
Race.step(s, { nitro: true }, 4);
assert.equal(s.nitro, 0);
assert.equal(s.boost, false);
Race.step(s, { brake: true, right: true }, 0.3);
assert.ok(s.drift && s.nitro > 0 && s.x > 0 && s.x < 1);
Race.step(s, { left: true }, 2);
assert.equal(s.x, -1);
assert.equal(s.drift, false);
Race.step(s, {}, 2);
assert.ok(Math.abs(s.x) < 0.3);
Race.step(s, { brake: true, nitro: true }, 4);
assert.equal(s.speed, 0);
assert.equal(s.boost, false);
Race.step(s, {}, 1);
assert.ok(s.speed > 0);
