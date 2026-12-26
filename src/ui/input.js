/** Turns keys and touch buttons into car controls and game commands. */
import { car } from '../car/car.js';
import { press, release, releaseAll } from '../controls.js';

const DRIVING_KEYS = {
  KeyW: 'gas',
  ArrowUp: 'gas',
  KeyS: 'brake',
  ArrowDown: 'brake',
  KeyA: 'left',
  ArrowLeft: 'left',
  KeyD: 'right',
  ArrowRight: 'right',
  Space: 'drift',
  ShiftLeft: 'boost',
  ShiftRight: 'boost',
};

/** What a touch button does besides its own action. Nitro's gas never dives. */
const ALSO_PRESSES = { brake: 'slide', boost: 'gas' };

/** Gas pressed again in the air means dive. */
function pressPedal(source, action) {
  press(source, action);
  if (action === 'gas' && car.airTime > 0.1) press(`${source} dive`, 'dive');
}

function releasePedal(source) {
  release(source);
  release(`${source} dive`);
}

/**
 * `game` provides isDriving, isPaused, togglePause, reset, toggleMute and toggleUnit.
 */
export function connectInput(game) {
  const commands = {
    KeyP: game.togglePause,
    KeyR: game.reset,
    KeyM: game.toggleMute,
    KeyU: game.toggleUnit,
  };

  addEventListener('keydown', (event) => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    const action = DRIVING_KEYS[event.code];
    if (action && game.isDriving()) {
      event.preventDefault();
      if (event.repeat || game.isPaused()) return;
      pressPedal(event.code, action);
    }
    if (!event.repeat) commands[event.code]?.();
  });
  addEventListener('keyup', (event) => releasePedal(event.code));
  addEventListener('blur', releaseAll);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && !game.isPaused()) game.togglePause();
  });

  for (const button of document.querySelectorAll('#touch [data-action]')) {
    const { action } = button.dataset;
    const source = `touch ${action}`;
    const extra = ALSO_PRESSES[action];
    button.addEventListener('pointerdown', (event) => {
      event.preventDefault();
      if (game.isPaused()) game.togglePause();
      pressPedal(source, action);
      if (extra) press(`${source} extra`, extra);
    });
    for (const end of ['pointerup', 'pointercancel', 'pointerleave']) {
      button.addEventListener(end, () => {
        releasePedal(source);
        release(`${source} extra`);
      });
    }
    // Holding a button must not select text or open the phone's copy menu.
    for (const hold of ['touchstart', 'contextmenu']) {
      button.addEventListener(hold, (event) => event.preventDefault(), { passive: false });
    }
  }
}
