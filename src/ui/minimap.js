/** The round map in the corner. North, and the Strip, are at the top. */
import { buildings } from '../world/colliders.js';
import { dustDevils } from '../world/dustDevils.js';
import { terrainColor } from '../world/ground.js';
import { highways } from '../world/highways.js';
import { casinoRoutes } from '../world/strip/tracks.js';
import { EIFFEL_TOWER } from '../world/strip/eiffelTower.js';
import { LAKE } from '../world/strip/fountainLake.js';
import { LED_SPHERE } from '../world/strip/ledSphere.js';
import { TOWER } from '../world/strip/observationTower.js';
import { BIG_ZERO, boulevard, desertRoads, terrainHeight } from '../world/terrain.js';

const { PI } = Math;

const VIEW = 280; // canvas pixels
const ZOOM = 1.5;
const METRES_PER_PIXEL = 5;
const WEST_EDGE = 950; // +x is to the left when north is up
const NORTH_EDGE = 2400;
const INK = '#3a1730';

const mapX = (x) => (WEST_EDGE - x) / METRES_PER_PIXEL;
const mapY = (z) => (NORTH_EDGE - z) / METRES_PER_PIXEL;

const base = document.createElement('canvas');
base.width = 380;
base.height = 670;
const view = document.getElementById('map').getContext('2d');

function paintLand(context) {
  const image = context.createImageData(base.width, base.height);
  let i = 0;
  for (let row = 0; row < base.height; row++) {
    for (let column = 0; column < base.width; column++) {
      const x = WEST_EDGE - column * METRES_PER_PIXEL;
      const z = NORTH_EDGE - row * METRES_PER_PIXEL;
      const { r, g, b } = terrainColor(x, z, terrainHeight(x, z), 0);
      image.data.set([r * 255, g * 255, b * 255, 255], i);
      i += 4;
    }
  }
  context.putImageData(image, 0, 0);
}

function strokeLine(context, line, color, width) {
  context.strokeStyle = color;
  context.lineWidth = width;
  context.beginPath();
  for (const { x, z } of line) context.lineTo(mapX(x), mapY(z));
  context.stroke();
}

function fillDot(context, { x, z }, radius, color) {
  context.fillStyle = color;
  context.beginPath();
  context.arc(mapX(x), mapY(z), radius, 0, 2 * PI);
  context.fill();
}

/** Paints everything that never moves. Call once, after the world is built. */
export function buildMinimap() {
  const context = base.getContext('2d');
  paintLand(context);
  for (const road of desertRoads) strokeLine(context, road, '#5a3a48', 4);
  strokeLine(context, boulevard, '#5a3a48', 8);
  for (const highway of highways) {
    strokeLine(context, highway, '#fff0dc', 6);
    strokeLine(context, highway, '#12a5a0', 3);
  }
  context.fillStyle = '#8f7a80';
  for (const { minX, maxX, minZ, maxZ } of buildings) {
    const width = (maxX - minX) / METRES_PER_PIXEL;
    const height = (maxZ - minZ) / METRES_PER_PIXEL;
    context.fillRect(mapX(maxX), mapY(maxZ), width, height);
  }
  for (const { path, color } of casinoRoutes) {
    strokeLine(context, path, color, 3);
    fillDot(context, path.at(-1), 2.4, color);
  }
  context.fillStyle = '#14121c'; // the pyramid
  context.fillRect(mapX(275), mapY(1045), 40, 40);
  fillDot(context, LED_SPHERE, 12, '#ff5a3c');
  fillDot(context, LAKE, 10, '#2fc4c9');
  fillDot(context, EIFFEL_TOWER, 6, '#a9825a');
  fillDot(context, TOWER, 7, '#ffd23f');
  fillDot(context, BIG_ZERO, 6, '#ff4f8b');
}

export function drawMinimap({ position, yaw }) {
  view.fillStyle = '#d9a47c';
  view.fillRect(0, 0, VIEW, VIEW);

  view.save();
  view.translate(VIEW / 2, VIEW / 2);
  view.scale(ZOOM, ZOOM);
  view.translate(-mapX(position.x), -mapY(position.z));
  view.drawImage(base, 0, 0);
  view.lineWidth = 2;
  view.strokeStyle = INK;
  for (const devil of dustDevils) {
    fillDot(view, devil, 4, '#ffd23f');
    view.stroke();
  }
  view.restore();

  view.save(); // the car: an arrow that is always in the middle
  view.translate(VIEW / 2, VIEW / 2);
  view.rotate(-yaw);
  view.fillStyle = INK;
  view.strokeStyle = '#fff';
  view.lineWidth = 3;
  view.beginPath();
  view.moveTo(0, -13);
  view.lineTo(9, 10);
  view.lineTo(-9, 10);
  view.closePath();
  view.stroke();
  view.fill();
  view.restore();
}
