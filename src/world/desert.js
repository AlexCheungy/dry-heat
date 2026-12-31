/** Landmarks along the desert roads. */
import * as THREE from 'three';
import { hash, headingTo, sidestep, smoothstep } from '../math.js';
import { addCircle, addCircleOnTerrain } from './colliders.js';
import { addBuilding, addRamp } from './parts.js';
import {
  addGroup,
  addMesh,
  box,
  buildGeometry,
  cone,
  cylinder,
  materials,
  matte,
  neon,
  onFrame,
  sphere,
  torus,
} from './scene.js';
import { DISPLAY_FONT, keepClear, paintedTexture, textTexture } from './signs.js';
import { GAS_STATION, MOTEL, TRUCK, canyonCentre, loopRoad, terrainHeight } from './terrain.js';

const { PI, abs, cos, hypot, sin } = Math;

/** The closest point on the loop road: {x, z, index, yaw}. */
function nearestOnLoop(x, z) {
  let index = 0;
  let nearest = Infinity;
  loopRoad.forEach((point, i) => {
    const distance = hypot(point.x - x, point.z - z);
    if (distance < nearest) {
      nearest = distance;
      index = i;
    }
  });
  const point = loopRoad[index];
  const next = loopRoad[(index + 1) % (loopRoad.length - 1)];
  return { x: point.x, z: point.z, index, yaw: headingTo(point, next) };
}

/** Giant ribs arching over the road. */
function buildFossil() {
  const centre = nearestOnLoop(505, -290);
  for (let k = -5; k <= 5; k++) {
    const point = loopRoad[centre.index + k * 7];
    const yaw = headingTo(point, loopRoad[centre.index + k * 7 + 1]);
    const radius = 15 - abs(k) * 0.75;
    const group = addGroup(point.x, terrainHeight(point.x, point.z) - 1, point.z, yaw);
    const rib = torus(radius, 0.85, 8, 22, PI);
    addMesh(rib, materials.bone, { parent: group }).scale.y = 1.15;
    addMesh(sphere(1.9, 10), materials.bone, {
      parent: group,
      at: [0, radius * 1.15 + 0.6, 0],
    }).scale.z = 1.7;
    for (const side of [-1, 1]) {
      const foot = sidestep(point, yaw, radius * side);
      addCircleOnTerrain(foot.x, foot.z, 1.2);
    }
  }
  keepClear.push({ x: centre.x, z: centre.z, radius: 52 });
}

/** A capsized showboat: a tunnel with the keel for a roof. */
function buildShowboat() {
  const centre = nearestOnLoop(175, 455);
  const length = 96;
  const around = 18;
  const frames = 24;
  const halfWidth = (t) => 19 * (1 - 0.32 * smoothstep(0.6, 1, t));
  const roofHeight = (t) => 25 + 5 * smoothstep(0.55, 1, t);
  const boat = addGroup(centre.x, terrainHeight(centre.x, centre.z) - 2, centre.z, centre.yaw);

  const positions = [];
  const indices = [];
  for (let i = 0; i <= frames; i++) {
    for (let k = 0; k <= around; k++) {
      const t = i / frames;
      const angle = (k / around) * PI;
      const ragged = i === 0 || i === frames ? (hash(k, i) - 0.5) * 9 : 0;
      positions.push(
        cos(angle) * halfWidth(t),
        sin(angle) ** 0.72 * roofHeight(t),
        (t - 0.5) * length + ragged,
      );
      const hasPlank = i < frames && k < around && hash(i * 3.1, k * 7.7) > 0.07;
      if (!hasPlank) continue;
      const near = i * (around + 1) + k;
      const far = near + around + 1;
      indices.push(near, far, near + 1, near + 1, far, far + 1);
    }
  }
  addMesh(buildGeometry(positions, indices), materials.hull, { parent: boat });
  addMesh(box(1.4, 4, length * 0.9), materials.cream, { parent: boat, at: [0, 27.5, 0] });

  for (let i = 1; i < 8; i++) {
    const t = i / 8;
    addMesh(torus(1, 0.035, 6, 20, PI), i % 2 ? materials.gold : materials.pink, {
      parent: boat,
      at: [0, 0, (t - 0.5) * length],
      shadow: false,
    }).scale.set(halfWidth(t) * 0.95, roofHeight(t) * 0.95, 10);
  }

  const paddleWheel = addGroup(0, 14, -length / 2 - 7, 0, boat);
  for (const side of [-9, 9]) {
    addMesh(torus(7, 0.4, 8, 28), materials.red, {
      parent: paddleWheel,
      at: [side, 19, 0],
    }).rotation.y = PI / 2;
  }
  for (let i = 0; i < 10; i++) {
    const angle = (i * PI) / 5;
    addMesh(box(18, 2, 0.4), materials.wood, {
      parent: paddleWheel,
      at: [0, 19 + sin(angle) * 6.4, cos(angle) * 6.4],
    }).rotation.x = -angle + PI / 2;
  }

  for (let i = 0; i <= frames; i++) {
    for (const side of [-1, 1]) {
      const across = halfWidth(i / frames) * side;
      const along = (i / frames - 0.5) * length;
      const wall = sidestep(centre, centre.yaw, across);
      addCircleOnTerrain(wall.x + sin(centre.yaw) * along, wall.z + cos(centre.yaw) * along, 2.2);
    }
  }
  keepClear.push({ x: centre.x, z: centre.z, radius: 66 });
}

