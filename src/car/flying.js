/** Movement in the air, and judging the landing. */
import * as THREE from 'three';
import { controls } from '../controls.js';
import { clamp, ease, smoothstep } from '../math.js';
import { UP } from '../world/scene.js';
import { car, carEvents, faceAlong } from './car.js';
import { describeTrick } from './tricks.js';

const { abs, atan2, cos, exp, hypot, max, sin } = Math;

const CEILING = 420;
const MAX_BOOST_SPEED = 118;
const TURN_SPEED = { pitch: 3.7, turn: 2.9, roll: 5.2 }; // radians per second

const axis = new THREE.Vector3();
const flightPath = new THREE.Vector3();
const levelUp = new THREE.Vector3();
const left = new THREE.Vector3();
const correction = new THREE.Vector3();
const rotation = new THREE.Quaternion();

/** Turns the car round an axis. */
function rotate(around, angle) {
  rotation.setFromAxisAngle(axis.copy(around), angle);
  car.forward.applyQuaternion(rotation);
  car.up.applyQuaternion(rotation);
}

/** Flips, spins and rolls the car. Returns true while the player is pitching or rolling it. */
function applyAirControls(dt, authority) {
  const response = ease(6, dt);
  const pitch = (controls.dive ? 1 : 0) - (controls.brake ? 1 : 0);
  const rolling = controls.drift;

  const approach = (rate, target) => rate + (target * authority - rate) * response;
  car.pitchRate = approach(car.pitchRate, pitch * TURN_SPEED.pitch);
  car.turnRate = approach(car.turnRate, rolling ? 0 : car.steer * TURN_SPEED.turn);
  car.rollRate = approach(car.rollRate, rolling ? -car.steer * TURN_SPEED.roll : 0);

  left.crossVectors(car.up, car.forward).normalize();
  rotate(left, car.pitchRate * dt);
  rotate(car.up, car.turnRate * dt);
  rotate(car.forward, car.rollRate * dt);
  car.flips += car.pitchRate * dt;
  car.spins += car.turnRate * dt;
  car.rolls += car.rollRate * dt;

  return controls.dive || controls.brake || (rolling && abs(car.steer) > 0.1);
}

/** Steering also bends the flight path a little. */
function bendFlightPath(dt, authority) {
  const angle = car.steer * 0.5 * authority * dt;
  const { x, z } = car.velocity;
  car.velocity.x = x * cos(angle) + z * sin(angle);
  car.velocity.z = z * cos(angle) - x * sin(angle);
}

/** With the controls let go, the car eases level with its flight path. */
function levelOut(dt) {
  flightPath.copy(car.velocity).normalize();
  left.crossVectors(UP, flightPath).normalize();
  levelUp.crossVectors(flightPath, left);
  if (levelUp.y < 0.5) levelUp.copy(UP);
  correction.crossVectors(car.up, levelUp);
  const size = correction.length();
  if (size <= 0.001) return;
  const angle = atan2(size, car.up.dot(levelUp));
  rotate(correction.multiplyScalar(1 / size), angle * ease(1.7, dt));
}

export function fly(dt, boosting) {
  const { velocity } = car;
  car.airTime += dt;
  if (!car.launched && car.airTime > 0.1) {
    car.launched = true;
    if (velocity.y > 4) velocity.y *= 1.2; // exaggerate proper jumps, not bumps
  }

  // The controls wait 0.3 s after take-off and then build up, so small hops stay straight.
  const authority = smoothstep(0.3, 0.9, car.airTime);
  if (!applyAirControls(dt, authority)) levelOut(dt);
  car.up.normalize();
  car.forward.addScaledVector(car.up, -car.forward.dot(car.up)).normalize();
  if (hypot(car.forward.x, car.forward.z) > 0.35 && car.up.y > 0) {
    car.yaw = atan2(car.forward.x, car.forward.z);
  }

  if (!controls.drift) bendFlightPath(dt, authority);
  if (controls.dive) velocity.y -= 6 * dt;
  if (boosting && velocity.length() < MAX_BOOST_SPEED) {
    velocity.addScaledVector(car.forward, 34 * dt);
  }
  if (car.position.y > CEILING && velocity.y > 0) velocity.y *= exp(-3 * dt);
  const gravity = abs(velocity.y) < 6 ? 10.7 : 16; // softer near the top, for hang time
  velocity.y -= gravity * (controls.brake ? 0.75 : 1) * dt;
}

function wipeOut(groundNormal) {
  const { velocity } = car;
  velocity.multiplyScalar(0.5);
  velocity.y = max(0, velocity.y) + 5;
  car.up.copy(groundNormal);
  faceAlong(hypot(velocity.x, velocity.z) > 1 ? atan2(velocity.x, velocity.z) : car.yaw);
  Object.assign(car, { airTime: 0, launched: false, flips: 0, spins: 0, rolls: 0 });
  carEvents.dust(34, { up: 8, spread: 12 });
  carEvents.thud(18);
  carEvents.message('Wrong way up');
}

/** Judges a landing. Returns false if the car bounced off its roof and is still in the air. */
export function touchDown(groundNormal) {
  const { airTime, velocity } = car;
  controls.dive = false;
  car.pitchRate = car.turnRate = car.rollRate = 0;
  if (airTime < 0.35) return true;

  const uprightness = car.up.dot(groundNormal);
  if (uprightness < 0.25) {
    wipeOut(groundNormal);
    return false;
  }
  car.settleTime = 0.6;
  if (airTime > 0.8) {
    const trick = describeTrick(car);
    const clean = uprightness > 0.94;
    car.nitro = clamp(car.nitro + airTime * 0.12 + trick.score * 0.12);
    if (clean && trick.score) {
      velocity.x *= 1.1;
      velocity.z *= 1.1;
    }
    carEvents.landed({ airTime, trick, clean });
  }
  return true;
}
