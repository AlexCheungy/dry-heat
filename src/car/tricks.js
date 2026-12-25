const { PI, abs, floor } = Math;

// A turn counts once it is 80% complete.
const wholeTurns = (angle, turn) => floor(abs(angle) / turn + 0.2);
const named = (count, name) => (count > 1 ? `${count} × ${name}` : name);

/** Names what the car did in the air. `score` is 0 for a plain jump. */
export function describeTrick({ flips, spins, rolls }) {
  const flipCount = wholeTurns(flips, 2 * PI);
  const halfSpins = wholeTurns(spins, PI);
  const rollCount = wholeTurns(rolls, 2 * PI);
  const parts = [];
  if (flipCount) parts.push(named(flipCount, flips > 0 ? 'front flip' : 'backflip'));
  if (halfSpins) parts.push(`${halfSpins * 180} spin`);
  if (rollCount) parts.push(named(rollCount, 'barrel roll'));
  return { text: parts.join(' + '), score: flipCount * 2 + halfSpins + rollCount * 2 };
}
