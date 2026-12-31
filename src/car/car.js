/** The car's state. Everything that moves, draws or reports on the car reads this object. */
import * as THREE from 'three';
import { headingTo } from '../math.js';
import { highways } from '../world/highways.js';
import { boulevard, canyonDepth, desertRoads, spurRoad, terrainHeight } from '../world/terrain.js';

const { abs, cos, hypot, sin } = Math;

export const car = {
  position: new THREE.Vector3(),
  velocity: new THREE.Vector3(),
  up: new THREE.Vector3(0, 1, 0),
  forward: new THREE.Vector3(0, 0, 1),
  yaw: 0,
  steer: 0, // -1 full right .. 1 full left
  nitro: 0.4, // 0..1

  grounded: true,
  airTime: 0, // seconds since take-off
  launched: false, // has this jump had its extra lift yet
  settleTime: 0, // seconds of forgiving grip left after a landing
  driftTime: 0,

  // How fast the player is turning the car in the air, and how far it has turned (radians).
  pitchRate: 0,
  turnRate: 0,
  rollRate: 0,
  flips: 0,
  spins: 0,
  rolls: 0,

  // Set while something else is moving the car. See bigZeroRide.js, elevator.js and twister.js.
  bigZero: null,
  trackRide: null,
  bigZeroLaps: 0,
  elevator: null,
  twister: null,
  devilTime: 0, // seconds until a dust devil can catch the car again

  // For drawing only.
  wheelAngle: 0,
  bounce: 0,
  bounceSpeed: 0,
};

export const speedOf = ({ velocity }) => velocity.length();

/**
 * Lets the interface react without the physics knowing about the page. main.js replaces
 * these. They do nothing in tests.
 */
export const carEvents = {
  message: () => {},
  thud: () => {}, // (impact speed)
  dust: () => {}, // (count, { color, up, spread })
  landed: () => {}, // ({ airTime, trick, clean })
};

export function faceAlong(yaw) {
  car.yaw = yaw;
  car.forward.set(sin(yaw), 0, cos(yaw));
}

/** Stops the car dead, upright, at a position and heading. */
export function placeCar(x, y, z, yaw) {
  car.position.set(x, y, z);
  car.velocity.set(0, 0, 0);
  car.up.set(0, 1, 0);
  faceAlong(yaw);
  Object.assign(car, {
    grounded: true,
    airTime: 0,
    launched: false,
    settleTime: 0,
    pitchRate: 0,
    turnRate: 0,
    rollRate: 0,
    flips: 0,
    spins: 0,
    rolls: 0,
    bigZero: null,
    trackRide: null,
    elevator: null,
    twister: null,
  });
}

export function placeAtStart() {
  const start = spurRoad[3];
  const y = terrainHeight(start.x, start.z) + 0.6;
  placeCar(start.x, y, start.z, headingTo(start, spurRoad[4]));
}

/** Puts the car back on the nearest road or highway. */
export function returnToRoad() {
  let nearest = Infinity;
  let spot;
  for (const road of [...desertRoads, boulevard, ...highways]) {
    const isHighway = highways.includes(road);
    for (let i = 0; i < road.length - 1; i++) {
      const point = road[i];
      if (!isHighway && canyonDepth(point.x, point.z) > 0.2) continue;
      const y = isHighway ? point.y : terrainHeight(point.x, point.z);
      const across = hypot(point.x - car.position.x, point.z - car.position.z);
      const distance = across + abs(y - car.position.y) * 2; // prefer the same level
      if (distance >= nearest) continue;
      nearest = distance;
      spot = { point, y, next: road[i + 1] };
    }
  }
  placeCar(spot.point.x, spot.y + 0.6, spot.point.z, headingTo(spot.point, spot.next));
}
