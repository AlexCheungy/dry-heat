/**
 * Lowers the drawing sharpness when frames come too slowly, and restores it afterwards.
 * If the higher setting turns out too slow again, it waits twice as long before the next try,
 * so the picture does not keep flickering between the two.
 */
const SLOW_FRAME = 0.04; // seconds. A steady 30 frames a second is fine
const SMOOTH_FRAME = 0.025;
const SLOW_LIMIT = 90; // frames
const LOWEST = 0.75;
const STEP = 0.8;

export function createResolutionScaler(best) {
  let ratio = best;
  let slowFrames = 0;
  let smoothFrames = 0;
  let patience = 300; // smooth frames to wait before trying a sharper picture

  /** Call with each frame's length in seconds. Returns the pixel ratio to draw at. */
  return function update(dt) {
    slowFrames = dt > SLOW_FRAME ? slowFrames + 1 : Math.max(0, slowFrames - 1);
    smoothFrames = dt < SMOOTH_FRAME ? smoothFrames + 1 : 0;
    if (slowFrames >= SLOW_LIMIT && ratio > LOWEST) {
      ratio = Math.max(LOWEST, ratio * STEP);
      patience *= 2;
      slowFrames = 0;
    } else if (smoothFrames >= patience && ratio < best) {
      ratio = Math.min(best, ratio / STEP);
      smoothFrames = 0;
    }
    return ratio;
  };
}
