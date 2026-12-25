/** The Eiffel Tower, with a launch ramp through its legs. */
import * as THREE from 'three';
import { addCircle } from '../colliders.js';
import { addRamp } from '../parts.js';
import { UP, addMesh, box, cone, cylinder, materials, matte, mergeParts, torus } from '../scene.js';
import { PLAIN } from '../terrain.js';
import { lightUpAtNight } from './boulevard.js';

const { PI, exp } = Math;

export const EIFFEL_TOWER = { x: -125, z: 1560 };

const IRON = 0xa9825a;
const LEVELS = [0, 14, 28, 42, 58, 76, 98, 124, 152];
const LATTICE_LEVELS = 3; // legs are square lattices up to here, and single spars above
const CORNERS = [
  [1, 1],
  [1, -1],
  [-1, -1],
  [-1, 1],
];

const halfWidthAt = (y) => 30 * exp(-y / 42) + 1.2;
const point = (x, y, z) => new THREE.Vector3(x, y, z);

function bar(from, to, thickness) {
  return [
    cylinder(thickness, thickness, from.distanceTo(to), 5),
    IRON,
    (part) => {
      part.position.copy(from).add(to).multiplyScalar(0.5);
      part.quaternion.setFromUnitVectors(UP, to.clone().sub(from).normalize());
    },
  ];
}

function latticeLeg([sx, sz], level) {
  const bottom = LEVELS[level];
  const top = LEVELS[level + 1];
  const a = halfWidthAt(bottom);
  const b = halfWidthAt(top);
  const gap = 6 - level;
  const spars = [
    [0, 0],
    [gap, 0],
    [0, gap],
    [gap, gap],
  ].map(([u, v]) =>
    bar(
      point(sx * (a - u), bottom, sz * (a - v)),
      point(sx * (b - u * 0.8), top, sz * (b - v * 0.8)),
      0.55,
    ),
  );
  const corner = point(sx * b, top, sz * b);
  return [
    ...spars,
    bar(point(sx * a, bottom, sz * (a - gap)), corner, 0.3),
    bar(point(sx * (a - gap), bottom, sz * a), corner, 0.3),
  ];
}

function upperSection([sx, sz], [nextX, nextZ], level) {
  const bottom = LEVELS[level];
  const top = LEVELS[level + 1];
  const a = halfWidthAt(bottom);
  const b = halfWidthAt(top);
  const foot = point(sx * a, bottom, sz * a);
  const nextFoot = point(nextX * a, bottom, nextZ * a);
  const head = point(sx * b, top, sz * b);
  const nextHead = point(nextX * b, top, nextZ * b);
  return [
    bar(foot, head, 0.75),
    bar(foot, nextHead, 0.35),
    bar(nextFoot, head, 0.35),
    bar(foot, nextFoot, 0.5),
  ];
}

export function buildEiffelTower() {
  const { x, z } = EIFFEL_TOWER;
  const parts = [];
  for (let level = 0; level < LEVELS.length - 1; level++) {
    CORNERS.forEach((corner, i) => {
      const next = CORNERS[(i + 1) % CORNERS.length];
      const isLattice = level < LATTICE_LEVELS;
      parts.push(...(isLattice ? latticeLeg(corner, level) : upperSection(corner, next, level)));
    });
  }
  for (const y of [42, 76]) {
    const width = 2 * (halfWidthAt(y) + 2.5);
    parts.push([box(width, 2.4, width), IRON, (part) => (part.position.y = y)]);
  }
  parts.push([cylinder(3.4, 2.6, 5, 8), IRON, (part) => (part.position.y = 153)]);
  parts.push([cone(0.8, 18, 6), IRON, (part) => (part.position.y = 164)]);

  const iron = lightUpAtNight(matte(0xffffff, { vertexColors: true, emissive: 0x8a5418 }));
  const tower = addMesh(mergeParts(parts), iron, { at: [x, PLAIN, z] });
  for (const [sx, sz] of CORNERS) addCircle(x + sx * 27, z + sz * 27, 4.5, 14);

  const arch = torus(19, 0.6, 6, 24, PI);
  for (const side of [-24, 24]) {
    addMesh(arch, materials.wood, { parent: tower, at: [side, 17, 0] }).rotation.y = PI / 2;
    addMesh(arch, materials.wood, { parent: tower, at: [0, 17, side] });
  }
  addRamp({ x, z: z - 5, yaw: 0, width: 13, length: 110, startY: -1.1, endY: 32 });
}
