// HEARTHWOOD — input: keyboard and mouse, read once per frame.
// Keys are polled (held state); one-shot actions are consumed by takeActions().
// Mouse clicks carry their world position through the camera the game hands in.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_CRAFT = 4;
export const ACTION_INVENTORY = 8;
export const ACTION_USE = 16;

export function createInput(canvas, getCamera) {
  const keys = new Set();
  let actions = 0;
  let mouseDown = false;
  let mouseX = 0, mouseY = 0;
  let digit = -1;

  function keyName(e) {
    return e.key.length === 1 ? e.key.toLowerCase() : e.key;
  }

  window.addEventListener('keydown', (e) => {
    const k = keyName(e);
    if ([' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) e.preventDefault();
    if (e.repeat) return;
    keys.add(k);
    if (k === ' ' || k === 'enter') actions |= ACTION_CONFIRM;
    if (k === 'p' || k === 'escape') actions |= ACTION_PAUSE;
    if (k === 'c') actions |= ACTION_CRAFT;
    if (k === 'i' || k === 'tab') actions |= ACTION_INVENTORY;
    if (k === 'q') actions |= ACTION_USE;
    if (k >= '1' && k <= '9') digit = Number(k) - 1;
  });
  window.addEventListener('keyup', (e) => keys.delete(keyName(e)));
  window.addEventListener('blur', () => keys.clear());

  // Mouse positions are stored in canvas-buffer pixels: the canvas is
  // stretched by CSS to fill the window, so CSS pixels must be scaled by the
  // buffer-to-display ratio at the time of the event.
  function storeMouse(e) {
    const r = canvas.getBoundingClientRect();
    mouseX = (e.clientX - r.left) * (canvas.width / r.width);
    mouseY = (e.clientY - r.top) * (canvas.height / r.height);
  }

  canvas.addEventListener('mousedown', (e) => {
    mouseDown = true;
    storeMouse(e);
  });
  window.addEventListener('mouseup', () => { mouseDown = false; });
  canvas.addEventListener('mousemove', storeMouse);
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  function worldMouse() {
    const cam = getCamera();
    return { x: cam.x + mouseX, y: cam.y + mouseY };
  }

  return {
    /** Held movement keys + sprint, for the simulation step. */
    read() {
      const m = worldMouse();
      return {
        up: keys.has('w') || keys.has('arrowup'),
        down: keys.has('s') || keys.has('arrowdown'),
        left: keys.has('a') || keys.has('arrowleft'),
        right: keys.has('d') || keys.has('arrowright'),
        sprint: keys.has('shift'),
        action: keys.has('e'),
        mouseDown,
        mouseWorldX: m.x,
        mouseWorldY: m.y,
      };
    },
    /** One-shot actions pressed since the last call, as a bitmask. */
    takeActions() {
      const a = actions;
      actions = 0;
      return a;
    },
    /** Hotbar digit pressed since the last call, or -1. */
    takeDigit() {
      const d = digit;
      digit = -1;
      return d;
    },
    /** The mouse position in world coordinates right now. */
    mouseWorld() {
      return worldMouse();
    },
  };
}
