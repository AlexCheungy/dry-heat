import * as THREE from 'three';
import { controls } from '../controls.js';
import { clamp, ease } from '../math.js';
import { LOOP_RADIUS, tracks } from '../world/strip/tracks.js';
import { car, carEvents } from './car.js';
import { touchDown } from './flying.js';
import { GRAVITY, WHEEL_RADIUS } from './constants.js';

const left = new THREE.Vector3();

/** All street entrances face across the boulevard. The last roof feeds the return northwards. */
export function enterTrack(previousX, previousZ) {
  if (!car.grounded) return false;
  const { position, velocity } = car;
  for (const track of tracks) {
    for (let direction = 1; direction >= -1; direction -= 2) {
      // Grand Canal crosses the rooftop along z and the street along x.
      const rooftop =
        (track.mode === 'return' && direction === 1) ||
        (track.mode === 'launch' && direction === -1);
      const axis = rooftop ? 'z' : 'x';
      const previous = rooftop ? previousZ : previousX;
      const speed = velocity[axis];
      if (Math.abs(speed) < 1) continue;
      const { point, forward, left: entryLeft } = track.frames.at(direction === 1 ? 0 : -1);
      if (
        (previous - point[axis]) * speed >= 0 ||
        (position[axis] - point[axis]) * speed < 0 ||
        speed * forward[axis] * direction <= 0 ||
        Math.abs(position.y - point.y) > 1
      ) {
        continue;
      }
      const offset = rooftop ? position.x - point.x : (position.z - point.z) * entryLeft.z;
      if (Math.abs(offset) > 10) continue;
      startRide(
        track,
        direction,
        Math.abs(position[axis] - point[axis]),
        offset,
        forward,
        entryLeft,
      );
      carEvents.message(track.name);
      return true;
    }
  }
  return false;
}

function startRide(track, direction, distance, offset, forward, across) {
  const lateralSpeed = car.velocity.dot(across) * direction;
  const speed = car.velocity.dot(forward) * direction;
  car.trackRide = {
    track,
    direction,
    distance,
    offset,
    slope: forward.y * direction,
    heading: Math.atan2(lateralSpeed, speed),
    speed: Math.hypot(speed, lateralSpeed),
    lateralSpeed,
  };
}

const span = new THREE.Vector3();
const relative = new THREE.Vector3();
const tangent = new THREE.Vector3();
const normal = new THREE.Vector3();

/** Recover the exact track station from the two triangles of a ribbon segment. */
export function landOnTrack({ face, point, normal: hitNormal }) {
  const { track, segment } = face;
  const { frames, length } = track;
  const a = frames[segment];
  const b = frames[segment + 1];
  span.subVectors(b.point, a.point);
  relative.subVectors(point, a.point);
  const t = clamp(relative.dot(span) / span.lengthSq());
  tangent.lerpVectors(a.forward, b.forward, t).normalize();
  left.lerpVectors(a.left, b.left, t).normalize();
  normal.crossVectors(tangent, left).normalize();
  if (normal.dot(hitNormal) < 0.65 || normal.dot(car.velocity) > 0) return false;
  const offset = relative.addScaledVector(span, -t).dot(left);
  if (Math.abs(offset) > 11) return false;
  car.position.lerpVectors(a.point, b.point, t).addScaledVector(left, offset);
  if (!car.grounded && !touchDown(normal)) return true;
  const direction = car.velocity.dot(tangent) < 0 ? -1 : 1;
  const fraction = (segment + t) / (frames.length - 1);
  startRide(
    track,
    direction,
    length * (direction > 0 ? fraction : 1 - fraction),
    offset,
    tangent,
    left,
  );
  car.grounded = true;
  car.airTime = 0;
  car.launched = false;
  rideTrack(0, false);
  return true;
}

// Resolve throttle, braking and tyre slip in the local plane of the road.
// Signed speed allows a stalled climb to roll back down the same wall.
function driveOnTrack(ride, dt, boosting) {
  const drifting = controls.drift || (controls.slide && Math.abs(car.steer) > 0.3);
  const throttle = boosting ? 46 : controls.gas ? 29 : 0;
  const limit = boosting ? 100 : 72;
  ride.speed += dt * (throttle * Math.max(0, 1 - ride.speed / limit) - GRAVITY * ride.slope);
  if (!throttle) ride.speed *= Math.exp(-0.09 * dt);
  if (ride.speed > limit) ride.speed = limit + (ride.speed - limit) * Math.exp(-0.4 * dt);
  if (controls.brake && !drifting) {
    if (ride.speed > 0) ride.speed = Math.max(0, ride.speed - 42 * dt);
    else if (ride.speed > -15) ride.speed = Math.max(-15, ride.speed - 18 * dt);
  }
  const steering = car.steer * clamp(ride.speed / 15, -1, 1);
  const target = steering * (drifting ? 0.85 : 0.48);
  ride.heading += (target - ride.heading) * ease(drifting ? 5 : 8, dt);
  const sideways = ride.speed * Math.sin(ride.heading);
  ride.lateralSpeed += (sideways - ride.lateralSpeed) * ease(drifting ? 3 : 10, dt);
  ride.offset += ride.direction * ride.lateralSpeed * dt;
  ride.distance += ride.speed * Math.cos(ride.heading) * dt;
}

export function rideTrack(dt, boosting) {
  const ride = car.trackRide;
  const { track, direction } = ride;
  const { frames, length } = track;
  driveOnTrack(ride, dt, boosting);
  const progress = clamp(ride.distance / length);
  const sample = (direction === 1 ? progress : 1 - progress) * (frames.length - 1);
  const index = Math.min(frames.length - 2, Math.floor(sample));
  const a = frames[index];
  const b = frames[index + 1];
  const t = sample - index;
  left.lerpVectors(a.left, b.left, t).normalize();
  car.forward.lerpVectors(a.forward, b.forward, t).normalize().multiplyScalar(direction);
  car.up.crossVectors(car.forward, left).normalize().multiplyScalar(direction);
  car.position.lerpVectors(a.point, b.point, t).addScaledVector(left, ride.offset);
  ride.slope = car.forward.y;
  const longitudinal = ride.speed * Math.cos(ride.heading);
  car.velocity.copy(car.forward).multiplyScalar(longitudinal);
  car.velocity.addScaledVector(left, direction * ride.lateralSpeed);
  car.forward.applyAxisAngle(car.up, ride.heading);
  car.yaw = Math.atan2(car.forward.x, car.forward.z);
  car.wheelAngle += (ride.speed * dt) / WHEEL_RADIUS;
  car.airTime = 0;
  car.grounded = true;
  // Leave the edge with the actual velocity, or fall if gravity wins at the loop crown.
  const lostGrip = car.up.y < 0 && longitudinal ** 2 < -GRAVITY * LOOP_RADIUS * car.up.y;
  if (Math.abs(ride.offset) > 11 || lostGrip) {
    car.trackRide = null;
    car.grounded = false;
    return;
  }
  if (progress === 1 || ride.distance < 0) {
    car.trackRide = null;
    if (track.mode === 'launch' && direction === 1 && progress === 1) {
      carEvents.message('Chain the rooftops');
    }
  }
}
