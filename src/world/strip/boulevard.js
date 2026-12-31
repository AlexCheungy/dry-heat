/** The boulevard, its palms and lamps, the plain hotels, the pyramid and the big wheel. */
import * as THREE from 'three';
import { worldRandom } from '../../math.js';
import { addCircle, surfaces } from '../colliders.js';
import { ROAD_PROFILE, addRibbon, roadColor, roadMaterial } from '../ground.js';
import { addBuilding } from '../parts.js';
import {
  UP,
  addGroup,
  addInstances,
  addMesh,
  box,
  cone,
  cylinder,
  materials,
  matte,
  mergeParts,
  neon,
  onFrame,
  sphere,
  torus,
} from '../scene.js';
import { addWelcomeSign } from '../signs.js';
import { PLAIN, boulevard } from '../terrain.js';

const { PI, SQRT2, abs, cos, max, sin } = Math;

const nightLit = [];

/** Makes a material's own glow fade up as night falls. */
export function lightUpAtNight(material) {
  nightLit.push(material);
  return material;
}

function hotelWall(paint, windowGlow) {
  const width = 64;
  const height = 128;
  const newCanvas = (background) => {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext('2d');
    context.fillStyle = background;
    context.fillRect(0, 0, width, height);
    return { canvas, context };
  };
  const wall = newCanvas(paint);
  const lights = newCanvas('#000');
  wall.context.fillStyle = '#ffffff30';
  for (let y = 3; y < height; y += 6) {
    for (let x = 3; x < width; x += 6) {
      wall.context.fillRect(x, y, 4, 3);
      if (worldRandom() >= 0.62) continue;
      lights.context.fillStyle = worldRandom() < 0.75 ? windowGlow : '#fff0c0';
      lights.context.fillRect(x, y, 4, 3);
    }
  }
  return lightUpAtNight(
    matte(0xffffff, {
      map: new THREE.CanvasTexture(wall.canvas),
      emissive: 0xffffff,
      emissiveMap: new THREE.CanvasTexture(lights.canvas),
    }),
  );
}

/** Filled in by buildBoulevard, which must run before any other Strip builder. */
export const hotelWalls = {};

function paintHotelWalls() {
  hotelWalls.sand = hotelWall('#c98a6a', '#ffc46b');
  hotelWalls.plum = hotelWall('#8f5f86', '#ff8fc0');
  hotelWalls.teal = hotelWall('#5f8c98', '#8ff5ea');
  hotelWalls.gold = hotelWall('#d9b48a', '#ffe08a');
}

function palmTree() {
  const fronds = Array.from({ length: 9 }, (_, i) => {
    const angle = i * 0.7;
    const direction = new THREE.Vector3(sin(angle), -0.45, cos(angle)).normalize();
    return [
      cone(0.75, 5.6, 4),
      i % 2 ? 0x5f7d3f : 0x76934a,
      (frond) => {
        frond.position.set(sin(angle) * 2.3, 12.1, cos(angle) * 2.3);
        frond.scale.z = 0.35;
        frond.quaternion.setFromUnitVectors(UP, direction);
      },
    ];
  });
  const trunk = [cylinder(0.3, 0.5, 13, 7), 0x8f6b4c, (part) => (part.position.y = 6)];
  return mergeParts([trunk, ...fronds]);
}

