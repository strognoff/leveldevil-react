export type InputState = {
  forward: boolean;
  backward: boolean;
  jump: boolean;
  up: boolean;
  down: boolean;
  revive: boolean;
  reset: boolean;
  god: boolean;
  pause: boolean;
};

const EMPTY: InputState = {
  forward: false,
  backward: false,
  jump: false,
  up: false,
  down: false,
  revive: false,
  reset: false,
  god: false,
  pause: false,
};

export const createInput = () => {
  const keys = new Set<string>();
  const justPressed = new Set<string>();
  const justReleased = new Set<string>();

  const onKeyDown = (e: KeyboardEvent) => {
    // Prevent default scrolling on arrow / space.
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) {
      e.preventDefault();
    }
    if (e.repeat) return;
    if (!keys.has(e.code)) justPressed.add(e.code);
    keys.add(e.code);
  };
  const onKeyUp = (e: KeyboardEvent) => {
    keys.delete(e.code);
    justReleased.add(e.code);
  };
  const onBlur = () => {
    keys.clear();
    justPressed.clear();
    justReleased.clear();
  };

  if (typeof window !== 'undefined') {
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
  }

  return {
    snapshot(): InputState {
      return {
        forward: keys.has('KeyD') || keys.has('ArrowRight'),
        backward: keys.has('KeyA') || keys.has('ArrowLeft'),
        jump: keys.has('KeyW') || keys.has('Space') || keys.has('ArrowUp'),
        up: keys.has('KeyW') || keys.has('ArrowUp'),
        down: keys.has('KeyS') || keys.has('ArrowDown'),
        revive:
          keys.has('KeyD') ||
          keys.has('ArrowRight') ||
          keys.has('KeyA') ||
          keys.has('ArrowLeft') ||
          keys.has('KeyW') ||
          keys.has('Space') ||
          keys.has('ArrowUp'),
        reset: keys.has('KeyR'),
        god: justPressed.has('KeyG'),
        pause: justPressed.has('Escape') || justPressed.has('KeyP'),
      };
    },
    /** Consume the per-frame "just pressed" / "just released" sets. */
    flush() {
      justPressed.clear();
      justReleased.clear();
    },
    dispose() {
      if (typeof window !== 'undefined') {
        window.removeEventListener('keydown', onKeyDown);
        window.removeEventListener('keyup', onKeyUp);
        window.removeEventListener('blur', onBlur);
      }
    },
  };
};

export const emptyInput = (): InputState => ({ ...EMPTY });
