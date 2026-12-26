import assert from 'node:assert/strict';
import { test } from 'node:test';
import { car } from '../src/car/car.js';
import { controls } from '../src/controls.js';
import { headingTo, wrapAngle } from '../src/math.js';
import { decks, isInsideBank } from '../src/world/colliders.js';
import { dustDevils } from '../src/world/dustDevils.js';
import { highways } from '../src/world/highways.js';
import { LAKE, fountainFlow, isInLake, updateFountains } from '../src/world/strip/fountainLake.js';
import { LED_SPHERE } from '../src/world/strip/ledSphere.js';
import { MALL } from '../src/world/strip/mall.js';
import { TOWER } from '../src/world/strip/observationTower.js';
import { terrainHeight } from '../src/world/terrain.js';
import { STRIP_LEVEL, launch, peak, record, run } from './helpers.js';

const { PI, abs, atan2, cos, hypot, max, sin } = Math;

const airTime = () => car.airTime;
const height = () => car.position.y;

/** Every ramp that throws the car into the air. The last deck of the truck is nearly flat. */
const ramps = decks.filter((deck) => !deck.isHighway && deck.endY - deck.startY > 3);
const nameOf = (ramp) => `ramp at ${ramp.x.toFixed()}, ${ramp.z.toFixed()}`;

function takeRamp(ramp, { speed, side = 0, skew = 0 }) {
  const { sin: s, cos: c, length, width } = ramp;
  const yaw = atan2(s, c);
  launch(
    {
      x: ramp.x - s * length * 0.45 + c * width * side,
      y: ramp.startY + (ramp.endY - ramp.startY) * 0.05 + 0.1,
      z: ramp.z - c * length * 0.45 - s * width * side,
      yaw,
      speed,
      heading: yaw + skew,
    },
    { gas: true },
  );
}

test('there are ramps to test', () => assert.equal(ramps.length, 6));

test('the car leaves every ramp without twisting', () => {
  for (const ramp of ramps) {
    for (const speed of [22, 45]) {
      for (const side of [-0.33, 0, 0.33]) {
        for (const skew of [-0.06, 0, 0.06]) {
          takeRamp(ramp, { speed, side, skew });
          let worst = 0;
          run(5, () => {
            const { x, y, z } = car.position;
            const justLaunched = car.airTime > 0.05 && car.airTime < 1.2;
            if (!justLaunched || y < terrainHeight(x, z) + 2) return;
            const { velocity, forward, up } = car;
            const across = hypot(velocity.x, velocity.z) || 1;
            const turn = atan2(forward.x, forward.z) - atan2(velocity.x, velocity.z);
            const lean = (up.x * velocity.z - up.z * velocity.x) / across;
            worst = max(worst, abs(wrapAngle(turn)), abs(lean));
          });
          assert.ok(worst < 0.15, `${nameOf(ramp)}: ${worst.toFixed(2)} rad at ${speed} m/s`);
        }
      }
    }
  }
});

test('no ramp throws the car into a building', () => {
  for (const ramp of ramps) {
    for (const [speed, boost] of [
      [20, false],
      [40, false],
      [50, true],
    ]) {
      takeRamp(ramp, { speed });
      controls.boost = boost;
      let flying = false;
      run(9, () => {
        const before = hypot(car.velocity.x, car.velocity.z);
        const wasFlying = car.airTime > 0.3;
        flying ||= wasFlying;
        if (flying && !wasFlying) return true; // landed
        run(1 / 120);
        const lost = before - hypot(car.velocity.x, car.velocity.z);
        const where = car.position.toArray().map(Math.round);
        assert.ok(!wasFlying || lost < 8, `${nameOf(ramp)} at ${speed} m/s: hit at ${where}`);
        return false;
      });
      assert.ok(flying, `${nameOf(ramp)} gave no air at ${speed} m/s`);
    }
  }
});

test('clears the canyon', () => {
  const lip = terrainHeight(-20, -70);
  launch({ x: -20, y: lip, z: -70, speed: 48 }, { gas: true });
  let lowest = Infinity;
  run(3.2, () => {
    lowest = Math.min(lowest, height() - lip);
  });
  assert.ok(car.position.z > 75);
  assert.ok(lowest > -6);
});

const flights = [
  ['dive flips forwards', { dive: true }, () => car.flips > 4],
  ['brake flips backwards', { brake: true }, () => car.flips < -4],
  [
    'the phone brake spins, not rolls',
    { brake: true, slide: true, left: true },
    () => car.rolls === 0,
  ],
  ['left spins left', { left: true }, () => car.spins > 3],
  ['drift and left rolls left', { left: true, drift: true }, () => car.rolls < -5],
];
for (const [name, held, check] of flights) {
  test(`in the air, ${name}`, () => {
    launch({ x: 0, y: 160, z: -300, speed: 45 }, held);
    run(2.4);
    assert.ok(check());
  });
}

test('steering waits a moment after take-off', () => {
  launch({ x: 0, y: 160, z: -300, speed: 45 }, { left: true });
  run(0.3);
  assert.ok(abs(car.spins) < 0.02);
});

test('with the controls let go, the car levels out', () => {
  launch({ x: 0, y: 300, z: -300, speed: 45 });
  car.up.set(1, 0, 0);
  run(3);
  assert.ok(abs(car.up.x) < 0.2 && car.up.y > 0.5); // no lean, though the nose may drop
});

