/** Fashion Show: drive through the mall, or land on the canopy above it. */
import { addCircle, surfaces } from '../colliders.js';
import { addBuilding } from '../parts.js';
import {
  addMesh,
  box,
  cylinder,
  materials,
  matte,
  neon,
  onFrame,
  sphere,
  torus,
} from '../scene.js';
import { DISPLAY_FONT, paintedTexture, textTexture } from '../signs.js';
import { PLAIN } from '../terrain.js';

const { PI, floor, sqrt } = Math;

export const MALL = { x: 165, z: 1745, halfWidth: 30, halfLength: 74 };
export const CANOPY = { x: 100, y: 44, z: MALL.z, halfWidth: 32, halfLength: 78, bulge: 3.2 };

const SHOPS = [
  'Sole Mates',
  'Hat Trick',
  'Ears & Co',
  'Dune Denim',
  'Loose Change',
  'Cactus Cuts',
  'Shades',
  'Boot Hill',
];
const SHOP_COLORS = ['#e23d2e', '#12a5a0', '#ff4f8b', '#5b2a86'];

function shopfront(name, index) {
  return paintedTexture(512, 256, (context, width, height) => {
    const main = SHOP_COLORS[index % 4];
    const accent = SHOP_COLORS[(index + 1) % 4];
    context.fillStyle = main;
    context.fillRect(0, 0, width, height);
    context.fillStyle = '#fff0dc';
    context.fillRect(20, 110, width - 40, height - 110);
    context.font = `62px ${DISPLAY_FONT}`;
    context.fillText(name, width / 2, 58, 470);
    context.fillStyle = accent;
    for (let i = 0; i < 5; i++) {
      const drop = (i % 2) * 20;
      context.fillRect(55 + i * 88, 150 + drop, 48, 106 - drop);
    }
  });
}

/** Walls with a wide door at both ends, and one onto the Strip. */
function buildWalls() {
  const { x, z, halfWidth, halfLength } = MALL;
  const wall = (wallX, wallZ, width, depth) =>
    addBuilding(wallX, wallZ, width, 16, depth, materials.cream);
  wall(x + halfWidth, z, 2, halfLength * 2);
  for (const side of [-1, 1]) {
    wall(x - halfWidth, z + (side * (halfLength + 13)) / 2, 2, halfLength - 13);
    for (const end of [-1, 1]) {
      wall(x + (side * (halfWidth + 12)) / 2, z + end * halfLength, halfWidth - 12, 2);
    }
  }
  addBuilding(x, z, halfWidth * 2 + 4, 1.6, halfLength * 2 + 4, materials.stone, 15);
}

function furnish() {
  const { x, z, halfWidth, halfLength } = MALL;
  const { aqua, pink, teal } = materials;
  const tiles = matte(0xe9dccf, {
    polygonOffset: true,
    polygonOffsetFactor: -3,
    polygonOffsetUnits: -3,
  });
  const floorSize = box(halfWidth * 2, 0.1, halfLength * 2);
  addMesh(floorSize, tiles, { at: [x, PLAIN, z], shadow: false });

  SHOPS.forEach((name, i) => {
    const side = i % 2 ? 1 : -1;
    const along = [-54, -30, 30, 54][floor(i / 2)];
    addMesh(box(0.3, 9, 20), neon(0xffffff, { map: shopfront(name, i) }), {
      at: [x + side * (halfWidth - 1.4), 3.6, z + along],
      shadow: false,
    });
  });
  for (const side of [-10, 10]) {
    addMesh(box(0.5, 0.3, halfLength * 2 - 6), side < 0 ? pink : aqua, {
      at: [x + side, 14.7, z],
      shadow: false,
    });
  }
  for (const along of [-36, 36]) {
    addMesh(cylinder(3, 3.4, 1.6, 16), teal, { at: [x, -0.2, z + along] });
    addMesh(sphere(2.6, 8), matte(0x76934a), { at: [x, 2, z + along] });
    addCircle(x, z + along, 3.2, 4);
  }
  const title = textTexture({
    width: 1024,
    height: 128,
    background: '#3a1730',
    ink: '#fff0dc',
    lines: [{ text: 'Fashion Show', size: 84, y: 70 }],
  });
  addMesh(box(0.5, 6, 46), neon(0xffffff, { map: title }), {
    at: [x - halfWidth - 1.4, 12, z],
    shadow: false,
  });
}

function buildCanopy() {
  const { x, y, z, halfWidth, halfLength, bulge } = CANOPY;
  const dish = addMesh(sphere(1, 40), matte(0xd9d4cc), { at: [x, y, z] });
  dish.scale.set(halfWidth, bulge, halfLength);
  const rim = addMesh(torus(1, 0.006, 6, 80), materials.pink, { at: [x, y, z], shadow: false });
  rim.rotation.x = PI / 2;
  rim.scale.set(halfWidth + 0.2, halfLength + 0.4, 40);
  surfaces.push({
    x,
    z,
    reach: halfLength,
    height: (dx, dz) => {
      const q = (dx / halfWidth) ** 2 + (dz / halfLength) ** 2;
      return q < 0.97 ? y + bulge * sqrt(1 - q) : -99;
    },
  });

  const screens = [-38, 38].map((along) => {
    addMesh(cylinder(3.6, 3.6, 58, 18), materials.stone, { at: [x, 28, z + along] });
    addCircle(x, z + along, 3.6, 57);
    const screen = neon(0xffffff);
    addMesh(cylinder(4.4, 4.4, 22, 18), screen, { at: [x, 15, z + along], shadow: false });
    return screen;
  });
  onFrame(({ clock }) => {
    screens.forEach((screen, i) => screen.color.setHSL((clock * 0.06 + i * 0.4) % 1, 0.75, 0.6));
  });
}

export function buildMall() {
  buildWalls();
  furnish();
  buildCanopy();
}
