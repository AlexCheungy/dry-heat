/** The raised highways, and the Big Zero: a roulette zero you drive right round. */
import * as THREE from 'three';
import { headingTo, sidestep, smoothstep } from '../math.js';
import { addCircle, decks } from './colliders.js';
import { ROAD_PROFILE, addRibbon, roadColor, roadMaterial } from './ground.js';
import {
  addGroup,
  addInstances,
  addMesh,
  box,
  buildGeometry,
  cone,
  cylinder,
  materials,
  matte,
  neon,
  sphere,
} from './scene.js';
import {
  BIG_ZERO,
  EXIT_ROUTE,
  HIGHWAY_ROUTE,
  canyonDepth,
  roadDistance,
  smoothLine,
  terrainHeight,
} from './terrain.js';

const { PI, abs, cos, floor, hypot, max, min, sin } = Math;

/** Centre lines of the built highways. */
export const highways = [];

/** Speed-up arrows before the Big Zero: {x, z, direction}. */
export const boostPads = [];

/** Width of the drive-on earth bank beside a deck `rise` metres above the ground. */
function bankWidth(rise) {
  if (rise < 0.2) return 0;
  return rise < 5 ? rise * 2.6 : max(0, (13 * (8 - rise)) / 3);
}

/** Highways are 16 m wide, opening out to 36 m where they meet the Big Zero. */
function highwayWidth(point) {
  if (abs(point.z - BIG_ZERO.z) >= 15) return 16;
  return 16 + 20 * (1 - smoothstep(62, 112, abs(point.x - BIG_ZERO.x)));
}

const riseAbove = (point) => point.y - terrainHeight(point.x, point.z);

function beside(point, yaw, offset, lift) {
  const { x, z } = sidestep(point, yaw, offset);
  return [x, point.y + lift, z];
}

function addPillars(middle, yaw, width) {
  const offsets = width > 24 ? [-1, 1] : [0];
  for (const side of offsets) {
    const { x, z } = sidestep(middle, yaw, side * 11);
    const base = terrainHeight(x, z) - 3;
    const group = addGroup(x, 0, z, yaw);
    addMesh(cylinder(1.7, 2.1, middle.y - base - 2, 14), materials.stone, {
      parent: group,
      at: [0, (middle.y + base) / 2 - 1, 0],
    });
    addMesh(box(side ? 9 : 12, 1.6, 3), materials.stone, {
      parent: group,
      at: [0, middle.y - 2.6, 0],
    });
    addCircle(x, z, 2.1, middle.y - 2.5);
  }
}

function addDecks(line) {
  for (let i = 0; i < line.length - 1; i++) {
    const from = line[i];
    const to = line[i + 1];
    const yaw = headingTo(from, to);
    const middle = { x: (from.x + to.x) / 2, y: (from.y + to.y) / 2, z: (from.z + to.z) / 2 };
    const width = highwayWidth(from);
    const rise = riseAbove(middle);
    decks.push({
      x: middle.x,
      z: middle.z,
      sin: sin(yaw),
      cos: cos(yaw),
      width,
      length: hypot(to.x - from.x, to.z - from.z),
      startY: from.y,
      endY: to.y,
      isHighway: true,
      bank: bankWidth(rise),
      rise,
    });
    const clearBelow =
      rise > 5 && roadDistance(middle.x, middle.z) > 11 && canyonDepth(middle.x, middle.z) < 1;
    if (i % 9 === 4 && clearBelow) addPillars(middle, yaw, width);
  }
}

function drawDeck(line) {
  const doubleSided = matte(0xffffff, { vertexColors: true, side: THREE.DoubleSide });
  const concrete = [0.8, 0.7, 0.62];
  const underside = [0.62, 0.47, 0.47];
  const earth = [0.87, 0.64, 0.46];

  addRibbon(
    line,
    ROAD_PROFILE,
    (point, yaw, offset, column, segment) => [
      ...beside(point, yaw, (offset * highwayWidth(point)) / 2, 0.04),
      roadColor(column, segment),
    ],
    roadMaterial,
  );

  // prettier-ignore
  const crossSection = [[-1, 0.22], [-1, -1.2], [-0.6, -2], [0.6, -2], [1, -1.2], [1, 0.22]];
  addRibbon(
    line,
    crossSection,
    (point, yaw, [offset, lift], column) => [
      ...beside(point, yaw, (offset * highwayWidth(point)) / 2, lift),
      column > 0 && column < 5 ? underside : concrete,
    ],
    doubleSided,
  ).userData.highway = true;

  for (const side of [-1, 1]) {
    const glow = neon(side < 0 ? 0xff4f8b : 0x4ff2e0, { side: THREE.DoubleSide });
    const lineLight = addRibbon(
      line,
      [0.05, 0.24],
      (point, yaw, lift) => [
        ...beside(point, yaw, side * (highwayWidth(point) / 2 + 0.07), lift),
        [1, 1, 1],
      ],
      glow,
    );
    lineLight.castShadow = false;
    lineLight.userData.nonSolid = true;

    addRibbon(
      line,
      [0, 1],
      (point, yaw, out) => {
        const offset = side * (highwayWidth(point) / 2 + out * bankWidth(riseAbove(point)));
        const { x, z } = sidestep(point, yaw, offset);
        return [x, out ? min(point.y, terrainHeight(x, z) - 0.2) : point.y + 0.03, z, earth];
      },
      doubleSided,
      { skip: (point) => bankWidth(riseAbove(point)) <= 0 },
    ).userData.highway = true;
  }
}

