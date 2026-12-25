/** Advances the car by one physics step. */
import * as THREE from 'three';
import { controls } from '../controls.js';
import { ease } from '../math.js';
import { surfaceHeight } from '../world/colliders.js';
import { DEVIL_HEIGHT, dustDevils } from '../world/dustDevils.js';
import { isInLake } from '../world/strip/fountainLake.js';
import { terrainHeight } from '../world/terrain.js';
import { rideBigZero, tryEnterBigZero } from './bigZeroRide.js';
import { car, carEvents, speedOf } from './car.js';
import { hitSolids, holdInsideMap, moveCar } from './collisions.js';
import { drive, readGround } from './driving.js';
import { rideElevator, tryEnterElevator } from './elevator.js';
import { fly, touchDown } from './flying.js';

const { hypot, max, min, random } = Math;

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
  car.grounded = car.position.y - groundHeight - roofClearance < 0.3;
  if (car.grounded && !wasGrounded && !touchDown(normal)) car.grounded = false;
}

function rideDustDevils(dt) {
  car.devilTime = max(0, car.devilTime - dt);
  const { position, velocity } = car;
  for (const { x, z } of dustDevils) {
    const inside = hypot(position.x - x, position.z - z) < 8;
    if (!inside || position.y - terrainHeight(x, z) >= DEVIL_HEIGHT) continue;
    velocity.y = min(27, velocity.y + 75 * dt);
    if (!car.devilTime) carEvents.message('Dust devil');
    car.devilTime = 3;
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
  if (car.bigZero) {
    rideBigZero(dt);
    return;
  }
  if (car.elevator) {
    rideElevator(dt);
    return;
  }

  const groundHeight = readGround(normal);
  checkGrounded(groundHeight);
  if (car.grounded) drive(dt, boosting, normal, groundHeight);
  else fly(dt, boosting);

  rideDustDevils(dt);
  const previousX = car.position.x;
  moveCar(dt);
  if (tryEnterBigZero(previousX)) return;

  hitSolids();
  tryEnterElevator();
  wadeThroughLake();
  holdInsideMap(dt);
  const { position } = car;
  position.y = max(position.y, surfaceHeight(position.x, position.z, position.y));
}
