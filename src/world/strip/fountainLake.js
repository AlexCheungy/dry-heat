/** The hotel lake: a ramp at each end, and a fountain show when you take one. */
import * as THREE from 'three';
import { clamp, smoothstep } from '../../math.js';
import { addBuilding, addRamp } from '../parts.js';
import {
  addInstances,
  addMesh,
  box,
  cone,
  materials,
  neon,
  placementMatrix,
  sphere,
  torus,
} from '../scene.js';
import { PLAIN } from '../terrain.js';
import { hotelWalls } from './boulevard.js';

const { PI, abs, cos, max, sin } = Math;

export const LAKE = { x: 105, z: 1345, halfWidth: 46, halfLength: 58 };

const SHOW_SECONDS = 16;
const RISE_SECONDS = 0.7;
const FALL_SECONDS = 1.5;
const RAMP_CENTRE = LAKE.halfLength + 19; // distance of each ramp from the middle of the lake

const jets = []; // {x, z, height, delay}
let spray;
let timeLeft = 0;
let flow = 0; // from 0, off, to 1, full height

export const isInLake = (x, z) =>
  (x - LAKE.x) ** 2 / LAKE.halfWidth ** 2 + (z - LAKE.z) ** 2 / LAKE.halfLength ** 2 < 1;

function placeJets() {
  const { x, z, halfWidth, halfLength } = LAKE;
  for (let i = 0; i < 46; i++) {
    const angle = (i / 45) * 2 * PI;
    jets.push({
      x: x + cos(angle) * halfWidth * 0.72,
      z: z + sin(angle) * halfLength * 0.76,
      height: 14,
      delay: angle * 2,
    });
  }
  for (let i = 0; i < 25; i++) {
    jets.push({
      x: x - halfWidth * 0.3 + sin(i * 0.26) * halfWidth * 0.3,
      z: z + (i - 12) * 3.1,
      height: 24,
      delay: i * 0.5,
    });
  }
  for (let i = 0; i < 8; i++) {
    const angle = (i * PI) / 4;
    jets.push({ x: x + sin(angle) * 5, z: z + cos(angle) * 5, height: 44, delay: i * 0.2 });
  }
}

export function buildFountainLake() {
  const { x, z, halfWidth, halfLength } = LAKE;
  const { cream, gold, teal } = materials;
  const water = new THREE.MeshPhongMaterial({
    color: 0x147f8a,
    specular: 0xffd9b0,
    shininess: 80,
    polygonOffset: true,
    polygonOffsetFactor: -4,
    polygonOffsetUnits: -4,
  });
  const lake = addMesh(new THREE.CircleGeometry(1, 60), water, {
    at: [x, -0.95, z],
    shadow: false,
  });
  lake.userData.nonSolid = true;
  lake.scale.set(halfWidth, halfLength, 1);
  lake.rotation.x = -PI / 2;
  const kerb = addMesh(torus(1, 0.02, 6, 80), cream, { at: [x, -0.9, z], shadow: false });
  kerb.scale.set(halfWidth, halfLength, 30);
  kerb.rotation.x = -PI / 2;

  for (const side of [-1, 1]) {
    addRamp({
      x,
      z: z + side * RAMP_CENTRE,
      yaw: side < 0 ? 0 : PI,
      width: 16,
      length: 34,
      startY: -1.1,
      endY: 11,
    });
  }

  addBuilding(268, z, 30, 78, 84, hotelWalls.gold);
  addBuilding(276, z - 72, 28, 66, 62, hotelWalls.gold);
  addBuilding(276, z + 72, 28, 66, 62, hotelWalls.gold);
  addBuilding(236, z, 34, 12, 120, cream);
  addMesh(box(32, 3, 86), cream, { at: [268, 78, z] });
  addMesh(sphere(9, 18), teal, { at: [268, 80, z] });
  addMesh(cone(1, 12, 8), gold, { at: [268, 92, z] });

  placeJets();
  const mist = neon(0xeafcff, { transparent: true, opacity: 0.62, depthWrite: false });
  spray = addInstances(
    cone(1, 1, 8),
    mist,
    jets.map(() => (jet) => jet.scale.setScalar(0)),
    { shadow: false },
  );
  spray.userData.nonSolid = true;
}

function isOnRamp({ x, y, z }) {
  const fromRampCentre = abs(abs(z - LAKE.z) - RAMP_CENTRE);
  return abs(x - LAKE.x) < 9 && fromRampCentre < 17 && y < 16;
}

/** How far the jets are up, from 0 to 1. */
export const fountainFlow = () => flow;

/** Runs the show. Returns true on the frame that a new one starts. */
export function updateFountains(dt, clock, carPosition) {
  let started = false;
  if (isOnRamp(carPosition)) {
    started = timeLeft <= 0;
    timeLeft = SHOW_SECONDS;
  }
  if (timeLeft <= 0 && flow === 0) return started;

  timeLeft -= dt;
  flow = clamp(flow + (timeLeft > 0 ? dt / RISE_SECONDS : -dt / FALL_SECONDS));
  const power = smoothstep(0, 1, flow);
  jets.forEach(({ x, z, height, delay }, i) => {
    const dance =
      (0.35 + 0.65 * abs(sin(clock * 1.3 + delay))) * (0.75 + 0.25 * sin(clock * 3.1 + delay * 2));
    const y = max(0.02, power * height * dance);
    const width = power * (0.5 + height * 0.022);
    const place = (jet) => {
      jet.position.set(x, y / 2 + PLAIN, z);
      jet.scale.set(width, y, width);
    };
    spray.setMatrixAt(i, placementMatrix(place));
  });
  spray.instanceMatrix.needsUpdate = true;
  return started;
}
