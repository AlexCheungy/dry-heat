/** Keeps the car out of solid things and inside the map. */
import * as THREE from 'three';
import { meshContact } from '../world/solids.js';
import { landOnTrack } from './trackRide.js';
import { clamp } from '../math.js';
import { buildings, circles, isInsideBank, surfaceHeight } from '../world/colliders.js';
import { LED_SPHERE } from '../world/strip/ledSphere.js';
import { car, carEvents } from './car.js';

const { hypot, max, min, sqrt } = Math;

const CAR_RADIUS = 1.5;
const CAR_HEIGHT = 2.4;
const HARD_HIT = 9; // metres per second

/** Bounces the car off a surface facing (nx, nz). `bounce` is 1 for dead, 2 for perfect. */
function bump(nx, nz, bounce) {
  const { velocity } = car;
  const approach = velocity.x * nx + velocity.z * nz;
  if (approach >= 0) return;
  velocity.x -= nx * approach * bounce;
  velocity.z -= nz * approach * bounce;
  if (approach < -HARD_HIT) {
    carEvents.thud(-approach);
    carEvents.dust(8);
  }
}

function hitCircles() {
  const { position } = car;
  for (const circle of circles) {
    const dx = position.x - circle.x;
    const dz = position.z - circle.z;
    const reach = circle.radius + CAR_RADIUS;
    const squared = dx * dx + dz * dz;
    if (squared >= reach * reach || position.y >= circle.top) continue;
    const distance = sqrt(squared) || 0.01;
    const nx = dx / distance;
    const nz = dz / distance;
    position.x = circle.x + nx * reach;
    position.z = circle.z + nz * reach;
    bump(nx, nz, 1.4);
  }
}

function hitBuildings() {
  const { position, velocity } = car;
  for (const { minX, maxX, minZ, maxZ, base, top } of buildings) {
    if (position.y > top - 1 || position.y + CAR_HEIGHT < base) continue;
    const west = position.x - minX + CAR_RADIUS;
    const east = maxX + CAR_RADIUS - position.x;
    const south = position.z - minZ + CAR_RADIUS;
    const north = maxZ + CAR_RADIUS - position.z;
    if (west <= 0 || east <= 0 || south <= 0 || north <= 0) continue;

    if (position.y < base && velocity.y > 0) {
      position.y = base - CAR_HEIGHT; // hit a ceiling
      velocity.y = 0;
      continue;
    }
    // Leave by the nearest side.
    const nearest = min(west, east, south, north);
    if (nearest === west) {
      position.x -= west;
      bump(-1, 0, 1.3);
    } else if (nearest === east) {
      position.x += east;
      bump(1, 0, 1.3);
    } else if (nearest === south) {
      position.z -= south;
      bump(0, -1, 1.3);
    } else {
      position.z += north;
      bump(0, 1, 1.3);
    }
  }
}

function hitLedSphere() {
  const { position } = car;
  const { x, y, z, radius } = LED_SPHERE;
  const dx = position.x - x;
  const dy = position.y - y;
  const dz = position.z - z;
  const across = hypot(dx, dz) || 1;
  if (hypot(dx, dy, dz) >= radius - 1.4 || across <= radius * 0.5) return;
  const wall = sqrt(max(0, radius ** 2 - dy * dy)) + 0.2; // the sphere's width at this height
  position.x = x + (dx / across) * wall;
  position.z = z + (dz / across) * wall;
  bump(dx / across, dz / across, 1.3);
}

export function hitSolids() {
  hitCircles();
  hitBuildings();
  hitLedSphere();
}

const centre = new THREE.Vector3();
const radius = CAR_HEIGHT / 2;
const bodyOffsets = [0, 1.65, -1.65];

/** Sample the cockpit, nose and tail. The centre handles driveable top faces
 * so a wheel reaching the far lip cannot end a jump early. */
function bodyContact(track = null) {
  for (const offset of bodyOffsets) {
    centre.copy(car.position).addScaledVector(car.up, radius).addScaledVector(car.forward, offset);
    const hit = meshContact(centre, car.velocity, radius, track);
    if (hit && (!offset || hit.normal.y < 0.25)) return hit;
  }
  return null;
}

/** Sweep in increments shorter than the body radius, including at full nitro. */
function sweepScenery(dt) {
  const { position, velocity } = car;
  const steps = Math.max(1, Math.ceil((velocity.length() * dt) / (radius * 0.5)));
  for (let i = 0; i < steps; i++) {
    const oldY = position.y;
    position.addScaledVector(velocity, dt / steps);
    // Use the height before each substep so a fast fall cannot skip a thin roof.
    if (position.y < oldY && !car.grounded) {
      const floor = surfaceHeight(position.x, position.z, oldY);
      if (oldY >= floor && position.y <= floor) {
        position.y = floor;
        return;
      }
    }
    const hit = bodyContact();
    if (!hit) continue;
    if (
      hit.face.highway &&
      car.grounded &&
      !isInsideBank(position.x, position.z, position.y) &&
      surfaceHeight(position.x, position.z, oldY) > oldY - 0.4
    ) {
      continue;
    }
    if (hit.face.track && landOnTrack(hit)) return;
    const { normal, point } = hit;
    // Preserve the existing suspension and launch angles on drivable surfaces.
    if (
      normal.y > 0.25 &&
      oldY > point.y - 1.6 &&
      Math.abs(surfaceHeight(point.x, point.z, point.y) - point.y) < 0.45
    ) {
      continue;
    }
    if (normal.y > 0.5) {
      const floor = surfaceHeight(position.x, position.z, oldY);
      if (Math.abs(floor - point.y) < 0.55 && oldY >= floor - 0.65) {
        position.y = Math.max(position.y, floor);
        continue;
      }
    }
    resolveContact(hit);
  }
}

function resolveContact({ point, normal }) {
  const { position, velocity } = car;
  const impact = -velocity.dot(normal);

  position.addScaledVector(normal, radius - centre.distanceTo(point) + 0.001);
  velocity.addScaledVector(normal, impact * (normal.y > 0.65 ? 1 : 1.25));
  if (impact > HARD_HIT) carEvents.thud(impact);
}

/** Keep track riders clear of other scenery without hitting their own road. */
export function checkTrackClearance(track) {
  const hit = bodyContact(track);
  if (!hit) return;
  car.trackRide = null;
  car.grounded = false;
  resolveContact(hit);
}

/** Moves the car, unless that would take it into a highway's earth bank from below. */
export function moveCar(dt) {
  const { position, velocity } = car;
  const { x, y, z } = position;
  const wasClear = !isInsideBank(x, z, y);
  sweepScenery(dt);
  if (car.trackRide) return;
  if (!wasClear || !isInsideBank(position.x, position.z, position.y)) return;
  position.x = x;
  position.z = z;
  if (velocity.length() > HARD_HIT) carEvents.thud(12);
  velocity.x *= -0.35;
  velocity.z *= -0.35;
}

/** Open desert surrounds the map: first a headwind, then a hard stop. */
export function holdInsideMap(dt) {
  const windStart = 850;
  const edge = 940;
  const { position, velocity } = car;
  const centreZ = clamp(position.z, 0, 1500);
  const outZ = position.z - centreZ;
  const distance = hypot(position.x, outZ);
  if (distance <= windStart) return;
  const wind = ((distance - windStart) * 0.9 * dt) / distance;
  velocity.x -= position.x * wind;
  velocity.z -= outZ * wind;
  if (distance > edge) {
    position.x *= edge / distance;
    position.z = centreZ + (outZ * edge) / distance;
  }
}
