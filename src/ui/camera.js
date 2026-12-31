/** The camera: a slow sway behind the menu, and a chase view while driving. */
import * as THREE from 'three';
import { speedOf } from '../car/car.js';
import { ease, lerp } from '../math.js';
import { reducedMotion } from '../settings.js';
import { surfaceHeight } from '../world/colliders.js';
import { UP } from '../world/scene.js';
import { terrainHeight } from '../world/terrain.js';

const { PI, cos, hypot, max, min, sin } = Math;

const MAX_DISTANCE = 21;

export const camera = new THREE.PerspectiveCamera(62, 1, 0.4, 7500);

const wanted = new THREE.Vector3();
const lookingAt = new THREE.Vector3();
const heading = new THREE.Vector3();
let jumpToCar = true;

/** Skips the smoothing on the next frame, for when the car has been moved. */
export function snapCamera() {
  jumpToCar = true;
}

export function resizeCamera(width, height) {
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
}

function showMenuView(car, clock) {
  const { x, y, z } = car.position;
  const angle = PI + 0.5 + (reducedMotion ? 0 : sin(clock * 0.12) * 0.16);
  camera.position.set(x + sin(angle) * 12, 0, z + cos(angle) * 12);
  const groundHeight = terrainHeight(camera.position.x, camera.position.z);
  camera.position.y = max(groundHeight + 1.8, y + 3);
  camera.up.copy(UP);
  // Leave room for the text: beside the car on wide screens, below it on tall ones.
  const isWide = camera.aspect > 1;
  const shift = isWide ? -4.2 : 0;
  camera.lookAt(x + cos(angle) * shift, y + (isWide ? 0.9 : -1.5), z - sin(angle) * shift);
  camera.fov = 58;
  jumpToCar = true;
}

/** How much to look along the direction of travel rather than where the car points. */
function travelWeight(car, speed) {
  const { x, z } = car.velocity;
  if (car.airTime > 0.3 && hypot(x, z) > 4) return 1;
  const goingForward = x * sin(car.yaw) + z * cos(car.yaw) > 0;
  return speed > 6 && goingForward ? 0.35 : 0;
}

function placeBehindCar(car, speed) {
  wanted.copy(car.position);
  if (car.bigZero || car.trackRide) {
    heading.copy(car.forward);
    wanted.addScaledVector(car.forward, -10).addScaledVector(car.up, 4.6);
    return;
  }
  // In a dust devil, hold still and watch the car whirl round.
  if (!car.twister) {
    const weight = travelWeight(car, speed);
    const x = lerp(sin(car.yaw), car.velocity.x / (speed || 1), weight);
    const z = lerp(cos(car.yaw), car.velocity.z / (speed || 1), weight);
    heading.set(x, 0, z).normalize();
  }
  wanted.addScaledVector(heading, -9.5 - speed * 0.03 - min(5, car.airTime * 3));
  wanted.y += 4.3;
  wanted.y = max(wanted.y, surfaceHeight(wanted.x, wanted.z, car.position.y + 2) + 1.6);
}

function chase(car, dt) {
  const speed = speedOf(car);
  const smoothing = (rate) => (jumpToCar ? 1 : ease(rate, dt));
  const guided = car.bigZero || car.trackRide;
  const up = guided ? car.up : UP;

  placeBehindCar(car, speed);
  camera.position.lerp(wanted, smoothing(guided ? 14 : 9));
  const distance = camera.position.distanceTo(car.position);
  if (distance > MAX_DISTANCE) camera.position.lerp(car.position, 1 - MAX_DISTANCE / distance);
  const groundHeight = terrainHeight(camera.position.x, camera.position.z);
  camera.position.y = max(camera.position.y, groundHeight + 1.2);

  camera.up.lerp(up, smoothing(guided ? 12 : 5)).normalize();
  wanted.copy(car.position).addScaledVector(heading, 7).addScaledVector(up, 2);
  lookingAt.lerp(wanted, smoothing(14));
  camera.lookAt(lookingAt);
  const fov = reducedMotion ? 62 : 60 + min(26, speed * 0.33); // widens with speed
  camera.fov += (fov - camera.fov) * ease(4, dt);
  jumpToCar = false;
}

export function updateCamera({ dt, clock, car, driving }) {
  if (driving) chase(car, dt);
  else showMenuView(car, clock);
  camera.updateProjectionMatrix();
}
