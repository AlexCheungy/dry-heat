/** Movement on the ground: grip, engine, brakes, drifting and the feel of the slope. */
import * as THREE from 'three';
import { controls } from '../controls.js';
import { clamp, ease, wrapAngle } from '../math.js';
import { surfaceHeight } from '../world/colliders.js';
import { boostPads } from '../world/highways.js';
import { roadDistance, terrainHeight } from '../world/terrain.js';
import { car, carEvents } from './car.js';
import { GRAVITY, WHEEL_RADIUS } from './constants.js';

const { abs, atan2, cos, exp, hypot, max, min, sin } = Math;

const TOP_SPEED = { sand: 65, road: 70, boost: 100 }; // metres per second

const forward = new THREE.Vector3();
const left = new THREE.Vector3();

/**
 * Slope through three heights `gap` apart. A side that drops off an edge is ignored, so the
 * car leaves a ramp at the ramp's own angle instead of twisting towards the ground below.
 */
function slopeThrough(behind, here, ahead, gap, travel) {
  const back = (here - behind) / gap;
  const front = (ahead - here) / gap;
  const backIsGround = abs(back) < 2.4;
  const frontIsGround = abs(front) < 2.4;
  if (backIsGround && frontIsGround) {
    if (abs(back - front) <= 0.9) return (back + front) / 2;
    return travel > 0 ? back : front; // a sharp crest: keep the side we came from
  }
  if (backIsGround) return back;
  return frontIsGround ? front : 0;
}

/** Fills `normal` with the direction the ground faces and returns its height. */
export function readGround(normal) {
  const { x, y, z } = car.position;
  const { velocity } = car;
  const gap = 0.7;
  const here = surfaceHeight(x, z, y);
  const slopeX = slopeThrough(
    surfaceHeight(x - gap, z, y),
    here,
    surfaceHeight(x + gap, z, y),
    gap,
    velocity.x,
  );
  const slopeZ = slopeThrough(
    surfaceHeight(x, z - gap, y),
    here,
    surfaceHeight(x, z + gap, y),
    gap,
    velocity.z,
  );
  normal.set(-slopeX, 1, -slopeZ).normalize();
  return here;
}

/** New forward speed after the engine, boost pads and brakes. */
function applyPedals(speed, dt, { boosting, onDeck, sliding }) {
  const { x, z } = car.position;
  const onRoad = onDeck || roadDistance(x, z) < 9;
  const cruising = onRoad ? TOP_SPEED.road : TOP_SPEED.sand;
  const topSpeed = boosting ? TOP_SPEED.boost : cruising;

  if (controls.gas || boosting) speed += (boosting ? 46 : 27) * max(0, 1 - speed / topSpeed) * dt;
  else speed *= exp(-0.35 * dt);
  // Speed left over from nitro or a boost pad fades gradually.
  if (speed > topSpeed) speed = topSpeed + (speed - topSpeed) * exp(-0.4 * dt);

  if (onDeck) {
    for (const pad of boostPads) {
      const onPad = abs(x - pad.x) < 11 && abs(z - pad.z) < 7;
      if (onPad && forward.x * pad.direction > 0.6 && speed < 82) speed += 75 * dt;
    }
  }
  // A slide already scrubs off speed: braking too would end it at once.
  if (controls.brake && !sliding) {
    if (speed > 1) speed -= 42 * dt;
    else if (speed > -15) speed = max(-15, speed - 18 * dt); // reverse
  }
  return speed;
}

/** For a moment after landing, the car swings to face the way it is moving. */
function forgiveCrookedLanding(dt) {
  if (car.settleTime <= 0) return;
  car.settleTime -= dt;
  const { x, z } = car.velocity;
  const crookedness = wrapAngle(atan2(x, z) - car.yaw);
  if (hypot(x, z) > 8 && abs(crookedness) < 1.9) car.yaw += crookedness * 7 * dt;
}

/** Stops the car sinking in, with a thump if it came down hard. */
function hitGround(sinkSpeed, groundHeight) {
  if (car.position.y > groundHeight + 0.02 || sinkSpeed >= 0) return sinkSpeed;
  if (sinkSpeed >= -7) return 0;
  car.bounceSpeed -= min(9, -sinkSpeed * 0.45);
  carEvents.dust(14, { up: 4, spread: 9 });
  carEvents.thud(-sinkSpeed);
  return -sinkSpeed * 0.12;
}

export function drive(dt, boosting, normal, groundHeight) {
  const { position, velocity } = car;
  // Lay the heading onto the slope.
  const uphill = sin(car.yaw) * normal.x + cos(car.yaw) * normal.z;
  forward.set(sin(car.yaw), 0, cos(car.yaw)).addScaledVector(normal, -uphill).normalize();
  left.crossVectors(normal, forward);

  let forwardSpeed = velocity.dot(forward);
  let sideSpeed = velocity.dot(left);
  let normalSpeed = velocity.dot(normal);

  const onDeck = groundHeight > terrainHeight(position.x, position.z) + 0.5;
  const sliding = controls.slide && abs(car.steer) > 0.3 && forwardSpeed > 12;
  forwardSpeed = applyPedals(forwardSpeed, dt, { boosting, onDeck, sliding });

  const drifting = sliding || (controls.drift && abs(forwardSpeed) > 12);
  if (drifting) forwardSpeed *= exp(-0.22 * dt);
  forgiveCrookedLanding(dt);
  sideSpeed *= exp(-(drifting || car.settleTime > 0 ? 1.5 : 7) * dt);

  const steering = (drifting ? 2.5 : 1.9) * clamp(forwardSpeed / 13, -1, 1);
  car.yaw += ((car.steer * steering) / (1 + abs(forwardSpeed) / 75)) * dt;
  car.driftTime = drifting && abs(sideSpeed) > 5 ? car.driftTime + dt : 0;
  if (car.driftTime) car.nitro = min(1, car.nitro + dt * 0.3);

  normalSpeed = hitGround(normalSpeed, groundHeight);

  velocity
    .copy(forward)
    .multiplyScalar(forwardSpeed)
    .addScaledVector(left, sideSpeed)
    .addScaledVector(normal, normalSpeed);
  velocity.y -= GRAVITY * dt;
  car.wheelAngle += (forwardSpeed * dt) / WHEEL_RADIUS;
  car.up.lerp(normal, ease(11, dt)).normalize();
  car.forward.copy(forward);
  car.airTime = car.flips = car.spins = car.rolls = 0;
  car.launched = false;
}
