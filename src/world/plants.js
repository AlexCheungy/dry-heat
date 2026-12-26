/** Trees, rocks and reflector posts, scattered in instanced batches. */
import * as THREE from 'three';
import { headingTo, sidestep, worldRandom } from '../math.js';
import { addCircleOnTerrain } from './colliders.js';
import { addInstances, cylinder, materials, matte, mergeParts, sphere } from './scene.js';
import { keepClear } from './signs.js';
import {
  TRUCK,
  canyonDepth,
  distanceToLines,
  highwayFootprints,
  loopRoad,
  roadDistance,
  slipRoads,
  spurRoad,
  terrainHeight,
  terrainSlope,
} from './terrain.js';

const { hypot } = Math;

const AREA = 1380;

/** Where the truck and canyon jumps fly and land, however fast they are taken. */
const jumpLines = [
  Array.from({ length: 60 }, (_, i) => sidestep(TRUCK, 1.2 - Math.PI / 2, i * 8)),
  Array.from({ length: 130 }, (_, i) => ({ x: -20, z: (i - 65) * 8 })),
];

function isOpenGround(x, z) {
  return (
    hypot(x, z) <= 690 &&
    canyonDepth(x, z) <= 0.2 &&
    hypot(x - TRUCK.x, z - TRUCK.z) >= 60 &&
    distanceToLines(jumpLines, x, z) >= 16 &&
    hypot(x, z + 540) >= 100 && // the gas station and start line
    !keepClear.some((area) => hypot(area.x - x, area.z - z) < area.radius) &&
    terrainSlope(x, z) <= 0.2 &&
    distanceToLines(highwayFootprints, x, z) >= 13
  );
}

/** Scatters up to `count` copies where `allowed`. `grow` returns each copy's [x, y, z] scale. */
function scatter(count, geometry, material, allowed, grow) {
  const placements = [];
  for (let tries = 0; placements.length < count && tries < count * 60; tries++) {
    const x = (worldRandom() - 0.5) * AREA;
    const z = (worldRandom() - 0.5) * AREA;
    if (!allowed(x, z) || !isOpenGround(x, z)) continue;
    const scale = grow(x, z);
    placements.push((plant) => {
      plant.position.set(x, terrainHeight(x, z), z);
      plant.rotation.y = x; // any number will do: it just varies the direction
      plant.scale.set(...scale);
    });
  }
  addInstances(geometry, material, placements);
}

function joshuaTree() {
  const bark = 0x8a6248;
  const leaves = 0x7f9150;
  const branch = (x, z, lean, height) => [
    [
      cylinder(0.28, 0.4, height, 6),
      bark,
      (part) => {
        part.position.set(x * 0.5, 4 + height * 0.35, z * 0.5);
        part.rotation.set(z * 0.28 * lean, 0, -x * 0.28 * lean);
      },
    ],
    [
      new THREE.IcosahedronGeometry(1.35, 0),
      leaves,
      (part) => {
        part.position.set(x * 1.05, 4.3 + height * 0.85, z * 1.05);
        part.scale.y = 1.25;
      },
    ],
  ];
  return mergeParts([
    [cylinder(0.45, 0.7, 5.4, 7), bark, (part) => (part.position.y = 2)],
    ...branch(1.9, 0.4, 1.4, 3.6),
    ...branch(-1.6, 1.1, 1.4, 4.2),
    ...branch(0.1, -1.9, 1.4, 3),
    ...branch(-0.3, 0.2, 0.6, 5.4),
  ]);
}

function rockTower() {
  const layer = (top, bottom, height, color, y) => [
    cylinder(top, bottom, height, 9),
    color,
    (part) => (part.position.y = y),
  ];
  return mergeParts([
    layer(3, 4.2, 4, 0xb8432c, 1),
    layer(2.4, 3, 2, 0xf0c89c, 4),
    layer(2.9, 2.3, 4, 0xc9563a, 7),
    layer(2.2, 2.7, 1.6, 0xf0c89c, 9.8),
    layer(3.6, 2.9, 3, 0x9c3530, 12),
  ]);
}

function addReflectorPosts() {
  const spots = [];
  for (let i = 0; i < loopRoad.length - 1; i += 9) {
    const yaw = headingTo(loopRoad[i], loopRoad[i + 1]);
    for (const side of [-8.8, 8.8]) {
      const { x, z } = sidestep(loopRoad[i], yaw, side);
      if (distanceToLines([spurRoad, ...slipRoads], x, z) > 9) spots.push([x, z]);
    }
  }
  const raised = (lift) =>
    spots.map(
      ([x, z]) =>
        (post) =>
          post.position.set(x, terrainHeight(x, z) + lift, z),
    );
  addInstances(cylinder(0.12, 0.14, 1.3, 5), materials.cream, raised(0.6));
  addInstances(sphere(0.2, 6), materials.gold, raised(1.35), { shadow: false });
}

export function buildPlants() {
  const growTree = (x, z) => {
    const size = 0.8 + worldRandom() * 0.7;
    addCircleOnTerrain(x, z, 0.7 * size, 8 * size);
    return [size, size, size];
  };
  const inGrove = (x, z) => hypot(x + 390, z - 470) < 140 && roadDistance(x, z) > 10;
  const onLowGround = (x, z) => roadDistance(x, z) > 11 && terrainHeight(x, z) < 16;
  const tree = joshuaTree();
  scatter(95, tree, materials.painted, inGrove, growTree);
  scatter(150, tree, materials.painted, onLowGround, growTree);

  scatter(
    90,
    rockTower(),
    materials.painted,
    (x, z) => roadDistance(x, z) > 17,
    (x, z) => {
      const size = 0.5 + worldRandom() * 1.2;
      const height = size * (0.7 + worldRandom() * 0.8);
      addCircleOnTerrain(x, z, 3 * size, 13 * height);
      return [size, height, size];
    },
  );

  const boulder = new THREE.IcosahedronGeometry(1, 0);
  scatter(
    420, // scrub
    boulder,
    matte(0x93995a),
    (x, z) => roadDistance(x, z) > 9 && terrainHeight(x, z) < 18,
    () => {
      const size = 0.5 + worldRandom() * 0.9;
      return [size * 1.3, size * 0.8, size * 1.2];
    },
  );
  scatter(
    150, // rocks
    boulder,
    matte(0xc4694a),
    (x, z) => roadDistance(x, z) > 10,
    (x, z) => {
      const size = 0.4 + worldRandom() * 1.6;
      if (size > 1.1) addCircleOnTerrain(x, z, size, 2);
      return [size * 1.4, size, size];
    },
  );
  addReflectorPosts();
}