/** A jackknifed truck: ramp up, flat out along the trailer, off the end. */
function buildTruck() {
  const { x, z } = TRUCK;
  const yaw = 1.2;
  const s = sin(yaw);
  const c = cos(yaw);
  const roof = terrainHeight(x, z) + 9;
  const ramp = { x: x - s * 62, z: z - c * 62 };
  addRamp({
    ...ramp,
    yaw,
    width: 13,
    length: 44,
    startY: terrainHeight(ramp.x - s * 22, ramp.z - c * 22) - 0.3,
    endY: roof,
  });
  const { stone, teal } = materials;
  addRamp({ x, z, yaw, width: 16, length: 80, startY: roof, endY: roof + 1, material: stone });

  const trailer = addGroup(x, roof, z, yaw);
  const advert = matte(0xffffff, {
    map: textTexture({
      width: 1024,
      height: 96,
      background: '#12a5a0',
      ink: '#fff0dc',
      lines: [{ text: 'Slow Lou’s ice, coldest in the valley', size: 58, y: 52, maxWidth: 984 }],
    }),
  });
  addMesh(box(15, 6, 78), [advert, advert, teal, teal, teal, teal], {
    parent: trailer,
    at: [0, -3.9, 0],
  });
  for (const along of [-32, -26, 22, 28]) {
    for (const side of [-1, 1]) {
      addMesh(cylinder(1.7, 1.7, 1.6, 16), materials.dark, {
        parent: trailer,
        at: [side * 7, -7.6, along],
      }).rotation.z = PI / 2;
    }
  }
  for (let along = -36; along < 40; along += 4) {
    for (const side of [-1, 1]) {
      addCircle(x + c * side * 7 + s * along, z - s * side * 7 + c * along, 1.5, roof - 2);
    }
  }
}

/** Two ramps facing each other across the canyon: each is the other's landing. */
function buildCanyonJump() {
  const x = -20;
  for (const side of [-1, 1]) {
    const z = canyonCentre(x) + side * 31;
    const startY = terrainHeight(x, z + side * 14) - 0.2;
    addRamp({ x, z, yaw: side < 0 ? 0 : PI, width: 13, length: 28, startY, endY: startY + 9 });
  }
}

/** Painted boulder arches over the road: a desert art piece of our own. */
function buildBoulderArches() {
  const centre = nearestOnLoop(-500, -330);
  const boulder = new THREE.IcosahedronGeometry(1, 1);
  const radius = 12.5;
  const paints = [
    [0xff5a3c, 0xffb02e],
    [0x2ec4b6, 0xf7f3e3],
    [0xff4f8b, 0x5b2a86],
    [0xffd23f, 0x1f7a8c],
    [0x9bdb4d, 0xff5a3c],
  ];
  paints.forEach((colors, k) => {
    const index = centre.index + (k - 2) * 6;
    const point = loopRoad[index];
    const yaw = headingTo(point, loopRoad[index + 1]);
    const arch = addGroup(point.x, terrainHeight(point.x, point.z) - 1, point.z, yaw);
    const stones = colors.map((color) => matte(color));
    for (let j = 0; j <= 12; j++) {
      const angle = (j / 12) * PI;
      const at = [cos(angle) * radius, sin(angle) * (radius + (k % 2) * 3), 0];
      const stone = addMesh(boulder, stones[j % 2], { parent: arch, at });
      const size = 2 + hash(j, k) * 0.5;
      stone.scale.set(size, size * 1.1, size * 1.05);
      stone.rotation.set(j, k, j * 2);
    }
    for (const side of [-1, 1]) {
      const foot = sidestep(point, yaw, radius * side);
      addCircleOnTerrain(foot.x, foot.z, 1.9, 6);
    }
  });
  keepClear.push({ x: centre.x, z: centre.z, radius: 46 });
}

