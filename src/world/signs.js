/** Painted signs, and finding clear places by the road to stand them. */
import * as THREE from 'three';
import { headingTo, sidestep } from '../math.js';
import { addCircle, circles, decks } from './colliders.js';
import {
  addGroup,
  addInstances,
  addMesh,
  box,
  cone,
  cylinder,
  materials,
  matte,
  neon,
  sphere,
  torus,
} from './scene.js';
import {
  BIG_ZERO,
  MOTEL,
  desertRoads,
  distanceToLines,
  loopRoad,
  spurRoad,
  terrainHeight,
} from './terrain.js';

const { PI, abs, ceil, cos, hypot, max, min, round, sin } = Math;

export const DISPLAY_FONT = 'Bungee,Impact,sans-serif';

const repaints = [];

/** A texture painted with canvas commands. It is painted again once the web fonts arrive. */
export function paintedTexture(width, height, paint) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const texture = new THREE.CanvasTexture(canvas);
  const repaint = () => {
    const context = canvas.getContext('2d');
    context.clearRect(0, 0, width, height);
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    paint(context, width, height);
    texture.needsUpdate = true;
  };
  repaint();
  repaints.push(repaint);
  return texture;
}

export function repaintWhenFontsLoad() {
  Promise.all([document.fonts.load('40px Bungee'), document.fonts.load('40px Yellowtail')])
    .then(() => repaints.forEach((repaint) => repaint()))
    .catch(() => {}); // the fallback fonts stay
}

/** Lines of display text on a plain background. Each line is { text, size, y, maxWidth }. */
export function textTexture({ width, height, background, ink, lines }) {
  return paintedTexture(width, height, (context) => {
    context.fillStyle = background;
    context.fillRect(0, 0, width, height);
    context.fillStyle = ink;
    for (const { text, size, y, maxWidth = width } of lines) {
      context.font = `${size}px ${DISPLAY_FONT}`;
      context.fillText(text, width / 2, y, maxWidth);
    }
  });
}

/** Places that signs and plants must leave clear: {x, z, radius}. */
export const keepClear = [
  { x: BIG_ZERO.x, z: BIG_ZERO.z, radius: 32 },
  { x: MOTEL.x, z: MOTEL.z, radius: 44 },
];

/** Every roadside sign's footprint: {x, z, yaw, width, bottom, top}. */
export const roadsideSigns = [];

/** Eleven points along the foot of a sign. */
const alongSign = (sign) =>
  Array.from({ length: 11 }, (_, i) => sidestep(sign, sign.yaw, (sign.width * (i - 5)) / 10));

/** True when no ground, post, deck or road cuts through a sign. */
export function isSignClear(sign) {
  return alongSign(sign).every(({ x, z }) => {
    const hitsPost = circles.some(
      (post) =>
        post.owner !== sign &&
        hypot(post.x - x, post.z - z) < post.radius + 1.2 &&
        post.top > sign.bottom - 6,
    );
    const hitsDeck = decks.some(
      (deck) =>
        hypot(deck.x - x, deck.z - z) < hypot(deck.width, deck.length) / 2 + 2 &&
        max(deck.startY, deck.endY) > sign.bottom - 3 &&
        min(deck.startY, deck.endY) < sign.top + 9,
    );
    const inGround = terrainHeight(x, z) > sign.bottom - 1;
    return !inGround && !hitsPost && !hitsDeck && distanceToLines(desertRoads, x, z) >= 9;
  });
}

/** Finds the nearest clear spot to a point on a road, trying the preferred side first. */
function findSignSpot(road, index, offset, { width, height, lift }) {
  for (let attempt = 0; attempt < 60; attempt++) {
    const direction = attempt % 2 ? -1 : 1;
    const i = index + direction * ceil(attempt / 2) * 2;
    if (!road[i] || !road[i + 1]) continue;
    const yaw = headingTo(road[i], road[i + 1]);
    for (const side of [offset, -offset]) {
      const sign = { ...sidestep(road[i], yaw, side), yaw, width };
      const highest = max(...alongSign(sign).map(({ x, z }) => terrainHeight(x, z)));
      sign.bottom = highest + lift;
      sign.top = sign.bottom + height;
      const crowded = keepClear.some(
        (area) => hypot(area.x - sign.x, area.z - sign.z) <= area.radius + width / 2,
      );
      if (crowded || !isSignClear(sign)) continue;
      roadsideSigns.push(sign);
      keepClear.push({ x: sign.x, z: sign.z, radius: width / 2 + 13 });
      return sign;
    }
  }
  throw new Error(`No clear spot for a sign near road point ${index}`);
}

function addBillboard({ road, index, side, lines, background, ink }) {
  const spot = findSignSpot(road, index, side * 23, { width: 22, height: 8, lift: 6 });
  const { x, z, yaw, width, bottom, top } = spot;
  const height = top - bottom;
  const base = terrainHeight(x, z) - 4;
  const group = addGroup(x, base, z, yaw);
  const textureHeight = round((1024 * height) / width);
  const texture = textTexture({
    width: 1024,
    height: textureHeight,
    background,
    ink,
    lines: lines.map((text, i) => ({
      text,
      size: 88,
      y: textureHeight / 2 + (i - (lines.length - 1) / 2) * 112,
      maxWidth: 944,
    })),
  });
  const postHeight = top - base - 1;
  for (const offset of [-width * 0.36, width * 0.36]) {
    addMesh(cylinder(0.35, 0.45, postHeight, 8), materials.dark, {
      parent: group,
      at: [offset, postHeight / 2, 0.75],
    });
    const post = sidestep(spot, yaw, offset);
    addCircle(post.x, post.z, 0.7, top, spot);
  }
  const { dark } = materials;
  const faces = [dark, dark, dark, dark, dark, matte(0xffffff, { map: texture })];
  addMesh(box(width, height, 0.5), faces, { parent: group, at: [0, (bottom + top) / 2 - base, 0] });
}

