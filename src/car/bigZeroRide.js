/** Riding the Big Zero. The car runs on rails until it completes the loop or stalls. */
import { controls } from '../controls.js';
import { clamp } from '../math.js';
import { bigZeroPoint } from '../world/highways.js';
import { BIG_ZERO } from '../world/terrain.js';
import { car, carEvents } from './car.js';
import { GRAVITY, WHEEL_RADIUS } from './constants.js';

const { PI, abs, cos, hypot, max, sin } = Math;

const HALF_TRACK = 4.6;
const LANE_CENTRE = BIG_ZERO.lane; // from the middle of the deck to the way in
const MIN_ENTRY_SPEED = 18;

/** Starts a ride if the car has just crossed the foot of the loop in the entry lane. */
export function tryEnterBigZero(previousX) {
  const { position, velocity } = car;
  const direction = velocity.x > 0 ? 1 : -1;
  const lane = -(position.z - BIG_ZERO.z) * direction;
  const crossed =
    (previousX - BIG_ZERO.x) * direction < 0 && (position.x - BIG_ZERO.x) * direction >= 0;
  const onDeck = abs(position.y - BIG_ZERO.y) < 1.5;
  const inLane = lane > LANE_CENTRE - 6.6 && lane < LANE_CENTRE + 6.6;
  if (!crossed || !onDeck || !inLane || abs(velocity.x) <= MIN_ENTRY_SPEED) return false;

  car.bigZero = {
    direction,
    angle: 0,
    speed: hypot(velocity.x, velocity.z),
    offset: clamp(lane - LANE_CENTRE, -HALF_TRACK, HALF_TRACK),
  };
  return true;
}

function enginePush() {
  if (controls.boost && car.nitro > 0) return 30;
  return controls.gas ? 13 : -2;
}

export function rideBigZero(dt) {
  const ride = car.bigZero;
  const { direction } = ride;
  const { radius } = BIG_ZERO;
  const slowdown = -GRAVITY * 0.8 * sin(ride.angle);
  ride.speed += (slowdown + enginePush() * max(0, 1 - ride.speed / 85)) * dt;
  ride.angle += (ride.speed * dt) / radius;
  ride.offset = clamp(ride.offset + car.steer * 9 * dt, -HALF_TRACK, HALF_TRACK);

  const { angle, speed } = ride;
  bigZeroPoint(direction, angle, ride.offset, car.position);
  car.forward.set(direction * cos(angle), sin(angle), 0);
  car.up.set(-direction * sin(angle), cos(angle), 0);
  car.velocity.copy(car.forward).multiplyScalar(speed);
  car.wheelAngle += (speed * dt) / WHEEL_RADIUS;
  car.yaw = (direction * PI) / 2;
  car.airTime = 0;
  car.grounded = true;

  const upsideDown = cos(angle) < 0;
  const stalled = upsideDown && speed * speed < -GRAVITY * 0.35 * radius * cos(angle);
  if (angle >= 2 * PI) {
    car.bigZero = null;
    car.bigZeroLaps++;
    car.nitro = clamp(car.nitro + 0.4);
    car.position.y = BIG_ZERO.y;
    car.up.set(0, 1, 0);
    carEvents.message('Round the Big Zero');
  } else if (stalled) {
    car.bigZero = null;
    carEvents.message('Too slow for the Zero');
  } else if (angle < 0) {
    car.bigZero = null; // rolled back out of the bottom
  }
}
