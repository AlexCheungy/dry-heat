/** The ride up the observation tower. */
import { lerp, smoothstep, wrapAngle } from '../math.js';
import { UP } from '../world/scene.js';
import { TOWER } from '../world/strip/observationTower.js';
import { car, carEvents, faceAlong } from './car.js';

const { PI, hypot } = Math;

const RIDE_SECONDS = 7;

export function tryEnterElevator() {
  const { x, y, z } = car.position;
  if (hypot(x - TOWER.x, z - TOWER.z) >= 6 || y >= 4) return;
  car.elevator = { progress: 0 };
  carEvents.message('Going up');
}

export function rideElevator(dt) {
  const { elevator, position } = car;
  elevator.progress += dt / RIDE_SECONDS;
  position.set(
    lerp(position.x, TOWER.x, 0.03),
    lerp(-0.9, TOWER.deckY + 0.1, smoothstep(0, 1, elevator.progress)),
    lerp(position.z, TOWER.z, 0.03),
  );
  car.velocity.set(0, 0, 0);
  car.airTime = 0;
  car.grounded = true;
  car.up.lerp(UP, 0.05).normalize();
  faceAlong(car.yaw + wrapAngle(PI - car.yaw) * dt * 1.5); // turn to face back down the Strip

  if (elevator.progress >= 1) {
    car.elevator = null;
    car.nitro = 1;
    carEvents.message('Top floor. Floor it');
  }
}
