import assert from 'node:assert/strict';
import { test } from 'node:test';
import { car } from '../src/car/car.js';
import { tracks } from '../src/world/strip/tracks.js';
import { launch, run } from './helpers.js';

function fall(x, y, z, vertical, speed = 0, yaw = 0) {
  launch({ x, y, z, speed, yaw });
  car.grounded = false;
  car.launched = true;
  car.velocity.y = vertical;
}

test('fast vertical impacts on both sides of the thin Eiffel ramp', () => {
  fall(-125, 29, 1555, -180);
  run(0.15);
  assert.ok(car.position.y >= 15.4 && car.position.y < 16.6);
  fall(-125, 6, 1555, 150);
  run(0.09);
  assert.ok(car.position.y < 13 && car.velocity.y < 0);
});

test('casino ribbons accept a landing mid-span and block an upward hit', () => {
  for (const track of tracks) {
    const { point, forward } = track.frames.find(
      (f) => f.point.y > 16 && Math.abs(f.forward.y) < 0.5,
    );
    const yaw = Math.atan2(forward.x, forward.z);
    fall(point.x, point.y + 9, point.z, -100, 12, yaw);
    run(0.18, () => !!car.trackRide);
    assert.equal(car.trackRide?.track.name, track.name);
    fall(point.x, point.y - 8, point.z, 120);
    run(0.09);
    assert.ok(!car.trackRide && car.position.y < point.y - 1 && car.velocity.y < 0, track.name);
  }
});

test('a high speed airborne car cannot cross the thin Excalibur sign', () => {
  fall(-58, 28, 1043, 0, 115, -Math.PI / 2);
  run(0.12);
  assert.ok(car.position.x > -66 && car.velocity.x > 0);
});

test('the big wheel rim is solid high above its legs', () => {
  fall(-340, 157, 1500, 0, 110, Math.PI / 2);
  run(0.16);
  assert.ok(car.position.x < -330 && car.velocity.x < 0);
});
