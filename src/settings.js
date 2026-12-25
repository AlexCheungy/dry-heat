export const reducedMotion = matchMedia('(prefers-reduced-motion:reduce)').matches;
export const isTouch = matchMedia('(pointer:coarse)').matches;

const PREFIX = 'dryheat-';

// Storage can be missing or blocked. The game then simply forgets between visits.
export function load(name) {
  try {
    return localStorage.getItem(PREFIX + name);
  } catch {
    return null;
  }
}

export function save(name, value) {
  try {
    localStorage.setItem(PREFIX + name, value);
  } catch {
    // Nothing to do: the value still applies until the page closes.
  }
}
