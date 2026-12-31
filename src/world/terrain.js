/**
 * The shape of the valley: road routes and the height of the land.
 * Units are metres. +z is north, towards the Strip, and +x is left on the minimap.
 */
import * as THREE from 'three';
import { clamp, lerp, noise, smoothstep } from '../math.js';

const { abs, floor, hypot, min, round, sin, sqrt } = Math;

export const MAP_SIZE = 1600;
export const CELLS = 320;
export const CELL_SIZE = MAP_SIZE / CELLS;
export const POINTS_PER_ROW = CELLS + 1;

/** Height of the flat plain the Strip stands on. */
export const PLAIN = -1;

export const BIG_ZERO = { x: 10, y: 28, z: 190, radius: 22, lane: 11.5 };
export const MOTEL = { x: -505, z: 200 };
export const TRUCK = { x: -300, z: 330 };
export const GAS_STATION = { x: -46, z: -568 };

/** A smooth line through [x, z, height?] points, sampled at even spacing. */
export function smoothLine(points, samples, closed = false) {
  const vectors = points.map(([x, z, y]) => new THREE.Vector3(x, y || 0, z));
  return new THREE.CatmullRomCurve3(vectors, closed, 'centripetal').getSpacedPoints(samples);
}

// prettier-ignore
export const loopRoad = smoothLine([
  [0, -520], [300, -470], [520, -250], [400, -20], [570, 250], [330, 500], [20, 400],
  [-150, 560], [-430, 430], [-610, 120], [-370, -60], [-500, -330], [-230, -420],
], 700, true);

// prettier-ignore
export const spurRoad = smoothLine(
  [[0, -520], [60, -240], [-20, -90], [-20, 30], [-20, 150], [20, 400]], 240);

// prettier-ignore
export const slipRoads = [
  smoothLine([[-40, -517], [-75, -420], [-120, -330], [-190, -250]], 70),
  smoothLine([[180, -280], [150, -350], [150, -430], [130, -508]], 60),
  smoothLine([[20, 400], [42, 440], [30, 520]], 30),
];

// prettier-ignore
const roadIntoTown = smoothLine([[-66, 492], [-74, 580], [-42, 690], [0, 800]], 60);

export const desertRoads = [loopRoad, spurRoad, ...slipRoads, roadIntoTown];
export const boulevard = smoothLine(
  [
    [0, 795],
    [0, 2105],
  ],
  262,
);

// Highways as [x, z, height]. A null height means "meet the ground here".
const { x: ZX, y: ZY, z: ZZ } = BIG_ZERO;
// prettier-ignore
export const HIGHWAY_ROUTE = [
  [-120, -330, null], [-190, -250, 8], [-255, -150, 20], [-275, -30, 27], [-250, 90, ZY],
  [-170, ZZ, ZY], [-100, ZZ, ZY], [ZX, ZZ, ZY], [100, ZZ, ZY], [170, ZZ, ZY],
  [265, 140, 29], [300, 30, 31], [285, -80, 30], [230, -190, 22], [180, -280, 9], [150, -350, null],
];
export const EXIT_ROUTE = [
  [42, 440, null],
  [32, 520, 12],
  [16, 600, 25],
];

/** Where the highways run, seen from above. Hills and plants stay out from under them. */
export const highwayFootprints = [smoothLine(HIGHWAY_ROUTE, 300), smoothLine(EXIT_ROUTE, 40)];

export const canyonCentre = (x) => 40 + 60 * sin(x / 160);
export const canyonDepth = (x, z) =>
  18 * (1 - smoothstep(4, 26, abs(z - canyonCentre(x)))) * (1 - smoothstep(230, 310, abs(x)));

export function distanceToLines(lines, x, z) {
  let nearest = 1e9;
  for (const line of lines) {
    for (const point of line) {
      const squared = (point.x - x) ** 2 + (point.z - z) ** 2;
      if (squared < nearest) nearest = squared;
    }
  }
  return sqrt(nearest);
}

const plainNoise = (x, z) => noise(x / 260 + 9, z / 260) * 20 - 8;

