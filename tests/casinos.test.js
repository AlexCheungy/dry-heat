import assert from 'node:assert/strict';
import { test } from 'node:test';
import { car } from '../src/car/car.js';
import { controls } from '../src/controls.js';
import { tracks } from '../src/world/strip/tracks.js';
import { launch, run } from './helpers.js';

test('Circus Circus inverts and Caesars drops vertically, returning through the opposite gate', () => {
  for (const [entry, exit] of [
    [2020, 1920],
    [1920, 2020],
    [1350, 1427],
    [1427, 1350],
  ]) {
    const side = entry > 1800 ? 1 : -1;
    for (const offset of [-8, 0, 8]) {
      launch(
        { x: 0, z: entry + offset, speed: offset ? 55 : 0, yaw: (side * Math.PI) / 2 },
        { gas: true, boost: offset > 0 },
      );
      let riding = false;
      let inverted = false;
      let dropped = false;
      let climbed = false;
      run(30, () => {
        if (!car.trackRide) return riding;
        riding = true;
        inverted ||= car.up.y < -0.9;
        dropped ||= car.forward.y < -0.98;
        climbed ||= car.forward.y > 0.98;
        return false;
      });
      assert.ok(riding && !car.trackRide, String(entry));
      assert.equal(inverted, side > 0);
      assert.ok(dropped && climbed);
      assert.ok(Math.abs(car.position.z - exit) < 11 && car.velocity.x * side < 0);
      assert.ok(car.up.y > 0.95);
    }
  }
});

test('Excalibur jumps to MGM, Flamingo and Venetian under free control, then returns to the Strip', () => {
  for (const offset of [-8, 0, 8]) {
    for (const boostAt of [0, 1100, 1220, Infinity]) {
      launch({ x: 0, z: 1043 + offset, speed: 35, yaw: -Math.PI / 2 }, { gas: true });
      const landings = [];
      let airborne = false;
      run(20, () => {
        if (boostAt === 0 || (car.position.x < -270 && car.position.z >= boostAt)) {
          controls.boost = true;
        }
        if (car.airTime > 0.1) airborne = true;
        if (airborne && car.grounded) {
          assert.equal(car.trackRide, null);
          assert.ok(Math.abs(car.position.y - 42) < 0.5);
          landings.push(car.position.z);
          airborne = false;
        }
        return car.position.z > 1480 && car.position.x > -20;
      });
      assert.equal(landings.length, 3);
      for (const [i, start] of [1134, 1244, 1354].entries()) {
        assert.ok(landings[i] > start && landings[i] < start + 92);
      }
      assert.ok(car.position.x > -20 && Math.abs(car.position.z - 1506) < 12);
    }
  }
});

test('the inside edges of the banked tracks never fold back across the road', () => {
  for (const { name, frames } of tracks) {
    for (let i = 1; i < frames.length; i++) {
      const a = frames[i - 1];
      const b = frames[i];
      for (const side of [-11, 11]) {
        const delta = b.point
          .clone()
          .sub(a.point)
          .addScaledVector(b.left, side)
          .addScaledVector(a.left, -side);
        assert.ok(delta.dot(b.forward) > 0, name);
      }
    }
  }
});

test('Grand Canal climbs from the boulevard onto the Venetian roof', () => {
  for (const offset of [-7, 0, 7]) {
    launch({ x: 0, z: 1506 + offset, speed: 25, yaw: -Math.PI / 2 }, { gas: true });
    run(12, () => car.position.z < 1410);
    assert.ok(car.grounded && !car.trackRide);
    assert.ok(Math.abs(car.position.x + 288) < 11 && Math.abs(car.position.y - 42) < 0.2);
    assert.ok(car.velocity.z < -10);
  }
});

test('turning off the boulevard leads through Caesars and up the Eiffel ramp', () => {
  launch({ x: 0, z: 1255, speed: 20, yaw: -Math.PI / 2 }, { gas: true });
  run(15, () => {
    if (car.position.x < -68) controls.left = car.yaw < -0.12;
    return car.position.z > 1620;
  });
  assert.ok(car.position.z > 1620 && car.position.y > 32 && !car.grounded);
});

test('braking can reverse a climb on each casino track', () => {
  for (const z of [1043, 1350, 1506, 2020]) {
    const side = z === 2020 ? 1 : -1;
    launch({ x: 0, z, speed: 35, yaw: (side * Math.PI) / 2 }, { gas: true });
    run(4, () => car.trackRide?.distance > 10);
    assert.ok(car.trackRide);
    controls.gas = false;
    controls.brake = true;
    run(8, () => !car.trackRide);
    assert.ok(!car.trackRide && car.grounded);
    assert.ok(side * car.velocity.x < 0 && Math.abs(car.position.z - z) < 1);
  }
});

test('steering over the edge carries lateral momentum into the jump', () => {
  for (const z of [1043, 1350, 1506, 2020]) {
    const side = z === 2020 ? 1 : -1;
    launch({ x: 0, z, speed: 35, yaw: (side * Math.PI) / 2 }, { gas: true });
    run(5, () => car.trackRide?.distance > 65);
    assert.ok(car.trackRide);
    controls.left = true;
    controls.drift = true;
    run(2, () => !car.trackRide);
    assert.ok(!car.grounded && !car.trackRide);
    assert.ok(-side * car.velocity.z > 8 && Math.abs(car.position.z - z) > 10);
  }
});

test('coasting into the loop with too little speed loses contact', () => {
  launch({ x: 0, z: 2020, speed: 35, yaw: Math.PI / 2 }, { gas: true });
  run(8, () => car.trackRide?.distance > 170);
  assert.ok(car.trackRide);
  controls.gas = false;
  run(5, () => !car.trackRide);
  assert.ok(!car.trackRide && !car.grounded && car.up.y < 0);
});

test('Venetian to Flamingo to MGM lands on Excalibur and exits on the boulevard', () => {
  for (const offset of [-8, 0, 8]) {
    for (const boostAt of [0, 1440, 1300, -Infinity]) {
      launch({ x: 0, z: 1506 + offset, speed: 35, yaw: -Math.PI / 2 }, { gas: true });
      let airborne = false;
      const landings = [];
      run(20, () => {
        if (boostAt === 0 || car.position.z < boostAt) controls.boost = true;
        if (car.airTime > 0.1) airborne = true;
        if (airborne && car.grounded) {
          landings.push(car.position.z);
          assert.ok(car.position.y > 41);
          if (landings.length === 3) assert.equal(car.trackRide?.track.mode, 'launch');
          airborne = false;
        }
        return car.position.z < 1100 && car.position.x > -20;
      });
      assert.equal(landings.length, 3);
      assert.ok(landings[0] > 1244 && landings[0] < 1336);
      assert.ok(landings[1] > 1134 && landings[1] < 1226);
      assert.ok(landings[2] > 1052 && landings[2] < 1114);
      assert.ok(car.position.x > -20 && Math.abs(car.position.z - 1043) < 12);
    }
  }
});
