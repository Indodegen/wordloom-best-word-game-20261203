// Keyboard and pointer input for the loom. Held keys are not used; one-shot presses
// (start, submit, cancel, pause) are queued as bit flags and taken once by the loop,
// so a press between two frames is never lost and never counted twice.
// Tracing works three ways: drag across tiles, click tiles one by one, or type
// the letters — a typed letter joins the nearest matching neighbour tile.
import { GRID } from './config.js';

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_SUBMIT = 4;
export const ACTION_CANCEL = 8;

const CONFIRM = new Set(['Space', 'Enter']);
const PAUSE = new Set(['KeyP']);
const CANCEL = new Set(['Escape']);
const LETTERS = new Set('ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('').map((c) => `Key${c}`));

export function createInput(canvas, tileAt) {
  let actions = 0;
  let typed = [];
  let dragging = false;
  let dragMoved = false;
  let lastPointer = null;
  const traceHandlers = { down: null, move: null, up: null };

  function onTraceDown(cell) {
    if (traceHandlers.down) traceHandlers.down(cell);
  }
  function onTraceMove(cell) {
    if (traceHandlers.move) traceHandlers.move(cell);
  }
  function onTraceUp() {
    if (traceHandlers.up) traceHandlers.up();
  }

  window.addEventListener('keydown', (event) => {
    if (CONFIRM.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
      event.preventDefault();
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else if (CANCEL.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CANCEL;
    } else if (LETTERS.has(event.code)) {
      if (!event.repeat) typed.push(event.code.slice(3));
    } else if (event.code === 'Backspace') {
      if (!event.repeat) typed.push('\b');
    } else return;
    event.preventDefault();
  });

  canvas.addEventListener('pointerdown', (event) => {
    const cell = tileAt(event.clientX, event.clientY);
    dragging = true;
    dragMoved = false;
    lastPointer = { x: event.clientX, y: event.clientY };
    if (cell) onTraceDown(cell);
    else actions |= ACTION_CONFIRM;
  });
  canvas.addEventListener('pointermove', (event) => {
    if (!dragging) return;
    if (lastPointer && Math.hypot(event.clientX - lastPointer.x, event.clientY - lastPointer.y) > 12) dragMoved = true;
    const cell = tileAt(event.clientX, event.clientY);
    if (cell) onTraceMove(cell);
  });
  window.addEventListener('pointerup', () => {
    if (!dragging) return;
    dragging = false;
    onTraceUp();
  });
  // A key released while the tab is hidden never sends keyup: nothing is held here.

  return {
    /** Register the trace callbacks: down starts a trace, move extends it, up ends it. */
    onTrace(handlers) {
      traceHandlers.down = handlers.down;
      traceHandlers.move = handlers.move;
      traceHandlers.up = handlers.up;
    },
    /** True when the last pointer gesture was a drag (submit on release) rather than a click. */
    wasDrag() {
      return dragMoved;
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    /** Letters typed since the last call (a '\b' entry means Backspace). */
    takeTyped() {
      const taken = typed;
      typed = [];
      return taken;
    },
  };
}

export { GRID };
