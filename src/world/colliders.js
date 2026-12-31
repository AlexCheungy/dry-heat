/**
 * What the car can touch, kept apart from what is drawn. Landmarks register themselves here
 * as they are built, and the physics reads these lists.
 */
import { lerp } from '../math.js';
import { propHeight } from './solids.js';
import { terrainHeight } from './terrain.js';

const { abs, max } = Math;

/** Posts, trunks and rocks to bump into: {x, z, radius, top}. */
export const circles = [];

/** Sloping slabs to drive on: ramps, and the short segments that make up a highway. */
export const decks = [];

/** Box buildings: solid sides, and a roof to land on. */
export const buildings = [];

/** Curved tops such as the sphere: {x, z, reach, height(dx, dz)}. */
export const surfaces = [];

export function addCircle(x, z, radius, top, owner) {
  circles.push({ x, z, radius, top, owner });
}

export function addCircleOnTerrain(x, z, radius, height = 20) {
  addCircle(x, z, radius, terrainHeight(x, z) + height);
}

/** Position on a deck: `along` runs 0..1, `beyondEdge` is negative while on the deck. */
function locateOnDeck(deck, x, z) {
  const dx = x - deck.x;
  const dz = z - deck.z;
  return {
    along: (dx * deck.sin + dz * deck.cos) / deck.length + 0.5,
    beyondEdge: abs(dx * deck.cos - dz * deck.sin) - deck.width / 2,
  };
}

const isNear = (deck, x, z, distance) => abs(x - deck.x) + abs(z - deck.z) <= distance;

/** The highest thing to stand on at x, z that is not above something at height y. */
export function surfaceHeight(x, z, y) {
  let height = terrainHeight(x, z);

  for (const deck of decks) {
    if (!isNear(deck, x, z, 90)) continue;
    const { along, beyondEdge } = locateOnDeck(deck, x, z);
    const overlap = deck.isHighway ? 0.3 : 0; // highway segments overlap so bends have no gaps
    if (along < -overlap || along > 1 + overlap || beyondEdge > (deck.bank || 0)) continue;
    const bankDrop = beyondEdge > 0 ? (beyondEdge / deck.bank) * deck.rise : 0;
    const top = lerp(deck.startY, deck.endY, along) - bankDrop;
    if (top > height && top < y + 1) height = top;
  }

  for (const surface of surfaces) {
    const dx = x - surface.x;
    const dz = z - surface.z;
    if (abs(dx) > surface.reach || abs(dz) > surface.reach) continue;
    const top = surface.height(dx, dz);
    if (top > height && top < y + 2.2) height = top;
  }

  for (const { minX, maxX, minZ, maxZ, top } of buildings) {
    if (top > height && top < y + 1 && x > minX && x < maxX && z > minZ && z < maxZ) height = top;
  }
  return propHeight(x, z, y, height);
}

/** Inside a highway's earth bank, which only happens when arriving from underneath. */
export function isInsideBank(x, z, y) {
  return decks.some((deck) => {
    if (!deck.bank || deck.rise > 6.5 || !isNear(deck, x, z, 45)) return false;
    const { along, beyondEdge } = locateOnDeck(deck, x, z);
    const out = max(0, beyondEdge);
    if (along < 0 || along > 1 || out >= deck.bank) return false;
    return lerp(deck.startY, deck.endY, along) - (out / deck.bank) * deck.rise > y + 1;
  });
}
