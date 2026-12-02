// The trace: the path a player draws across neighbouring tiles to spell a word.
// A trace is a list of cells; each new cell must touch the last one (8 directions)
// and must not repeat a cell already in the path.
import { GRID, MIN_WORD } from './config.js';
import { letterAt } from './grid.js';
import { isWord } from './words.js';

/** An empty trace, ready for the first tile. */
export function createTrace() {
  return { cells: [] };
}

/** True when two cells touch, counting diagonals. */
export function isAdjacent(a, b) {
  const dr = Math.abs(a.row - b.row);
  const dc = Math.abs(a.col - b.col);
  return dr <= 1 && dc <= 1 && (dr !== 0 || dc !== 0);
}

/** True when `cell` is already part of the trace. */
export function traceHas(trace, cell) {
  return trace.cells.some((c) => c.row === cell.row && c.col === cell.col);
}

/** True when `cell` may be added next: on the board, unvisited, beside the last cell. */
export function canAdd(trace, cell) {
  if (cell.row < 0 || cell.row >= GRID.rows || cell.col < 0 || cell.col >= GRID.cols) return false;
  if (traceHas(trace, cell)) return false;
  if (trace.cells.length === 0) return true;
  return isAdjacent(trace.cells[trace.cells.length - 1], cell);
}

/** Add `cell` to the trace when it is allowed; returns true when it was added. */
export function addToTrace(trace, cell) {
  if (!canAdd(trace, cell)) return false;
  trace.cells.push({ row: cell.row, col: cell.col });
  return true;
}

/** The word the trace spells on this board, in uppercase. */
export function traceWord(trace, board) {
  return trace.cells.map((cell) => letterAt(board, cell.row, cell.col)).join('');
}

/** The trace's last cell, or null when the trace is empty. */
export function traceLast(trace) {
  return trace.cells.length === 0 ? null : trace.cells[trace.cells.length - 1];
}

/** Drop the last tile from the trace (backspace), or clear it whole. */
export function traceBack(trace) {
  trace.cells.pop();
}
export function traceClear(trace) {
  trace.cells.length = 0;
}

/**
 * Judge a finished trace: too short, not in the word list, or a valid word.
 * Returns `{ ok, reason }` where reason is 'short' | 'not-word' | 'ok'.
 */
export function judgeTrace(trace, board) {
  const word = traceWord(trace, board);
  if (word.length < MIN_WORD) return { ok: false, reason: 'short', word };
  if (!isWord(word)) return { ok: false, reason: 'not-word', word };
  return { ok: true, reason: 'ok', word };
}
