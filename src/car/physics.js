/** Advances the car by one physics step. */
import * as THREE from 'three';
import { controls } from '../controls.js';
import { ease } from '../math.js';
import { surfaceHeight } from '../world/colliders.js';
import { isInLake } from '../world/strip/fountainLake.js';
import { rideBigZero, tryEnterBigZero } from './bigZeroRide.js';
import { car, carEvents, speedOf } from './car.js';
import { checkTrackClearance, hitSolids, holdInsideMap, moveCar } from './collisions.js';
import { drive, readGround } from './driving.js';
import { rideElevator, tryEnterElevator } from './elevator.js';
import { fly, touchDown } from './flying.js';
import { enterTrack, rideTrack } from './trackRide.js';
import { rideTwister, tryEnterTwister } from './twister.js';

const { max, min, random } = Math;

const normal = new THREE.Vector3();

function updateSteering(dt) {
  const target = (controls.left ? 1 : 0) - (controls.right ? 1 : 0);
  car.steer += (target - car.steer) * ease(target ? 6 : 10, dt);
}

/** Burns nitro, or refills it once the button is released. Returns true while burning. */
function updateNitro(dt) {
  const boosting = controls.boost && car.nitro > 0;
  if (boosting) car.nitro = max(0, car.nitro - dt * 0.34);
  else if (!controls.boost) car.nitro = min(1, car.nitro + dt * 0.3);
  return boosting;
}

function updateSuspension(dt) {
  car.bounceSpeed += (-car.bounce * 150 - car.bounceSpeed * 11) * dt;
  car.bounce += car.bounceSpeed * dt;
}

function checkGrounded(groundHeight) {
  const wasGrounded = car.grounded;
  const roofClearance = wasGrounded ? 0 : 1.4 * (1 - car.up.y); // upturned cars land on the roof
  car.grounded = car.position.y - groundHeight - roofClearance < (wasGrounded ? 0.3 : 0.06);
  // A jump can clear a second lip by centimetres while still rising away from it.
  if (car.grounded && !wasGrounded && (car.velocity.dot(normal) > 0 || !touchDown(normal))) {
    car.grounded = false;
  }
}

function wadeThroughLake() {
  const { position, velocity } = car;
  if (position.y >= 0 || !isInLake(position.x, position.z)) return;
  velocity.multiplyScalar(0.985);
  if (speedOf(car) > 6 && random() < 0.2) {
    carEvents.dust(1, { color: [0.85, 1, 1], up: 5, spread: 4 });
  }
}

export function stepCar(dt) {
  updateSteering(dt);
  const boosting = updateNitro(dt);
  updateSuspension(dt);
  if (car.trackRide) {
    const { track } = car.trackRide;
    rideTrack(dt, boosting);
    checkTrackClearance(track);
    return;
  }
  if (car.bigZero) {
    rideBigZero(dt);
    return;
  }
  if (car.elevator) {
    rideElevator(dt);
    return;
  }
  if (car.twister) {
    rideTwister(dt);
    return;
  }

  const groundHeight = readGround(normal);
  checkGrounded(groundHeight);
  if (car.grounded) drive(dt, boosting, normal, groundHeight);
  else fly(dt, boosting);

  const { x: previousX, z: previousZ } = car.position;
  moveCar(dt);
  if (car.trackRide || enterTrack(previousX, previousZ) || tryEnterBigZero(previousX)) return;

  hitSolids();
  tryEnterElevator();
  tryEnterTwister(dt);
  wadeThroughLake();
  holdInsideMap(dt);
  const { position } = car;
  position.y = max(position.y, surfaceHeight(position.x, position.z, position.y));
}
