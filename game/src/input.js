// Keyboard and pointer input for the flight game. Held keys give a steering direction,
// a pitch direction and a throttle trim; one-shot presses (start, restart, pause, mute,
// boost) are queued as bit flags and taken once by the loop, so a press between two frames
// is never lost and never counted twice. The mouse steers toward the pointer and a held
// mouse button is boost.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_MUTE = 4;
export const ACTION_RESTART = 8;

const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const CLIMB = new Set(['ArrowUp', 'KeyW']);
const DESCEND = new Set(['ArrowDown', 'KeyS']);
const THROTTLE_UP = new Set(['KeyE']);
const THROTTLE_DOWN = new Set(['KeyQ']);
const BOOST = new Set(['ShiftLeft', 'ShiftRight']);
const CONFIRM = new Set(['Space', 'Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);
const MUTE = new Set(['KeyM']);
const RESTART = new Set(['KeyR']);

export function createInput(target) {
  let left = false;
  let right = false;
  let climb = false;
  let descend = false;
  let throttleUp = false;
  let throttleDown = false;
  let boostKey = false;
  let boostPointer = false;
  let pointerX = null;
  let pointerY = null;
  let actions = 0;

  window.addEventListener('keydown', (event) => {
    if (LEFT.has(event.code)) left = true;
    else if (RIGHT.has(event.code)) right = true;
    else if (CLIMB.has(event.code)) climb = true;
    else if (DESCEND.has(event.code)) descend = true;
    else if (THROTTLE_UP.has(event.code)) throttleUp = true;
    else if (THROTTLE_DOWN.has(event.code)) throttleDown = true;
    else if (BOOST.has(event.code)) boostKey = true;
    else if (CONFIRM.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else if (MUTE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_MUTE;
    } else if (RESTART.has(event.code)) {
      if (!event.repeat) actions |= ACTION_RESTART;
    } else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    if (LEFT.has(event.code)) left = false;
    else if (RIGHT.has(event.code)) right = false;
    else if (CLIMB.has(event.code)) climb = false;
    else if (DESCEND.has(event.code)) descend = false;
    else if (THROTTLE_UP.has(event.code)) throttleUp = false;
    else if (THROTTLE_DOWN.has(event.code)) throttleDown = false;
    else if (BOOST.has(event.code)) boostKey = false;
  });
  // A key released while the tab is hidden never sends keyup: let go of everything on blur.
  window.addEventListener('blur', () => {
    left = false;
    right = false;
    climb = false;
    descend = false;
    throttleUp = false;
    throttleDown = false;
    boostKey = false;
    boostPointer = false;
  });
  target.addEventListener('pointerdown', (event) => {
    actions |= ACTION_CONFIRM;
    boostPointer = true;
    pointerX = event.clientX / window.innerWidth;
    pointerY = event.clientY / window.innerHeight;
  });
  target.addEventListener('pointerup', () => {
    boostPointer = false;
  });
  target.addEventListener('pointermove', (event) => {
    pointerX = event.clientX / window.innerWidth;
    pointerY = event.clientY / window.innerHeight;
  });
  target.addEventListener('pointerleave', () => {
    pointerX = null;
    pointerY = null;
  });

  return {
    /** -1 for left, 1 for right, 0 for neither or both; the mouse steers toward the pointer. */
    steer() {
      const keys = (right ? 1 : 0) - (left ? 1 : 0);
      if (keys !== 0 || pointerX === null) return keys;
      const dx = pointerX - 0.5;
      if (Math.abs(dx) < 0.04) return 0;
      return Math.max(-1, Math.min(1, dx * 3.2));
    },
    /** -1 to climb, 1 to descend, 0 for level; the mouse pitches toward the pointer. */
    pitch() {
      const keys = (descend ? 1 : 0) - (climb ? 1 : 0);
      if (keys !== 0 || pointerY === null) return keys;
      const dy = pointerY - 0.45;
      if (Math.abs(dy) < 0.05) return 0;
      return Math.max(-1, Math.min(1, dy * 3.0));
    },
    /** -1, 0 or 1: throttle trim from Q / E. */
    throttleTrim() {
      return (throttleUp ? 1 : 0) - (throttleDown ? 1 : 0);
    },
    boost() {
      return boostKey || boostPointer;
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
