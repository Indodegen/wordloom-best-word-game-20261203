// Drawing only: the game state and the current screen in, pixels out. The 1280x720
// playfield is scaled to fit the window and centred, the margin filled with the
// backdrop colour. Warm golden-hour palette, big letters, no overlapping panels:
// the board sits in the middle, the score and timer on the left, the trace and
// the found words on the right, the feedback banner along the bottom.
import { BOARD, FIELD, FONT, FONT_UI, GRID, PALETTE, TARGETS } from './config.js';
import { traceWord } from './trace.js';
import { basePoints, nextChain, usesGold } from './score.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const TILE = GRID.tile;
const GAP = GRID.gap;
const BOARD_W = GRID.cols * TILE + (GRID.cols - 1) * GAP;
const LEFT = { x: 24, w: 300 };
const RIGHT = { x: 872, w: 384 };
const BOTTOM_Y = 636;

function tileX(col) {
  return BOARD.x + col * (TILE + GAP);
}
function tileY(row) {
  return BOARD.y + row * (TILE + GAP);
}
function tileCentre(cell) {
  return { x: tileX(cell.col) + TILE / 2, y: tileY(cell.row) + TILE / 2 };
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const fonts = new Map();

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  function font(size, serif) {
    const key = `${size}:${serif ? 's' : 'u'}`;
    if (!fonts.has(key)) fonts.set(key, `${serif ? 'bold ' : ''}${size}px ${serif ? FONT : FONT_UI}`);
    return fonts.get(key);
  }

  function text(value, x, y, size, color, align, serif) {
    context.font = font(size, serif);
    context.fillStyle = color;
    context.textAlign = align || 'left';
    context.textBaseline = 'alphabetic';
    context.fillText(value, x, y);
  }

  function panel(x, y, w, h, fill, edge) {
    context.fillStyle = fill;
    context.beginPath();
    context.roundRect(x, y, w, h, 14);
    context.fill();
    if (edge) {
      context.strokeStyle = edge;
      context.lineWidth = 2;
      context.stroke();
    }
  }

  function drawBackdrop() {
    context.fillStyle = PALETTE.sky;
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    // Woven horizontal threads across the top and bottom, like a loom's warp.
    context.fillStyle = '#f3dfae';
    context.fillRect(0, 0, FIELD.width, 10);
    context.fillStyle = '#e8b64c';
    context.fillRect(0, 10, FIELD.width, 4);
    context.fillStyle = '#f3dfae';
    context.fillRect(0, FIELD.height - 10, FIELD.width, 10);
    context.fillStyle = '#e8b64c';
    context.fillRect(0, FIELD.height - 14, FIELD.width, 4);
  }

  function drawBoard(state, now) {
    panel(BOARD.x - 14, BOARD.y - 14, BOARD_W + 28, BOARD_W + 28, PALETTE.board, PALETTE.panelEdge);
    const traced = new Set(state.trace.cells.map((c) => `${c.row},${c.col}`));
    const shake = state.shakeUntil > now ? 5 : 0;
    const shakeX = shake ? (Math.floor(now / 50) % 2 === 0 ? shake : -shake) : 0;
    // Pass 1: the tile faces, borders and the gold star — no letters yet.
    for (let row = 0; row < GRID.rows; row += 1) {
      for (let col = 0; col < GRID.cols; col += 1) {
        const x = tileX(col) + shakeX;
        const y = tileY(row);
        const isGold = state.board.gold.row === row && state.board.gold.col === col;
        const isTraced = traced.has(`${row},${col}`);
        const pulse = 0.5 + 0.5 * Math.sin(now / 280);
        context.save();
        if (isGold) {
          context.shadowColor = PALETTE.goldGlow;
          context.shadowBlur = 14 + pulse * 14;
        }
        context.fillStyle = isGold ? PALETTE.goldGlow : isTraced ? PALETTE.tileTrace : PALETTE.tile;
        context.beginPath();
        context.roundRect(x, y, TILE, TILE, 12);
        context.fill();
        context.restore();
        context.strokeStyle = isGold ? PALETTE.gold : PALETTE.tileEdge;
        context.lineWidth = isGold ? 4 : 2;
        context.beginPath();
        context.roundRect(x, y, TILE, TILE, 12);
        context.stroke();
        if (isGold) text('✦', x + TILE / 2, y + 22, 20, PALETTE.thread, 'center');
      }
    }
    // The golden thread: a thick line through the traced tiles.
    if (state.trace.cells.length > 0) {
      context.strokeStyle = PALETTE.thread;
      context.lineWidth = 7;
      context.lineCap = 'round';
      context.lineJoin = 'round';
      context.beginPath();
      state.trace.cells.forEach((cell, index) => {
        const p = tileCentre(cell);
        if (index === 0) context.moveTo(p.x, p.y);
        else context.lineTo(p.x, p.y);
      });
      context.stroke();
      for (const cell of state.trace.cells) {
        const p = tileCentre(cell);
        context.fillStyle = PALETTE.thread;
        context.beginPath();
        context.arc(p.x, p.y, 6, 0, Math.PI * 2);
        context.fill();
      }
    }
    // Pass 2: the letters, drawn over the thread so they stay readable.
    for (let row = 0; row < GRID.rows; row += 1) {
      for (let col = 0; col < GRID.cols; col += 1) {
        const x = tileX(col) + shakeX;
        const y = tileY(row);
        const isGold = state.board.gold.row === row && state.board.gold.col === col;
        text(state.board.cells[row][col].letter, x + TILE / 2, y + (isGold ? 60 : 52), isGold ? 34 : 40, PALETTE.text, 'center', true);
      }
    }
  }

  function drawLeftHud(state) {
    panel(LEFT.x, 24, LEFT.w, 596, PALETTE.panel, PALETTE.panelEdge);
    text('WORDLOOM', LEFT.x + 20, 66, 30, PALETTE.accent, 'left', true);
    text('Weave words on the loom', LEFT.x + 20, 92, 17, PALETTE.muted, 'left');
    text('SCORE', LEFT.x + 20, 140, 16, PALETTE.muted, 'left');
    text(String(state.score), LEFT.x + 20, 186, 46, PALETTE.text, 'left', true);
    text(`Target  ${state.target}`, LEFT.x + 20, 214, 19, PALETTE.muted, 'left');
    // Target progress bar.
    context.fillStyle = '#eadfc2';
    context.beginPath();
    context.roundRect(LEFT.x + 20, 226, LEFT.w - 40, 16, 8);
    context.fill();
    context.fillStyle = PALETTE.barFill;
    const fill = Math.min(1, state.score / state.target);
    if (fill > 0) {
      context.beginPath();
      context.roundRect(LEFT.x + 20, 226, (LEFT.w - 40) * fill, 16, 8);
      context.fill();
    }
    text('TIME', LEFT.x + 20, 282, 16, PALETTE.muted, 'left');
    const seconds = Math.max(0, Math.ceil(state.timeLeft));
    text(`${seconds}s`, LEFT.x + 20, 322, 40, seconds <= 15 ? PALETTE.red : PALETTE.text, 'left', true);
    context.fillStyle = '#eadfc2';
    context.beginPath();
    context.roundRect(LEFT.x + 20, 334, LEFT.w - 40, 12, 6);
    context.fill();
    context.fillStyle = seconds <= 15 ? PALETTE.red : PALETTE.barFill;
    const timeFill = Math.max(0, state.timeLeft / state.roundSeconds);
    if (timeFill > 0) {
      context.beginPath();
      context.roundRect(LEFT.x + 20, 334, (LEFT.w - 40) * timeFill, 12, 6);
      context.fill();
    }
    text(`LEVEL  ${Math.min(state.level, TARGETS.length)} / ${TARGETS.length}`, LEFT.x + 20, 392, 19, PALETTE.text, 'left');
    text('CHAIN WEAVE', LEFT.x + 20, 436, 16, PALETTE.muted, 'left');
    const combo = state.chain;
    text(combo > 1 ? `Combo x${combo}` : 'No chain yet', LEFT.x + 20, 470, 26, combo > 1 ? PALETTE.accent : PALETTE.muted, 'left', true);
    text('Start the next word with the', LEFT.x + 20, 498, 15, PALETTE.muted, 'left');
    text('last letter of the last word.', LEFT.x + 20, 518, 15, PALETTE.muted, 'left');
    text('✦ GOLDEN THREAD', LEFT.x + 20, 566, 16, PALETTE.thread, 'left');
    text('A word through the glowing', LEFT.x + 20, 590, 15, PALETTE.muted, 'left');
    text('tile scores x3.', LEFT.x + 20, 610, 15, PALETTE.muted, 'left');
  }

  function drawRightHud(state) {
    panel(RIGHT.x, 24, RIGHT.w, 596, PALETTE.panel, PALETTE.panelEdge);
    text('YOUR TRACE', RIGHT.x + 20, 66, 16, PALETTE.muted, 'left');
    const word = traceWord(state.trace, state.board);
    text(word || '—', RIGHT.x + 20, 112, 40, PALETTE.text, 'left', true);
    // The preview shows the points this word WOULD score: its chain is the next
    // chain length when it starts with the last word's last letter.
    const next = word.length >= 3 ? nextChain(word, state.lastWord, state.chain) : 1;
    const preview = word.length >= 3
      ? `worth ${basePoints(word) * (usesGold(state.trace.cells, state.board.gold) ? 3 : 1) * next} pts${next > 1 ? `  (chain x${next})` : ''}${usesGold(state.trace.cells, state.board.gold) ? '  ✦ gold x3' : ''}`
      : word.length > 0
        ? 'keep tracing — 3 letters minimum'
        : 'Drag across tiles, or click them';
    text(preview, RIGHT.x + 20, 142, 17, PALETTE.muted, 'left');
    if (state.lastWord) {
      text(`Last word: ${state.lastWord}  (ends in ${state.lastWord[state.lastWord.length - 1]})`, RIGHT.x + 20, 172, 16, PALETTE.thread, 'left');
    }
    text(`WORDS FOUND  (${state.found.length})`, RIGHT.x + 20, 214, 16, PALETTE.muted, 'left');
    const shown = state.found.slice(-9);
    shown.forEach((entry, index) => {
      const y = 246 + index * 30;
      text(entry.word, RIGHT.x + 20, y, 20, PALETTE.text, 'left', true);
      text(`+${entry.points}${entry.gold ? ' ✦x3' : ''}${entry.chain > 1 ? `  chain x${entry.chain}` : ''}`, RIGHT.x + RIGHT.w - 20, y, 17, PALETTE.muted, 'right');
    });
    if (state.found.length === 0) text('No words woven yet.', RIGHT.x + 20, 246, 18, PALETTE.muted, 'left');
    text('HOW TO PLAY', RIGHT.x + 20, 548, 16, PALETTE.muted, 'left');
    text('Trace neighbours to spell a word,', RIGHT.x + 20, 572, 15, PALETTE.muted, 'left');
    text('Enter submits · Esc cancels · type letters too.', RIGHT.x + 20, 592, 15, PALETTE.muted, 'left');
  }

  function drawBanner(state, now) {
    if (!state.banner || state.banner.until <= now) return;
    const good = state.banner.kind === 'good';
    panel(BOARD.x - 14, BOTTOM_Y, BOARD_W + 28, 52, good ? '#e6f4d7' : '#fbe3e1', good ? PALETTE.green : PALETTE.red);
    text(state.banner.text, BOARD.x + BOARD_W / 2, BOTTOM_Y + 35, 24, good ? PALETTE.green : PALETTE.red, 'center', true);
  }

  const TITLE_LINES = [
    'Trace neighbouring letters to spell a word of 3 or more letters.',
    'A valid word is woven away and fresh letters fall from above.',
    '',
    '✦ GOLDEN THREAD — a word through the glowing gold tile scores x3.',
    'CHAIN WEAVE — start with the last letter of your last word:',
    '    the chain multiplier grows x2, x3, x4…',
    '',
    'Reach the target before the 90-second timer runs out.',
    'Level 1: 120 pts  ·  Level 2: 200 pts  ·  Level 3: 300 pts.',
    '',
    'Drag with the mouse, click tile by tile, or type the letters.',
    'Enter submits a word, Esc cancels a trace.',
  ];

  function drawTitle(state, best) {
    drawBoard(state, 0);
    context.fillStyle = 'rgba(253, 246, 227, 0.82)';
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    panel(220, 56, 840, 608, PALETTE.panel, PALETTE.panelEdge);
    text('WORDLOOM', FIELD.width / 2, 142, 64, PALETTE.accent, 'center', true);
    text('— Weave Words on the Loom —', FIELD.width / 2, 178, 22, PALETTE.muted, 'center');
    TITLE_LINES.forEach((line, index) => {
      text(line, FIELD.width / 2, 224 + index * 30, line.startsWith('✦') ? 20 : 19, line.startsWith('✦') || line.startsWith('CHAIN') ? PALETTE.thread : PALETTE.text, 'center');
    });
    if (best > 0) text(`Best score: ${best}`, FIELD.width / 2, 224 + TITLE_LINES.length * 30 + 8, 20, PALETTE.muted, 'center');
    text('Click or press Enter to start weaving', FIELD.width / 2, 620, 24, PALETTE.accent, 'center', true);
  }

  function drawTapestry(state, best) {
    // The finished tapestry: woven stripes, one per word found, over the end panel.
    const colours = ['#d97706', '#b45309', '#c2410c', '#2f7d32', '#7c3aed', '#0e7490'];
    const x0 = 330;
    const w = 620;
    const y0 = 200;
    const rows = Math.max(1, state.found.length);
    const h = Math.min(16, 150 / rows);
    for (let index = 0; index < state.found.length; index += 1) {
      context.fillStyle = colours[index % colours.length];
      context.fillRect(x0, y0 + index * h, w, h - 2);
    }
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 2;
    context.strokeRect(x0, y0, w, rows * h);
    text('✦ your woven tapestry ✦', FIELD.width / 2, y0 + rows * h + 26, 17, PALETTE.muted, 'center');
  }

  function drawOver(state, best) {
    // Opaque backdrop: hide the whole play screen behind the end panel, so no
    // HUD text can peek out around its edges.
    context.fillStyle = PALETTE.sky;
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    context.fillStyle = 'rgba(61, 43, 18, 0.08)';
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    panel(220, 56, 840, 608, PALETTE.panel, PALETTE.panelEdge);
    const complete = state.level > TARGETS.length;
    text(complete ? 'TAPESTRY COMPLETE!' : "TIME'S UP!", FIELD.width / 2, 142, 52, complete ? PALETTE.green : PALETTE.accent, 'center', true);
    text(complete ? 'You wove every level of the loom.' : `The loom rests at level ${state.level}.`, FIELD.width / 2, 178, 20, PALETTE.muted, 'center');
    drawTapestry(state, best);
    const statsY = 200 + Math.max(1, state.found.length) * Math.min(16, 150 / Math.max(1, state.found.length)) + 66;
    text(`Score  ${state.score}`, FIELD.width / 2, statsY, 30, PALETTE.text, 'center', true);
    text(`Best  ${Math.max(best, state.score)}`, FIELD.width / 2, statsY + 36, 20, PALETTE.muted, 'center');
    text(`Words found: ${state.found.length}    Best word: ${state.bestWord || '—'}`, FIELD.width / 2, statsY + 72, 20, PALETTE.text, 'center');
    text(`Levels woven: ${Math.min(state.level, TARGETS.length)} / ${TARGETS.length}    Target reached: ${state.targetReached ? 'yes' : 'not yet'}`, FIELD.width / 2, statsY + 104, 18, PALETTE.muted, 'center');
    text('Click or press Enter to play again', FIELD.width / 2, 620, 24, PALETTE.accent, 'center', true);
  }

  function drawPaused() {
    context.fillStyle = 'rgba(253, 246, 227, 0.85)';
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    panel(390, 260, 500, 200, PALETTE.panel, PALETTE.panelEdge);
    text('Paused', FIELD.width / 2, 340, 44, PALETTE.text, 'center', true);
    text('The loom waits for you. Press P to resume.', FIELD.width / 2, 384, 20, PALETTE.muted, 'center');
  }

  /** Paint one frame: the board and HUD, then a panel for the screen the game is on. */
  function draw(state, screen, best, now) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    drawBackdrop();
    if (screen === SCREEN_TITLE) {
      drawTitle(state, best);
      return;
    }
    drawLeftHud(state);
    drawBoard(state, now);
    drawRightHud(state);
    drawBanner(state, now);
    if (screen === SCREEN_PAUSED) drawPaused();
    else if (screen === SCREEN_OVER) drawOver(state, best);
  }

  /** The board cell under a pointer event, or null when the pointer is off the board. */
  function tileAt(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const fx = ((clientX - rect.left) / rect.width) * canvas.width;
    const fy = ((clientY - rect.top) / rect.height) * canvas.height;
    const lx = (fx - view.x) / view.scale;
    const ly = (fy - view.y) / view.scale;
    for (let row = 0; row < GRID.rows; row += 1) {
      for (let col = 0; col < GRID.cols; col += 1) {
        if (lx >= tileX(col) && lx < tileX(col) + TILE && ly >= tileY(row) && ly < tileY(row) + TILE) {
          return { row, col };
        }
      }
    }
    return null;
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw, tileAt };
}

export { tileX, tileY };
