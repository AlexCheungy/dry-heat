/** Lucky Lepus: a giant waving neon cowboy jackrabbit, our own design. */
import * as THREE from 'three';
import { reducedMotion } from '../../settings.js';
import { addCircle } from '../colliders.js';
import { addGroup, addMesh, box, cylinder, materials, neon, onFrame } from '../scene.js';
import { paintedTexture, textTexture } from '../signs.js';
import { PLAIN } from '../terrain.js';

const { PI, sin } = Math;

// SVG paths on a 512 x 1024 canvas.
const HAT_BRIM = 'M90 218 C150 190 370 190 430 218 C370 246 150 246 90 218Z';
const SCARF = 'M200 392 L318 392 L258 470Z';
const BOOTS =
  'M140 900 L240 900 L240 985 L90 985 C92 950 130 950 140 930Z ' +
  'M278 900 L376 900 C384 940 430 950 432 985 L278 985Z';
const HAND = 'M88 210 C40 120 60 40 90 60 L100 20 L126 60 L150 14 L160 66 C215 60 200 150 168 210';

// prettier-ignore
const BODY = {
  fills: [
    ['#8a5f43', 'M205 190 C150 90 150 20 185 12 C225 20 235 110 238 190Z M285 190 C290 100 320 20 352 26 C385 50 345 130 322 195Z'],
    ['#b98a63', 'M175 260 C170 190 345 190 345 262 C350 350 300 385 258 385 C215 385 172 345 175 260Z'],
    ['#7b2f8c', 'M165 400 L355 400 L345 640 L175 640Z'],
    ['#1c3f7a', 'M172 640 L348 640 L372 900 L280 900 L262 720 L236 900 L146 900Z'],
    ['#a34a24', BOOTS],
    ['#12a5a0', `${HAT_BRIM} M180 208 C176 120 345 120 340 208Z`],
    ['#ffd23f', SCARF],
  ],
  tubes: [
    ['#4ff2e0', 8, `${HAT_BRIM} M180 204 C176 120 345 120 340 204`],
    ['#ffb27a', 7, 'M205 125 C150 80 160 20 185 12 C215 20 228 80 232 122 M288 122 C300 80 325 20 352 26 C378 50 345 110 325 135 M178 262 C172 350 215 385 258 385 C300 385 350 350 344 262'],
    ['#fff3c4', 7, 'M205 285 a14 18 0 1 0 28 0 a14 18 0 1 0 -28 0 M288 288 Q305 270 322 288 M225 335 Q262 368 300 332 M246 350 L246 372 L274 372 L274 350'],
    ['#ff7ad9', 8, 'M165 400 L175 640 M355 400 L345 640 M258 470 L258 630 M165 400 C100 450 96 540 150 610'],
    ['#ffd23f', 8, `${SCARF} M170 640 L350 640 M238 628 h40 v26 h-40Z`],
    ['#5aa0ff', 9, 'M172 655 L146 900 M348 655 L372 900 M260 720 L236 900 M264 720 L280 900'],
    ['#ff8a3c', 8, BOOTS],
  ],
};

const ARM = {
  fills: [
    ['#7b2f8c', 'M100 500 L156 500 L160 210 L96 210Z'],
    ['#b98a63', `${HAND}Z`],
  ],
  tubes: [
    ['#ff7ad9', 9, 'M100 500 L96 210 M156 500 L160 210'],
    ['#ffb27a', 8, HAND],
  ],
};

/** Flat paint first, then glowing tubes on top. */
function neonPicture(width, height, { fills, tubes }) {
  const texture = paintedTexture(width, height, (context) => {
    for (const [color, path] of fills) {
      context.fillStyle = color;
      context.fill(new Path2D(path));
    }
    context.lineCap = 'round';
    context.lineJoin = 'round';
    for (const [color, thickness, path] of tubes) {
      context.shadowColor = color;
      context.shadowBlur = 14;
      context.strokeStyle = color;
      context.lineWidth = thickness;
      context.stroke(new Path2D(path));
    }
    context.shadowBlur = 0;
  });
  return neon(0xffffff, {
    map: texture,
    transparent: true,
    alphaTest: 0.04,
    side: THREE.DoubleSide,
  });
}

export function buildNeonRabbit() {
  const x = -52;
  const z = 1935;
  const group = addGroup(x, PLAIN, z);
  const body = addMesh(new THREE.PlaneGeometry(24, 48), neonPicture(512, 1024, BODY), {
    parent: group,
    at: [0, 30, 0],
    shadow: false,
  });
  body.rotation.y = PI;

  const shoulder = addGroup(-4.2, 34.5, -0.5, 0, group);
  const arm = addMesh(new THREE.PlaneGeometry(8, 17), neonPicture(256, 512, ARM), {
    parent: shoulder,
    at: [0, 8, 0],
    shadow: false,
  });
  arm.userData.motionRadius = 18;
  arm.rotation.y = PI;
  onFrame(({ clock }) => {
    shoulder.rotation.z = reducedMotion ? 0.7 : 0.75 + sin(clock * 2.4) * 0.28;
  });

  for (const side of [-6, 6]) {
    addMesh(cylinder(0.7, 0.9, 50, 8), materials.dark, { at: [x + side, 24, z + 1.5] });
    addCircle(x + side, z + 1.5, 0.9, 50);
  }
  const title = textTexture({
    width: 512,
    height: 96,
    background: '#3a1730',
    ink: '#ffd23f',
    lines: [{ text: 'Lucky Lepus', size: 62, y: 52, maxWidth: 480 }],
  });
  addMesh(box(26, 5, 1), neon(0xffffff, { map: title }), { at: [x, 4, z], shadow: false });
  addCircle(x, z, 3, 6);
}
