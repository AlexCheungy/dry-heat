const { atan2, cos, exp, floor, max, min, sin } = Math;

export const clamp = (value, low = 0, high = 1) => max(low, min(high, value));
export const lerp = (a, b, t) => a + (b - a) * t;

export function smoothstep(from, to, value) {
  const t = clamp((value - from) / (to - from));
  return t * t * (3 - 2 * t);
}

/** How far to move towards a target this step, independent of the frame rate. */
export const ease = (rate, dt) => 1 - exp(-rate * dt);

/** Wraps an angle to the range -PI..PI. */
export const wrapAngle = (angle) => atan2(sin(angle), cos(angle));

/** Yaw that faces from one {x, z} point to another. Yaw 0 looks along +z. */
export const headingTo = (from, to) => atan2(to.x - from.x, to.z - from.z);

/** The point `distance` to the side of `point` for something facing `yaw`. */
export const sidestep = (point, yaw, distance) => ({
  x: point.x + cos(yaw) * distance,
  z: point.z - sin(yaw) * distance,
});

/** A small repeatable random number generator (0..1). */
export function createRandom(seed) {
  let state = seed;
  return () => {
    state = (state * 16807) % 2147483647;
    return state / 2147483647;
  };
}

/** Shared by everything that builds the world, so the map is the same on every load. */
export const worldRandom = createRandom(11);

export function hash(x, y) {
  const value = sin(x * 127.1 + y * 311.7) * 43758.5453;
  return value - floor(value);
}

/** Smooth 2D noise, 0..1. */
export function noise(x, y) {
  const i = floor(x);
  const j = floor(y);
  const u = smoothstep(0, 1, x - i);
  const v = smoothstep(0, 1, y - j);
  return lerp(lerp(hash(i, j), hash(i + 1, j), u), lerp(hash(i, j + 1), hash(i + 1, j + 1), u), v);
}