function buildMotel() {
  const { bulb, cream, red, stone, teal } = materials;
  const x = MOTEL.x;
  const z = MOTEL.z + 19;
  const base = terrainHeight(x, z) - 0.6;
  addBuilding(x, z, 46, 7, 11, cream, base);
  addBuilding(x + 18, z - 13, 10, 7, 15, cream, base);
  addMesh(box(48, 0.8, 15), teal, { at: [x, base + 7.3, z - 1] });
  addMesh(box(12, 0.8, 17), red, { at: [x + 18, base + 7.4, z - 13] });
  for (let i = 0; i < 5; i++) {
    const door = x - 20 + i * 7;
    addMesh(box(2.4, 4.6, 0.3), i % 2 ? red : teal, { at: [door, base + 3, z - 5.6] });
    addMesh(box(2.4, 2, 0.2), bulb, { at: [door + 3, base + 4.2, z - 5.6], shadow: false });
  }
  const poolY = terrainHeight(x - 10, z - 16) + 0.1;
  addMesh(box(11, 0.15, 7), neon(0x3fd6d0), { at: [x - 10, poolY, z - 16], shadow: false });
  addMesh(box(12.4, 0.12, 8.4), stone, { at: [x - 10, poolY - 0.04, z - 16], shadow: false });
}

function buildMotelSign() {
  const { gold, pink, red, stone } = materials;
  const { x, z } = MOTEL;
  const group = addGroup(x, terrainHeight(x, z) - 1, z, -0.9);
  for (const side of [-3, 3]) {
    addMesh(cylinder(0.6, 0.8, 30, 10), stone, { parent: group, at: [side, 15, 0] });
  }
  const texture = paintedTexture(256, 768, (context, width, height) => {
    context.fillStyle = '#e23d2e';
    context.fillRect(0, 0, width, height);
    context.strokeStyle = '#ffd23f';
    context.lineWidth = 12;
    context.strokeRect(14, 14, width - 28, height - 28);
    context.fillStyle = '#fff0dc';
    context.font = `120px ${DISPLAY_FONT}`;
    [...'MOTEL'].forEach((letter, i) => context.fillText(letter, width / 2, 95 + i * 142));
  });
  const face = neon(0xffffff, { map: texture });
  addMesh(box(8, 24, 1.4), [red, red, red, red, face, face], { parent: group, at: [0, 22, 0] });

  const star = addGroup(0, 40, 0, 0, group);
  for (let i = 0; i < 4; i++) {
    for (const turn of [0, PI]) {
      const point = addMesh(cone(1.1, 11, 4), i % 2 ? gold : pink, { parent: star });
      point.userData.motionRadius = 6;
      point.rotation.z = (i * PI) / 4 + turn;
    }
  }
  onFrame(({ clock }) => {
    star.rotation.y = clock * 0.8;
  });
  addCircleOnTerrain(x, z, 4.5, 40);
}

export function buildGasStation() {
  const { bulb, cream, dark, red, stone, teal } = materials;
  const { x, z } = GAS_STATION;
  const base = terrainHeight(x, z) - 0.4;
  const pumpZ = z + 13;

  addBuilding(x, z, 24, 6, 10, cream, base);
  addMesh(box(25, 1.1, 11), red, { at: [x, base + 6.2, z] });
  addMesh(box(15, 3, 0.2), bulb, { at: [x - 3, base + 2.7, z + 5.1], shadow: false });
  addMesh(box(2.6, 4.2, 0.25), teal, { at: [x + 8, base + 2.2, z + 5.1] });

  addBuilding(x, pumpZ, 24, 0.9, 11, red, base + 6.4);
  addMesh(box(24.4, 0.3, 11.4), bulb, { at: [x, base + 6.3, pumpZ], shadow: false });
  for (const side of [-7, 7]) {
    addMesh(cylinder(0.35, 0.35, 6.6, 8), cream, { at: [x + side, base + 3.2, pumpZ] });
    addMesh(box(3.6, 0.5, 1.8), stone, { at: [x + side, base + 0.4, pumpZ] });
    addMesh(box(0.9, 2.4, 0.9), red, { at: [x + side - 1.1, base + 1.6, pumpZ] });
    addMesh(box(0.9, 2.4, 0.9), teal, { at: [x + side + 1.1, base + 1.6, pumpZ] });
    addCircle(x + side, pumpZ, 1.3, base + 4);
  }

  const texture = textTexture({
    width: 256,
    height: 256,
    background: '#12a5a0',
    ink: '#fff0dc',
    lines: [
      { text: 'GAS', size: 100, y: 90 },
      { text: 'and snacks', size: 40, y: 180, maxWidth: 220 },
    ],
  });
  addMesh(cylinder(0.4, 0.4, 13, 8), dark, { at: [x + 17, base + 6, z + 14] });
  addMesh(box(7, 7, 1.2), neon(0xffffff, { map: texture }), {
    at: [x + 17, base + 13, z + 14],
    shadow: false,
  });
  addCircle(x + 17, z + 14, 0.6, base + 12);
}

export function buildDesertLandmarks() {
  buildFossil();
  buildShowboat();
  buildTruck();
  buildCanyonJump();
  buildBoulderArches();
  buildMotel();
  buildMotelSign();
}
