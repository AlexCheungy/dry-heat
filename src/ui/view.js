import { scene } from '../world/scene.js';
import { camera, resizeCamera } from './camera.js';

export const draw = (renderer) => renderer.render(scene, camera);

/** Resizing wipes the picture, and nothing else redraws it while paused, so draw at once. */
export function fitView(renderer, width, height) {
  renderer.setSize(width, height, false);
  resizeCamera(width, height);
  draw(renderer);
}
