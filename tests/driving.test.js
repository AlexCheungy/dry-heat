import assert from 'node:assert/strict';
import { test } from 'node:test';
import { car, placeAtStart, returnToRoad } from '../src/car/car.js';
import { controls, releaseAll } from '../src/controls.js';
import { createRandom, headingTo, wrapAngle } from '../src/math.js';
import { surfaceHeight } from '../src/world/colliders.js';
import { highways } from '../src/world/highways.js';
import { BIG_ZERO, terrainHeight } from '../src/world/terrain.js';
import { launch, peak, run } from './helpers.js';

const { PI, abs, cos, hypot, sin } = Math;

const heightAboveLand = () => car.position.y - terrainHeight(car.position.x, car.position.z);

test('accelerates and steers', () => {
  releaseAll();
  placeAtStart();
  const start = car.position.clone();
  controls.gas = true;
  run(4);
  assert.ok(car.position.distanceTo(start) > 70);

  const yaw = car.yaw;
  controls.left = true;
  run(1);
  assert.ok(car.yaw > yaw);
});

test('brakes to a stop, then reverses', () => {
  launch({ x: 0, z: 900, speed: 30 }, { brake: true });
  run(3);
  assert.ok(car.velocity.z < -5);
});

test("the phone's brake drifts in a turn, but stops the car when going straight", () => {
  const driftWith = (held) => {
    launch({ x: 0, z: 900, speed: 40 }, { ...held, left: true });
    return peak(1.5, () => car.driftTime);
  };
  const phone = driftWith({ brake: true, slide: true });
  const keyboard = driftWith({ drift: true });
  assert.ok(phone > keyboard * 0.8, `${phone} s against ${keyboard} s`);
  launch({ x: 0, z: 900, speed: 40 }, { brake: true, slide: true });
  run(1.1);
  assert.ok(car.velocity.z < 3);
});

test('nitro burns while held and refills as soon as it is released', () => {
  launch({ x: 0, z: 900 }, { boost: true });
  run(1);
  assert.ok(car.nitro < 0.7);
  car.nitro = 0;
  controls.boost = false;
  run(3);
  assert.ok(car.nitro > 0.85);
});

test('speed from nitro carries on for a few seconds, then fades', () => {
  launch({ x: 0, z: 700, speed: 98 }, { gas: true });
  run(2);
  assert.ok(car.velocity.z > 80);
  run(5);
  assert.ok(car.velocity.z < 74);
});

highways.forEach((line, number) => {
  test(`highway ${number} drives end to end without falling through`, () => {
    launch({ ...line[2], y: line[2].y + 0.2, yaw: headingTo(line[2], line[3]) }, { gas: true });
    const last = line.length - 6;
    let next = 2;
    run(45, () => {
      const { x, y, z } = car.position;
      while (next < last && hypot(line[next].x - x, line[next].z - z) < 14) next++;
      if (next >= last) return true;
      const error = wrapAngle(headingTo(car.position, line[next + 1]) - car.yaw);
      controls.left = error > 0.04;
      controls.right = error < -0.04;
      if (!car.bigZero) assert.ok(y > line[next].y - 7, `fell off at point ${next}`);
      return false;
    });
    assert.ok(next >= last, `only reached point ${next} of ${line.length}`);
  });
});

test('drives on and off a low highway from either side', () => {
  const point = highways[0][12];
  const along = headingTo(point, highways[0][13]);
  for (const side of [-PI / 2, PI / 2]) {
    const yaw = along + side;
    const x = point.x - sin(yaw) * 34;
    const z = point.z - cos(yaw) * 34;
    launch({ x, y: terrainHeight(x, z) + 0.2, z, yaw, speed: 25 }, { gas: true });
    const fromMiddle = () => hypot(car.position.x - point.x, car.position.z - point.z);
    let wasOnDeck = false;
    run(3, () => {
      wasOnDeck ||= fromMiddle() < 5 && heightAboveLand() > 1;
    });
    assert.ok(wasOnDeck);
    assert.ok(fromMiddle() > 20);
  }
});

test('no rail stops the car leaving a high deck', () => {
  const point = highways[0][100];
  launch({ x: point.x, y: point.y + 0.1, z: point.z, yaw: PI / 4, speed: 35 }, { gas: true });
  run(4);
  assert.ok(car.position.y < point.y - 10);
});

for (const direction of [1, -1]) {
  test(`goes right round the Big Zero, direction ${direction}`, () => {
    const { x, y, z, radius } = BIG_ZERO;
    const start = { x: x - direction * 95, y, z: z - direction * 8.5 };
    const laps = car.bigZeroLaps;
    launch({ ...start, yaw: (direction * PI) / 2, speed: 45 }, { gas: true });
    const top = peak(6, () => car.position.y);
    assert.equal(car.bigZeroLaps, laps + 1);
    assert.ok(top > y + radius * 1.8);
  });
}

test('reset returns the car to a road, upright and still', () => {
  launch({ x: 300, y: 150, z: 100, speed: 40 });
  car.up.set(0, -1, 0);
  returnToRoad();
  const { x, y, z } = car.position;
  assert.ok(abs(y - surfaceHeight(x, z, y)) < 1);
  assert.equal(car.up.y, 1);
  assert.equal(car.velocity.length(), 0);
});

test('ten minutes of careless driving never breaks the physics', () => {
  // Repeatable: a failure names the second it happened, and happens there every time.
  const random = createRandom(2024);
  releaseAll();
  placeAtStart();
  for (let second = 0; second < 600; second++) {
    if (second % 60 === 0 && second) {
      const z = random() * 2100;
      launch({ x: (random() - 0.5) * 900, y: 60, z, yaw: random() * 6 });
    }
    controls.gas = true;
    controls.left = random() < 0.4;
    controls.right = random() < 0.4;
    controls.boost = random() < 0.3;
    controls.drift = random() < 0.2;
    controls.dive = random() < 0.1;
    run(1, () => {
      const { x, y, z } = car.position;
      const sane = Number.isFinite(x + y + z + car.velocity.length() + car.yaw);
      assert.ok(sane, `not a number at second ${second}`);
      assert.ok(car.bigZero || y >= terrainHeight(x, z) - 0.01, `underground at ${second}`);
      assert.ok(y < 460, `lost in the sky at ${second}`);
    });
  }
});
