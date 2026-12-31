/** Keep rendering between adjacent fixed physics poses, even on high-refresh screens. */
import * as THREE from 'three';
import { lerp, wrapAngle } from '../math.js';

export function createCarView(car) {
  const pose = () => ({
    position: new THREE.Vector3(),
    forward: new THREE.Vector3(),
    up: new THREE.Vector3(),
  });
  const previous = pose();
  const view = Object.assign(Object.create(car), pose());
  function capture() {
    previous.position.copy(car.position);
    previous.forward.copy(car.forward);
    previous.up.copy(car.up);
    previous.yaw = car.yaw;
    previous.wheelAngle = car.wheelAngle;
    previous.bounce = car.bounce;
  }
  capture();
  function sample(alpha) {
    view.position.lerpVectors(previous.position, car.position, alpha);
    view.forward.lerpVectors(previous.forward, car.forward, alpha).normalize();
    view.up.lerpVectors(previous.up, car.up, alpha).normalize();
    view.yaw = previous.yaw + wrapAngle(car.yaw - previous.yaw) * alpha;
    view.wheelAngle = lerp(previous.wheelAngle, car.wheelAngle, alpha);
    view.bounce = lerp(previous.bounce, car.bounce, alpha);
    return view;
  }
  return { capture, sample };
}
