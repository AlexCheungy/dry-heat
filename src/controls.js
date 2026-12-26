/**
 * What the player is asking the car to do. Several keys or buttons can hold the same action,
 * and it stays on until the last of them is released.
 */
export const controls = {
  gas: false,
  brake: false,
  left: false,
  right: false,
  drift: false,
  /** The phone's Brake button: turning while braking slides the car. Does nothing in the air. */
  slide: false,
  boost: false,
  /** Nose down in the air. Landing clears it, so it must be pressed again for each jump. */
  dive: false,
};

const heldBy = new Map(); // source, such as 'KeyW' -> action

export function press(source, action) {
  heldBy.set(source, action);
  controls[action] = true;
}

export function release(source) {
  const action = heldBy.get(source);
  if (!action) return;
  heldBy.delete(source);
  controls[action] = [...heldBy.values()].includes(action);
}

export function releaseAll() {
  heldBy.clear();
  for (const action of Object.keys(controls)) controls[action] = false;
}