// Level ground for buildings. `lift` is the height above the surrounding plain.
const LEVEL_PADS = [
  { x: -46, z: -560, radius: 24, lift: 0 },
  { x: MOTEL.x, z: MOTEL.z, radius: 36, lift: 16 },
];

function shapeHeight(x, z, roadGap) {
  const fromCentre = hypot(x, z);
  const roughness = smoothstep(9, 55, roadGap);
  const northern = smoothstep(0.5, 0.8, z / (fromCentre + 1));
  const awayFromLandmarks = smoothstep(
    40,
    90,
    min(
      distanceToLines(highwayFootprints, x, z),
      hypot(x - MOTEL.x, z - MOTEL.z),
      hypot(x - TRUCK.x, z - TRUCK.z),
      hypot(x + 20, z - 32), // the canyon jump
    ),
  );
  const redRock =
    smoothstep(9, 95, roadGap) *
    awayFromLandmarks *
    (1 - smoothstep(520, 620, fromCentre)) *
    28 *
    smoothstep(0.4, 0.8, noise(x / 165 + 3.3, z / 165 + 1.7));

  let height =
    plainNoise(x, z) +
    roughness * (noise(x / 70, z / 70 + 5) * 8 - 3) +
    redRock -
    canyonDepth(x, z);
  for (const pad of LEVEL_PADS) {
    const level = plainNoise(pad.x, pad.z) + pad.lift;
    const outside = smoothstep(pad.radius, pad.radius + 48, hypot(x - pad.x, z - pad.z));
    height = lerp(level, height, outside);
  }
  height = lerp(height, PLAIN, smoothstep(600, 720, fromCentre) * northern);
  // The rim round the valley is a ramp from both sides, left open towards the Strip.
  height += smoothstep(590, 695, fromCentre) * (22 + noise(x / 130, z / 130) * 18) * (1 - northern);
  return lerp(height, PLAIN, smoothstep(695, 797, fromCentre));
}

export const heights = new Float32Array(POINTS_PER_ROW ** 2);
const roadGaps = new Float32Array(POINTS_PER_ROW ** 2);
for (let row = 0; row < POINTS_PER_ROW; row++) {
  for (let column = 0; column < POINTS_PER_ROW; column++) {
    const x = column * CELL_SIZE - MAP_SIZE / 2;
    const z = row * CELL_SIZE - MAP_SIZE / 2;
    const index = row * POINTS_PER_ROW + column;
    const roadGap = distanceToLines(desertRoads, x, z);
    roadGaps[index] = roadGap;
    heights[index] = shapeHeight(x, z, roadGap);
  }
}

const toCell = (metres) => clamp((metres + MAP_SIZE / 2) / CELL_SIZE, 0, CELLS - 0.001);

/** Matches the triangles of the drawn mesh, so wheels never sink or hover. */
export function terrainHeight(x, z) {
  const column = toCell(x);
  const row = toCell(z);
  const i = floor(column);
  const j = floor(row);
  const a = column - i;
  const b = row - j;
  const corner = j * POINTS_PER_ROW + i;
  const right = heights[corner + 1];
  const below = heights[corner + POINTS_PER_ROW];
  if (a + b < 1) {
    return heights[corner] + (right - heights[corner]) * a + (below - heights[corner]) * b;
  }
  const opposite = heights[corner + POINTS_PER_ROW + 1];
  return opposite + (below - opposite) * (1 - a) + (right - opposite) * (1 - b);
}

/** Rough steepness: 0 is flat, 1 is 45 degrees. */
export const terrainSlope = (x, z) =>
  hypot(
    terrainHeight(x + 4, z) - terrainHeight(x - 4, z),
    terrainHeight(x, z + 4) - terrainHeight(x, z - 4),
  ) / 8;

export function roadDistance(x, z) {
  if (z > MAP_SIZE / 2) return abs(x) < 18 ? 0 : 50;
  return roadGaps[round(toCell(z)) * POINTS_PER_ROW + round(toCell(x))];
}
