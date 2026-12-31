import assert from 'node:assert/strict';
import { test } from 'node:test';
import { car, placeCar } from '../src/car/car.js';
import { PHYSICS_STEP } from '../src/car/constants.js';
import { createCarView } from '../src/ui/carView.js';

test('vertical travel stays uniform between physics ticks without changing the simulated pose', () => {
  for (const speed of [-90, 90]) {
    placeCar(0, 100, 0, 0);
    const view = createCarView(car);
    let remainder = 0;
    let previous = 100;
    for (let i = 0; i < 90; i++) {
      const frame = 1 / 144;
      remainder += frame;
      while (remainder >= PHYSICS_STEP) {
        view.capture();
        car.position.y += speed * PHYSICS_STEP;
        remainder -= PHYSICS_STEP;
      }
      const physicsY = car.position.y;
      const rendered = view.sample(remainder / PHYSICS_STEP);
      assert.equal(car.position.y, physicsY);
      if (i > 1) assert.ok(Math.abs(rendered.position.y - previous - speed * frame) < 1e-8);
      previous = rendered.position.y;
    }
    placeCar(100, 0, 0, 0);
    view.capture();
    assert.equal(view.sample(0.1).position.y, 0);
  }
});
