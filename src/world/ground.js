/** The drawn ground: sand, banded red rock, distant mountains and painted roads. */
import * as THREE from 'three';
import { clamp, headingTo, noise, sidestep, smoothstep, worldRandom } from '../math.js';
import { addMesh, buildGeometry, matte, neon } from './scene.js';
import {
  CELL_SIZE,
  CELLS,
  MAP_SIZE,
  POINTS_PER_ROW,
  canyonDepth,
  desertRoads,
  heights,
  loopRoad,
  terrainHeight,
  terrainSlope,
} from './terrain.js';

const { PI, abs, cos, max, min, sin } = Math;

const SAND = new THREE.Color(0xe6b184);
const PALE = new THREE.Color(0xf4d3a8);
const RUST = new THREE.Color(0xb8432c);
const DEEP = new THREE.Color(0x7e2c34);
const ground = new THREE.Color();
const rock = new THREE.Color();

/** Ground colour at a point. Returns a shared Color, so read it before calling again. */
export function terrainColor(x, z, height, slope) {
  const layer = sin(height * 0.55 + noise(x / 60, z / 60) * 2.4) * 0.5 + 0.5;
  rock
    .copy(RUST)
    .lerp(PALE, smoothstep(0.72, 0.95, layer) * 0.75)
    .lerp(DEEP, (1 - smoothstep(0.05, 0.3, layer)) * 0.6);
  const rockiness = smoothstep(0.17, 0.42, slope) + smoothstep(9, 20, height) * 0.85;
  return ground
    .copy(SAND)
    .lerp(PALE, noise(x / 45, z / 45) * 0.6)
    .lerp(rock, clamp(rockiness));
}

function gritTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const context = canvas.getContext('2d');
  context.fillStyle = '#ece6e0';
  context.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2600; i++) {
    const shade = 170 + worldRandom() * 85;
    context.fillStyle = `rgba(${shade},${shade - 6},${shade - 12},.5)`;
    const size = 1 + worldRandom() * 3;
    context.fillRect(worldRandom() * 256, worldRandom() * 256, size * 1.6, size);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = 8;
  return texture;
}

function buildTerrain() {
  const positions = [];
  const colors = [];
  const uvs = [];
  const indices = [];
  for (let row = 0; row < POINTS_PER_ROW; row++) {
    for (let column = 0; column < POINTS_PER_ROW; column++) {
      const corner = row * POINTS_PER_ROW + column;
      const x = column * CELL_SIZE - MAP_SIZE / 2;
      const z = row * CELL_SIZE - MAP_SIZE / 2;
      const color = terrainColor(x, z, heights[corner], terrainSlope(x, z));
      positions.push(x, heights[corner], z);
      colors.push(color.r, color.g, color.b);
      uvs.push(x / 22, z / 22);
      if (row < CELLS && column < CELLS) {
        const below = corner + POINTS_PER_ROW;
        indices.push(corner, below, corner + 1, corner + 1, below, below + 1);
      }
    }
  }
  const geometry = buildGeometry(positions, indices, colors);
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  const material = matte(0xffffff, { vertexColors: true, map: gritTexture() });
  addMesh(geometry, material).castShadow = false;
}

/** Flat desert outside the detailed map. */
function buildOuterDesert() {
  const material = matte(0xeab98c, {
    polygonOffset: true,
    polygonOffsetFactor: 4,
    polygonOffsetUnits: 4,
  });
  const ring = addMesh(new THREE.RingGeometry(775, 6500, 96), material, { at: [0, -1.06, 0] });
  ring.rotation.x = -PI / 2;
  ring.castShadow = false;
}

function buildMountains({ radius, height, color, seed }) {
  const positions = [];
  const indices = [];
  const steps = 220;
  for (let i = 0; i <= steps; i++) {
    const angle = (i / steps) * 2 * PI;
    const mirrored = abs(i - steps / 2) / (steps / 2); // both ends match, so there is no seam
    const peak = noise(mirrored * 26 + seed, seed) * 0.6 + noise(mirrored * 80 + seed, 2) * 0.22;
    const x = sin(angle) * radius;
    const z = cos(angle) * radius;
    positions.push(x, -10, z, x, height * (0.25 + peak), z);
    if (i < steps) {
      const k = i * 2;
      indices.push(k, k + 1, k + 2, k + 2, k + 1, k + 3);
    }
  }
  addMesh(buildGeometry(positions, indices), neon(color, { side: THREE.DoubleSide }), {
    at: [0, 0, 700],
    shadow: false,
  });
}

/**
 * A strip that follows a line. `vertexAt(point, yaw, offset, column, segment)` returns
 * [x, y, z, colour] for each entry of `across`. Every segment owns its vertices, so painted
 * dashes keep crisp ends.
 */
export function addRibbon(line, across, vertexAt, material, { skip = () => false } = {}) {
  const positions = [];
  const colors = [];
  const indices = [];
  const columns = across.length;
  const yaws = line.map((_, i) =>
    headingTo(line[max(0, i - 1)], line[min(line.length - 1, i + 1)]),
  );
  for (let i = 0; i < line.length - 1; i++) {
    if (skip(line[i])) continue;
    const first = positions.length / 3;
    for (const end of [i, i + 1]) {
      across.forEach((offset, column) => {
        const [x, y, z, color] = vertexAt(line[end], yaws[end], offset, column, i);
        positions.push(x, y, z);
        colors.push(...color);
      });
    }
    for (let k = first; k < first + columns - 1; k++) {
      indices.push(k, k + columns, k + 1, k + 1, k + columns, k + columns + 1);
    }
  }
  return addMesh(buildGeometry(positions, indices, colors), material);
}

export const roadMaterial = matte(0xffffff, {
  vertexColors: true,
  side: THREE.DoubleSide,
  polygonOffset: true,
  polygonOffsetFactor: -3,
  polygonOffsetUnits: -3,
});

const TAR = [0.42, 0.33, 0.36];
const EDGE_LINE = [0.95, 0.88, 0.8];
const CENTRE_LINE = [1, 0.86, 0.45];

/** Offsets across a road from -1 to 1. Doubled values make a sharp change of colour. */
// prettier-ignore
export const ROAD_PROFILE = [
  -1, -0.9, -0.898, -0.86, -0.858, -0.03, -0.028, 0.028, 0.03, 0.858, 0.86, 0.898, 0.9, 1,
];

export function roadColor(column, segment) {
  if ([2, 3, 10, 11].includes(column)) return EDGE_LINE;
  if ((column === 6 || column === 7) && segment % 5 < 2) return CENTRE_LINE;
  return TAR;
}

function buildDesertRoads() {
  const halfWidth = 7.4;
  for (const road of desertRoads) {
    const lift = road === loopRoad ? 0.16 : 0.13; // the loop wins where roads cross
    const vertexAt = (point, yaw, offset, column, segment) => {
      const { x, z } = sidestep(point, yaw, offset * halfWidth);
      return [x, terrainHeight(x, z) + lift, z, roadColor(column, segment)];
    };
    addRibbon(road, ROAD_PROFILE, vertexAt, roadMaterial, {
      skip: (point) => canyonDepth(point.x, point.z) > 0.5,
    }).castShadow = false;
  }
}

export function buildGround() {
  buildTerrain();
  buildOuterDesert();
  buildMountains({ radius: 3400, height: 430, color: 0xa8506a, seed: 3 });
  buildMountains({ radius: 4400, height: 700, color: 0x7a4a78, seed: 40 });
  buildDesertRoads();
}