function addStreetLamps(line) {
  const spots = [];
  for (let i = 2; i < line.length - 2; i += 8) {
    const side = i % 16 < 8 ? 1 : -1;
    const offset = side * (highwayWidth(line[i]) / 2 + 0.3);
    spots.push(beside(line[i], headingTo(line[i], line[i + 1]), offset, 0));
  }
  const raised = (lift) =>
    spots.map(
      ([x, y, z]) =>
        (lamp) =>
          lamp.position.set(x, y + lift, z),
    );
  addInstances(cylinder(0.13, 0.2, 8, 6), materials.dark, raised(4));
  addInstances(sphere(0.62, 10), materials.bulb, raised(8.2), { shadow: false });
}

function buildHighway(route, samples) {
  const points = route.map(([x, z, y]) => [x, z, y === null ? terrainHeight(x, z) - 0.15 : y]);
  const line = smoothLine(points, samples);
  highways.push(line);
  addDecks(line);
  drawDeck(line);
  addStreetLamps(line);
}

/**
 * A point on the Big Zero. The track drifts sideways as it goes round, so you enter on the
 * left half of the deck and come out on the right. `direction` is 1 driving towards +x.
 */
export function bigZeroPoint(direction, angle, offset, target = new THREE.Vector3()) {
  const { x, y, z, radius } = BIG_ZERO;
  const drift = BIG_ZERO.lane * (1 - angle / PI) + offset;
  return target.set(
    x + direction * radius * sin(angle),
    y + radius * (1 - cos(angle)),
    z - direction * drift,
  );
}

function zeroColor(column, step) {
  if (column < 2 || column > 7) return [1, 0.85, 0.4];
  if ((column === 4 || column === 5) && step % 4 < 2) return [1, 0.95, 0.85];
  return step % 16 < 8 ? [0.72, 0.13, 0.16] : [0.17, 0.1, 0.14];
}

function buildBigZero() {
  const { x, y, z, radius } = BIG_ZERO;
  const positions = [];
  const colors = [];
  const indices = [];
  const steps = 96;
  const profile = [-6.6, -6.05, -6, -0.3, -0.28, 0.28, 0.3, 6, 6.05, 6.6];
  for (let step = 0; step <= steps; step++) {
    profile.forEach((offset, column) => {
      const point = bigZeroPoint(1, (step / steps) * 2 * PI, offset);
      positions.push(point.x, point.y + 0.07, point.z);
      colors.push(...zeroColor(column, step));
      if (step < steps && column < 9) {
        const k = step * 10 + column;
        indices.push(k, k + 10, k + 1, k + 1, k + 10, k + 11);
      }
    });
  }
  addMesh(
    buildGeometry(positions, indices, colors),
    matte(0xffffff, { vertexColors: true, side: THREE.DoubleSide }),
  );

  for (const edge of [-6.9, 6.9]) {
    const points = Array.from({ length: 49 }, (_, i) => bigZeroPoint(1, (i / 48) * 2 * PI, edge));
    const tube = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 140, 0.38, 8);
    addMesh(tube, edge < 0 ? materials.pink : materials.aqua, { shadow: false });
  }

  const bulbs = Array.from({ length: 120 }, (_, i) => (bulb) => {
    const angle = ((floor(i / 2) + 0.5) / 60) * 2 * PI;
    bulb.position.copy(bigZeroPoint(1, angle, i % 2 ? 6.9 : -6.9));
    bulb.position.x += 0.8 * sin(angle);
    bulb.position.y -= 0.8 * cos(angle);
  });
  addInstances(sphere(0.42, 8), materials.bulb, bulbs, { shadow: false });

  const top = y + 2 * radius + 4;
  for (const side of [-1, 1]) {
    const postZ = z + side * 20.5;
    const base = terrainHeight(x, postZ) - 3;
    addMesh(cylinder(1.1, 2.2, top - base, 14), materials.stone, {
      at: [x, (top + base) / 2, postZ],
    });
    addMesh(cone(2.4, 5, 4), materials.gold, { at: [x, top + 2, postZ] }).scale.z = 0.5;
    addCircle(x, postZ, 2, top);
  }
  addMesh(box(1.6, 1.6, 41), materials.stone, { at: [x, y + 2 * radius + 2.4, z] });
}

function buildBoostPads() {
  for (const direction of [-1, 1]) {
    const x = BIG_ZERO.x - direction * 62;
    const z = BIG_ZERO.z - direction * BIG_ZERO.lane;
    const group = addGroup(x, BIG_ZERO.y + 0.12, z, (direction * PI) / 2);
    for (let i = 0; i < 5; i++) {
      for (const side of [-1, 1]) {
        const arrow = addMesh(box(5, 0.05, 1.1), materials.gold, {
          parent: group,
          at: [side * 2, 0, i * 4 - 8],
          shadow: false,
        });
        arrow.userData.nonSolid = true;
        arrow.rotation.y = side * 0.6;
      }
    }
    boostPads.push({ x, z, direction });
  }
}

export function buildHighways() {
  buildHighway(HIGHWAY_ROUTE, 300);
  buildHighway(EXIT_ROUTE, 40);
  buildBigZero();
  buildBoostPads();
}