test('a clean flip is announced, and a roof landing is a wipe-out', () => {
  const landings = record('landed', () => {
    launch({ x: 0, y: 5, z: 1000, speed: 50 });
    car.flips = 2 * PI;
    run(6);
  });
  assert.equal(landings[0][0].trick.text, 'front flip');
  assert.equal(landings[0][0].clean, true);

  const messages = record('message', () => {
    launch({ x: 0, y: 2, z: 1000, speed: 10 }); // about to touch down
    car.up.set(0, -1, 0);
    car.airTime = 0.4;
    car.grounded = false;
    run(1);
  });
  assert.deepEqual(messages[0], ['Wrong way up']);
});

test('a dust devil whirls the car round, then throws it on the way it was going', () => {
  for (const { x, z } of dustDevils) {
    for (const yaw of [0, 2, 4]) {
      const ground = terrainHeight(x, z);
      launch({ x: x - 10 * sin(yaw), y: ground + 3, z: z - 10 * cos(yaw), yaw, speed: 30 });
      let turned = 0;
      let before = car.yaw;
      let heading;
      run(3, () => {
        const caught = car.twister || car.devilTime > 0;
        if (!caught) heading = atan2(car.velocity.x, car.velocity.z);
        turned += abs(wrapAngle(car.yaw - before));
        before = car.yaw;
        return car.devilTime > 0; // thrown
      });
      assert.ok(turned > 6 * PI, `only turned ${turned}`);
      assert.ok(abs(wrapAngle(atan2(car.velocity.x, car.velocity.z) - heading)) < 0.1);
      const top = peak(6, height) - ground;
      assert.ok(top > 35 && top < 100, `rose ${top}`);
      assert.equal(car.twister, null);
    }
  }
});

test('highway banks are solid from underneath', () => {
  const [line] = highways;
  const from = line.findIndex((point) => point.y - terrainHeight(point.x, point.z) > 12);
  const { x, z } = line[from];
  const yaw = headingTo(line[from], line[from - 1]);
  launch({ x, y: terrainHeight(x, z) + 0.1, z, yaw, speed: 20 }, { gas: true });
  run(5, () => {
    const { position } = car;
    assert.ok(!isInsideBank(position.x, position.z, position.y));
  });
});

test('the boulevard leads into the elevator, and off the top', () => {
  launch({ x: 0, z: 850 }, { gas: true });
  let rode = false;
  run(60, () => {
    rode ||= Boolean(car.elevator);
    return rode && !car.elevator;
  });
  assert.ok(height() > TOWER.deckY);
  assert.ok(peak(12, airTime) > 4);
});

test('the LED sphere is solid from every side', () => {
  const { x, y, z, radius } = LED_SPHERE;
  for (let i = 0; i < 8; i++) {
    const yaw = (i * PI) / 4;
    launch({ x: x - sin(yaw) * 100, z: z - cos(yaw) * 100, yaw, speed: 42 }, { gas: true });
    run(3);
    const { position } = car;
    assert.ok(hypot(position.x - x, position.y - y, position.z - z) > radius - 2);
  }
});

test('the pyramid can be driven up', () => {
  launch({ x: 175, z: 820, speed: 50 }, { gas: true });
  assert.ok(peak(9, height) > 120);
});

test('jumping the lake starts the fountains and keeps the car dry', () => {
  for (const side of [-1, 1]) {
    const yaw = side < 0 ? 0 : PI;
    launch({ x: LAKE.x, z: LAKE.z + side * 130, yaw, speed: 50 }, { gas: true });
    let shows = 0;
    run(6, () => {
      if (updateFountains(1 / 120, 0, car.position)) shows++;
      const { x, y, z } = car.position;
      assert.ok(y > 0 || !isInLake(x, z), 'landed in the water');
    });
    assert.equal(shows, 1);
    for (let i = 0; i < 20; i++) updateFountains(1, 0, { x: 0, y: 0, z: 0 }); // let it finish
  }
});

test('the fountains rise while the car is still on the ramp', () => {
  const foot = { x: LAKE.x, y: STRIP_LEVEL, z: LAKE.z - LAKE.halfLength - 35 };
  assert.equal(updateFountains(0.1, 0, foot), true);
  for (let i = 0; i < 7; i++) updateFountains(0.1, 0, foot);
  assert.equal(fountainFlow(), 1);
  for (let i = 0; i < 20; i++) updateFountains(1, 0, { x: 0, y: 0, z: 0 });
  assert.equal(fountainFlow(), 0);
});

test('the mall can be driven straight through', () => {
  const x = MALL.x + 6;
  launch({ x, z: 1640, speed: 30 }, { gas: true });
  run(7, () => {
    if (abs(car.position.z - MALL.z) < 70) assert.ok(abs(car.position.x - x) < 3);
  });
  assert.ok(car.position.z > MALL.z + MALL.halfLength);
});

test('the big wheel has solid legs', () => {
  launch({ x: -290, z: 1455, yaw: -PI / 2, speed: 25, y: STRIP_LEVEL }, { gas: true });
  const thuds = record('thud', () => run(2));
  assert.equal(thuds.length > 0, true);
  assert.ok(car.position.x > -323);
});