export function buildBoulevard() {
  paintHotelWalls();
  const paving = matte(0xb99a86, {
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const floor = addMesh(new THREE.PlaneGeometry(1000, 1480), paving, { at: [0, PLAIN, 1540] });
  floor.rotation.x = -PI / 2;
  floor.castShadow = false;
  floor.userData.nonSolid = true;

  addRibbon(
    boulevard,
    ROAD_PROFILE,
    (point, yaw, offset, column, segment) => [
      point.x + offset * 19,
      -0.94,
      point.z,
      roadColor(column, segment),
    ],
    roadMaterial,
  ).castShadow = false;

  addWelcomeSign(32, -6, 768, 0);
  for (const side of [-4.6, 4.6]) addCircle(32 + side, 770, 1.1, 20);

  onFrame(({ night }) => {
    for (const material of nightLit) material.emissiveIntensity = 0.12 + night * 0.95;
  });
}

export function buildPalmsAndLamps(routes) {
  const palms = [];
  const lamps = [];
  const entrances = routes
    .flatMap(({ path }) => [path[0], path.at(-1)])
    .filter((p) => abs(p.x) < 40);
  const clear = (side, z) => !entrances.some((p) => side * p.x > 0 && abs(p.z - z) < 14);
  for (let z = 815; z < 2080; z += 24) {
    for (const side of [-1, 1]) {
      if ((z - 815) % 48 === 0 && clear(side, z + 12)) lamps.push({ x: side * 25, z: z + 12 });
      if (!clear(side, z)) continue;
      palms.push({ x: side * 25, z });
      addCircle(side * 25, z, 0.5, 11);
    }
  }
  addInstances(
    palmTree(),
    materials.painted,
    palms.map(({ x, z }) => (palm) => {
      palm.position.set(x, PLAIN, z);
      palm.rotation.y = z; // any number will do: it just varies the direction
    }),
  );

  const raised = (y) =>
    lamps.map(
      ({ x, z }) =>
        (lamp) =>
          lamp.position.set(x * 0.86, y, z),
    );
  addInstances(cylinder(0.12, 0.18, 9, 6), materials.dark, raised(3.5));
  addInstances(sphere(0.6, 10), materials.bulb, raised(8.3), { shadow: false });
}

/** Black glass pyramid: drive up any side and off the point. */
export function buildPyramid() {
  const x = 175;
  const z = 945;
  const halfBase = 100;
  const height = 124;
  const glass = new THREE.MeshPhongMaterial({
    color: 0x14121c,
    specular: 0xc9a0b8,
    shininess: 70,
    flatShading: true,
  });
  const shell = new THREE.ConeGeometry(halfBase * SQRT2, height, 4, 1);
  addMesh(shell, glass, { at: [x, height / 2 - 1, z] }).rotation.y = PI / 4;

  for (const sideX of [-1, 1]) {
    for (const sideZ of [-1, 1]) {
      const edge = new THREE.Vector3(sideX * halfBase, -height, sideZ * halfBase);
      const light = addMesh(cylinder(0.35, 0.35, edge.length(), 6), materials.bulb, {
        at: [x + (sideX * halfBase) / 2, height / 2 - 1, z + (sideZ * halfBase) / 2],
        shadow: false,
      });
      light.quaternion.setFromUnitVectors(UP, edge.normalize());
    }
  }
  surfaces.push({
    x,
    z,
    reach: halfBase,
    height: (dx, dz) => height * (1 - max(abs(dx), abs(dz)) / halfBase) - 1,
  });

  const beam = neon(0xf4f0ff, {
    transparent: true,
    opacity: 0,
    depthWrite: false,
    side: THREE.DoubleSide,
    fog: false,
  });
  addMesh(cylinder(9, 1.5, 1500, 16), beam, {
    at: [x, 873, z],
    shadow: false,
  }).userData.nonSolid = true;
  onFrame(({ night }) => {
    beam.opacity = night * 0.4;
  });
}

export function buildHotels() {
  const { sand, plum, teal, gold } = hotelWalls;
  // x, z, width, height, depth. Keep them out of the flight paths off the ramps.
  // prettier-ignore
  const hotels = [
    [-120, 900, 70, 62, 46, teal], [-250, 960, 46, 96, 60, plum], [320, 1120, 54, 88, 60, sand],
    [300, 1560, 52, 104, 56, plum], [-215, 1760, 60, 58, 80, teal],
    [-440, 1560, 44, 70, 96, sand],
    [-270, 1840, 54, 112, 54, sand], [390, 1930, 60, 80, 60, gold], [250, 1820, 56, 44, 54, teal],
  ];
  for (const hotel of hotels) addBuilding(...hotel);
}

export function buildBigWheel() {
  const x = -330;
  const z = 1500;
  const axle = 84;
  const wheel = addGroup(x, PLAIN, z, PI / 2);
  const { aqua, bulb, cream, pink, stone } = materials;
  addMesh(torus(74, 2, 8, 60), pink, { parent: wheel, at: [0, axle, 0], shadow: false });
  for (let i = 0; i < 14; i++) {
    const spoke = addMesh(box(0.7, 146, 0.7), cream, {
      parent: wheel,
      at: [0, axle, 0],
      shadow: false,
    });
    spoke.rotation.z = (i * PI) / 14;
  }
  for (let i = 0; i < 28; i++) {
    const angle = (i * PI) / 14;
    addMesh(sphere(2.6, 10), i % 2 ? aqua : bulb, {
      parent: wheel,
      at: [sin(angle) * 77, axle + cos(angle) * 77, 0],
      shadow: false,
    });
  }
  for (const side of [-1, 1]) {
    const leg = addMesh(box(4, 96, 4), stone, { parent: wheel, at: [side * 22, 42, 7] });
    leg.rotation.z = side * 0.5;
    // The group is turned a quarter, so its x runs along world -z and its z along world x.
    addCircle(x + 7, z - side * 45, 4, 12);
  }
}
