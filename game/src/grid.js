// The letter board: a 6x6 grid of tiles, the golden thread tile, and gravity refill.
// A tile that is woven away falls out and the tiles above it drop down, with fresh
// letters woven in from the top — the loom never leaves a hole.
import { GRID, LETTER_WEIGHTS } from './config.js';
import { WORD_SET, PREFIX_SET } from './words.js';

const LETTERS = Object.keys(LETTER_WEIGHTS);
const TOTAL_WEIGHT = LETTERS.reduce((sum, letter) => sum + LETTER_WEIGHTS[letter], 0);

/** One weighted random letter from the loom's thread basket. */
export function randomLetter(random) {
  let roll = random() * TOTAL_WEIGHT;
  for (const letter of LETTERS) {
    roll -= LETTER_WEIGHTS[letter];
    if (roll <= 0) return letter;
  }
  return 'E';
}

/** A fresh board: rows of tiles, each `{ letter }`, plus a golden tile position. */
export function createBoard(random) {
  const cells = [];
  for (let row = 0; row < GRID.rows; row += 1) {
    const line = [];
    for (let col = 0; col < GRID.cols; col += 1) line.push({ letter: randomLetter(random) });
    cells.push(line);
  }
  return { cells, gold: pickGoldCell(random, cells) };
}

/** A random cell for the golden thread, different from `avoid` when one is given. */
export function pickGoldCell(random, cells, avoid) {
  let cell = { row: 0, col: 0 };
  for (let tries = 0; tries < 40; tries += 1) {
    cell = {
      row: Math.floor(random() * GRID.rows),
      col: Math.floor(random() * GRID.cols),
    };
    if (!avoid || cell.row !== avoid.row || cell.col !== avoid.col) break;
  }
  return cell;
}

/** The letter at a cell, or '' outside the board. */
export function letterAt(board, row, col) {
  if (row < 0 || row >= GRID.rows || col < 0 || col >= GRID.cols) return '';
  return board.cells[row][col].letter;
}

/**
 * Weave a found word away: remove every cell in `path`, let the tiles above drop
 * down in each column, and weave fresh letters in from the top. Returns the
 * letters that fell in, for the refill animation.
 */
export function weaveAway(board, path, random) {
  const removed = new Set(path.map((cell) => `${cell.row},${cell.col}`));
  const fresh = [];
  for (let col = 0; col < GRID.cols; col += 1) {
    const kept = [];
    for (let row = GRID.rows - 1; row >= 0; row -= 1) {
      if (!removed.has(`${row},${col}`)) kept.push(board.cells[row][col].letter);
    }
    let row = GRID.rows - 1;
    for (const letter of kept) {
      board.cells[row][col].letter = letter;
      row -= 1;
    }
    while (row >= 0) {
      const letter = randomLetter(random);
      board.cells[row][col].letter = letter;
      fresh.push({ row, col, letter });
      row -= 1;
    }
  }
  return fresh;
}

const NEIGHBOURS = [
  [-1, -1], [-1, 0], [-1, 1],
  [0, -1], [0, 1],
  [1, -1], [1, 0], [1, 1],
];

/**
 * Find the longest playable word on the board that starts with `letter`
 * (the chain weave's move): depth-first from every tile holding that letter,
 * pruned by the prefix set. Returns `{ word, path }` or null.
 */
export function findWordStartingWith(board, letter) {
  let best = null;
  const used = new Set();
  const path = [];
  function walk(row, col, word) {
    const key = `${row},${col}`;
    if (used.has(key)) return;
    const next = word + board.cells[row][col].letter;
    if (next.length > 1 && !PREFIX_SET.has(next) && !WORD_SET.has(next)) return;
    used.add(key);
    path.push({ row, col });
    if (next.length >= 3 && WORD_SET.has(next) && (!best || next.length > best.word.length)) {
      best = { word: next, path: path.slice() };
    }
    if (next.length < 8) {
      for (const [dr, dc] of NEIGHBOURS) {
        const r = row + dr;
        const c = col + dc;
        if (r >= 0 && r < GRID.rows && c >= 0 && c < GRID.cols) walk(r, c, next);
      }
    }
    path.pop();
    used.delete(key);
  }
  for (let row = 0; row < GRID.rows; row += 1) {
    for (let col = 0; col < GRID.cols; col += 1) {
      if (board.cells[row][col].letter === letter) walk(row, col, '');
    }
  }
  return best;
}

/**
 * Find the longest playable word on the board (the autopilot's move): depth-first
 * over neighbouring tiles, pruned by the prefix set, so it never walks a dead path.
 * Returns `{ word, path }` or null when no word is on the board.
 */
export function findWordOnBoard(board) {
  let best = null;
  const used = new Set();
  const path = [];
  function walk(row, col, word) {
    const key = `${row},${col}`;
    if (used.has(key)) return;
    const next = word + board.cells[row][col].letter;
    // A string that is neither a word nor the start of one is a dead path.
    if (next.length > 1 && !PREFIX_SET.has(next) && !WORD_SET.has(next)) return;
    used.add(key);
    path.push({ row, col });
    if (next.length >= 3 && WORD_SET.has(next) && (!best || next.length > best.word.length)) {
      best = { word: next, path: path.slice() };
    }
    if (next.length < 8) {
      for (const [dr, dc] of NEIGHBOURS) {
        const r = row + dr;
        const c = col + dc;
        if (r >= 0 && r < GRID.rows && c >= 0 && c < GRID.cols) walk(r, c, next);
      }
    }
    path.pop();
    used.delete(key);
  }
  for (let row = 0; row < GRID.rows; row += 1) {
    for (let col = 0; col < GRID.cols; col += 1) walk(row, col, '');
  }
  return best;
}