function diamondShape() {
  const shape = new THREE.Shape();
  shape.moveTo(-13.5, 0.6);
  shape.quadraticCurveTo(-9.5, 4.4, -8.8, 6);
  shape.quadraticCurveTo(0, 7.2, 8.8, 6);
  shape.quadraticCurveTo(9.5, 4.4, 13.5, 0.6);
  shape.quadraticCurveTo(6.5, -2.4, 0, -7);
  shape.quadraticCurveTo(-6.5, -2.4, -13.5, 0.6);
  return shape;
}

function paintWelcome(context, width, height) {
  const write = (color, font, text, x, y, maxWidth) => {
    context.fillStyle = color;
    context.font = font;
    context.fillText(text, x, y, maxWidth);
  };
  const blue = '#2456c8';
  context.fillStyle = '#fffdf4';
  context.fillRect(0, 0, width, height);
  write(blue, '600 44px Rubik,sans-serif', 'TO', 300, 140, width);
  write(blue, '92px Yellowtail,cursive', 'Fabulous', 545, 138, width);
  write('#e2231a', '600 128px Rubik,sans-serif', 'LAS VEGAS', 512, 262, 760);
  write(blue, '600 46px Rubik,sans-serif', 'N E V A D A', 512, 376, 300);
}

function letterTexture(letter) {
  return paintedTexture(128, 128, (context) => {
    context.fillStyle = '#fffdf4';
    context.fillRect(0, 0, 128, 128);
    context.fillStyle = '#e2231a';
    context.font = '600 92px Rubik,sans-serif';
    context.fillText(letter, 64, 70);
  });
}

/** The Las Vegas welcome sign: Betty Willis's 1959 design, which she left public domain. */
export function addWelcomeSign(x, y, z, yaw) {
  const group = addGroup(x, y, z, yaw);
  const shape = diamondShape();
  const texture = paintedTexture(1024, 560, paintWelcome);

  const board = new THREE.ExtrudeGeometry(shape, { depth: 1.2, bevelEnabled: false });
  const { position, uv } = board.attributes;
  for (let i = 0; i < uv.count; i++) {
    uv.setXY(i, 0.5 - position.getX(i) / 27, (position.getY(i) + 7) / 14.8);
  }
  const face = matte(0xffffff, {
    map: texture,
    emissive: 0xffffff,
    emissiveMap: texture,
    emissiveIntensity: 0.3,
  });
  addMesh(board, [face, materials.gold], { parent: group, at: [0, 13, 0] });

  const blue = matte(0x2456c8);
  for (const side of [-4.6, 4.6]) {
    addMesh(box(1.3, 29, 1.3), blue, { parent: group, at: [side, 12.5, 1.9] });
  }
  addMesh(box(10.5, 1, 1), blue, { parent: group, at: [0, 26.6, 1.9] });

  [...'WELCOME'].forEach((letter, i) => {
    const at = [(3 - i) * 2.75, 20.6 - abs(i - 3) * 0.12, -0.35];
    const options = { parent: group, at, shadow: false };
    const material = neon(0xffffff, { map: letterTexture(letter) });
    addMesh(new THREE.CircleGeometry(1.35, 24), material, options).rotation.y = PI;
    addMesh(torus(1.4, 0.13, 6, 24), materials.gold, options);
  });

  const red = neon(0xe2231a);
  for (let i = 0; i < 8; i++) {
    const angle = (i * PI) / 4;
    const longRay = i % 4 === 0 ? 4.4 : 3.2;
    const length = i % 2 ? 2.2 : longRay;
    const ray = addMesh(cone(0.55, length, 4), i % 2 ? materials.gold : red, {
      parent: group,
      at: [(-sin(angle) * length) / 2, 26 + (cos(angle) * length) / 2, -0.2],
      shadow: false,
    });
    ray.rotation.z = angle;
  }

  group.updateMatrixWorld();
  const bulbs = shape.getSpacedPoints(64).map((point) => (bulb) => {
    bulb.position.set(point.x, point.y + 13, -0.15).applyMatrix4(group.matrixWorld);
  });
  addInstances(sphere(0.24, 8), materials.gold, bulbs, { shadow: false });
}

export function buildRoadsideSigns() {
  const spot = findSignSpot(spurRoad, 34, 26, { width: 28, height: 20, lift: 6 });
  addWelcomeSign(spot.x, spot.bottom - 6, spot.z, spot.yaw);
  for (const side of [-4.6, 4.6]) {
    const post = sidestep(spot, spot.yaw, side);
    addCircle(post.x, post.z, 1.1, spot.top, spot);
  }

  addBillboard({
    road: spurRoad,
    index: 75,
    side: -1,
    lines: ['The Big Zero', 'stay left, stay fast'],
    background: '#3a1730',
    ink: '#ffd23f',
  });
  addBillboard({
    road: loopRoad,
    index: 60,
    side: 1,
    lines: ['Loose lug nuts', 'tight curves'],
    background: '#e23d2e',
    ink: '#fff0dc',
  });
  addBillboard({
    road: loopRoad,
    index: 300,
    side: -1,
    lines: ['Last ice', 'for forty miles'],
    background: '#12a5a0',
    ink: '#fff0dc',
  });
  addBillboard({
    road: loopRoad,
    index: 560,
    side: 1,
    lines: ['You look lucky', 'drink some water'],
    background: '#ffd23f',
    ink: '#3a1730',
  });
}
