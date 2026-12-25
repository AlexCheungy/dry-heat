import { car, carEvents, placeCar } from '../src/car/car.js';
import { PHYSICS_STEP } from '../src/car/constants.js';
import { stepCar } from '../src/car/physics.js';
import { controls, releaseAll } from '../src/controls.js';
import { buildWorld } from '../src/world/index.js';
import { PLAIN } from '../src/world/terrain.js';

buildWorld();

/** Just above the flat ground of the Strip. */
export const STRIP_LEVEL = PLAIN + 0.1;

/** Puts the car somewhere, moving forwards at `speed`, with only the given controls held. */
export function launch({ x, y = STRIP_LEVEL, z, yaw = 0, speed = 0, heading = yaw }, held = {}) {
  releaseAll();
  placeCar(x, y, z, heading);
  car.velocity.set(Math.sin(yaw) * speed, 0, Math.cos(yaw) * speed);
  Object.assign(car, { steer: 0, nitro: 1, devilTime: 0, driftTime: 0 });
  Object.assign(controls, held);
}

/** Advances the physics, calling `check` after every step. Stops early if it returns true. */
export function run(seconds, check = () => false) {
  for (let i = 0; i < seconds / PHYSICS_STEP; i++) {
    stepCar(PHYSICS_STEP);
    if (check()) return;
  }
}

/** Highest value of `measure()` over the next few seconds. */
export function peak(seconds, measure) {
  let highest = -Infinity;
  run(seconds, () => {
    highest = Math.max(highest, measure());
  });
  return highest;
}

/** Collects car events of one kind while `action` runs. */
export function record(event, action) {
  const seen = [];
  const original = carEvents[event];
  carEvents[event] = (...details) => seen.push(details);
  try {
    action();
  } finally {
    carEvents[event] = original;
  }
  return seen;
}
