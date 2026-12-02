// Every tuning number and colour in one place. The playfield is a fixed 1280x720 logical
// area; the renderer scales it to the window, so no rule below depends on the screen size.
// Wordloom: a warm golden-hour loom — amber, cream and terracotta on a bright background.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** The letter board: 6 columns by 6 rows. */
export const GRID = { cols: 6, rows: 6, tile: 76, gap: 8 };
/** Top-left corner of the board inside the 1280x720 field. */
export const BOARD = { x: 348, y: 118 };

export const ROUND = { seconds: 90, bonusSeconds: 45 };
/** Score targets for levels 1, 2 and 3; reaching one weaves the next level of the tapestry. */
export const TARGETS = [120, 200, 300];
export const MAX_LEVEL = 3;

/** A word needs at least this many letters to be woven. */
export const MIN_WORD = 3;
/** The longest word the list holds. */
export const MAX_WORD = 8;

/** Letter values for scoring: rare letters weave more points. */
export const LETTER_POINTS = {
  A: 1, B: 3, C: 3, D: 2, E: 1, F: 4, G: 2, H: 4, I: 1, J: 8, K: 5, L: 1,
  M: 3, N: 1, O: 1, P: 3, Q: 10, R: 1, S: 1, T: 1, U: 1, V: 4, W: 4, X: 8,
  Y: 4, Z: 10,
};

/** How often each letter appears when a new tile is woven in (weights, not counts). */
export const LETTER_WEIGHTS = {
  A: 9, B: 2, C: 3, D: 4, E: 12, F: 2, G: 3, H: 2, I: 9, J: 1, K: 1, L: 4,
  M: 3, N: 7, O: 8, P: 2, Q: 1, R: 6, S: 7, T: 9, U: 4, V: 1, W: 2, X: 1,
  Y: 2, Z: 1,
};

export const PALETTE = {
  backdrop: '#f7ead0',
  sky: '#fdf6e3',
  panel: '#fffaf0',
  panelEdge: '#d9a441',
  board: '#f3dfae',
  tile: '#fffdf6',
  tileEdge: '#c98f2e',
  tileTrace: '#f6c453',
  gold: '#f2b705',
  goldGlow: '#ffe066',
  thread: '#b45309',
  text: '#3d2b12',
  muted: '#7a5c2e',
  accent: '#c2410c',
  green: '#2f7d32',
  red: '#b3261e',
  bar: '#e8b64c',
  barFill: '#d97706',
};

export const FONT = 'Georgia, "Times New Roman", serif';
export const FONT_UI = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'wordloom.best';
