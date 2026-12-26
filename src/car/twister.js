/** The ride up a dust devil: it whirls the car round, then throws it on the way it was going. */
import { lerp, smoothstep } from '../math.js';
import { UP } from '../world/scene.js';
import { DEVIL_HEIGHT, dustDevils } from '../world/dustDevils.js';
import { terrainHeight } from '../world/terrain.js';
import { car, carEvents, faceAlong } from './car.js';

const { PI, atan2, cos, hypot, max, min, random, sin } = Math;

const RIDE_SECONDS = 1.8;
const REACH = 8;
const THROW = { height: 24, up: 30, along: 35 }; // metres, then metres per second
const SPINS = 4; // of the car itself, while it also circles the funnel

export function tryEnterTwister(dt) {
  car.devilTime = max(0, car.devilTime - dt);
  if (car.devilTime) return;
  const { x, y, z } = car.position;
  const devil = dustDevils.find(
    (each) =>
      hypot(x - each.x, z - each.z) < REACH && y - terrainHeight(each.x, each.z) < DEVIL_HEIGHT,
  );
  if (!devil) return;

  const { velocity } = car;
  const heading = hypot(velocity.x, velocity.z) > 1 ? atan2(velocity.x, velocity.z) : car.yaw;
  const angle = atan2(x - devil.x, z - devil.z);
  // Circle twice, and then on to the point where the circle runs along the heading.
  const remainder = (((heading - PI / 2 - angle) % (2 * PI)) + 2 * PI) % (2 * PI);
  car.twister = {
    devil,
    heading,
    angle,
    turn: 4 * PI + remainder,
    radius: hypot(x - devil.x, z - devil.z),
    y,
    progress: 0,
  };
  Object.assign(car, { airTime: 0, flips: 0, spins: 0, rolls: 0 });
  car.pitchRate = car.turnRate = car.rollRate = 0;
  carEvents.message('Dust devil');
}

function throwCar(heading) {
  const { velocity } = car;
  const speed = max(THROW.along, hypot(velocity.x, velocity.z));
  velocity.set(sin(heading) * speed, THROW.up, cos(heading) * speed);
  // `launched`, because the throw already has its extra lift.
  Object.assign(car, { twister: null, devilTime: 3, grounded: false, launched: true });
}

export function rideTwister(dt) {
  const { twister, position } = car;
  const { devil, heading } = twister;
  twister.progress = min(1, twister.progress + dt / RIDE_SECONDS);
  const { progress } = twister;
  const gathering = progress * progress; // slow at first, fastest at the top

  const angle = twister.angle + twister.turn * gathering;
  const radius = lerp(twister.radius, 6, progress);
  position.x = devil.x + sin(angle) * radius;
  position.z = devil.z + cos(angle) * radius;
  const ground = terrainHeight(position.x, position.z);
  position.y = max(ground, twister.y + THROW.height * gathering);

  car.up.lerp(UP, 0.05).normalize();
  faceAlong(heading + SPINS * 2 * PI * smoothstep(0, 1, progress));
  if (random() < 0.3) carEvents.dust(1, { up: 6, spread: 6 });
  if (progress === 1) throwCar(heading);
}
