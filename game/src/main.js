// Boot and the one loop: input is read every frame, the timer advances in fixed
// 1/60 s steps, and the renderer paints what is there. The game moves between four
// screens: title, play, paused and game over.
//
// ?seed=N fixes the board. ?shot=start|play|play2|end (with &seed=N) stages that
// scene instead of running the loop, paints it twice and sets window.__shotReady
// for a screenshot.
import { BEST_KEY, GRID, ROUND, STEP, TARGETS } from './config.js';
import { createRandom } from './random.js';
import { createBoard, letterAt, pickGoldCell, weaveAway } from './grid.js';
import { addToTrace, createTrace, judgeTrace, traceBack, traceClear, traceLast, traceWord } from './trace.js';
import { nextChain, scoreWord } from './score.js';
import { ACTION_CANCEL, ACTION_CONFIRM, ACTION_PAUSE, createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { applyWord, freshState, stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;
/** How long a feedback banner stays on screen, in milliseconds. */
const BANNER_MS = 2200;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const renderer = createRenderer(canvas);

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, createRandom(seed));
  let painted = 0;
  function paint() {
    renderer.draw(scene.state, scene.screen, scene.best, performance.now());
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas, renderer.tileAt);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();
  let state = freshState(createRandom(seed));
  let dragTrace = false;

  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    state = freshState(createRandom(seed));
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce('Playing. Weave words to reach the target before time runs out.');
  }

  function endGame(complete) {
    screen = SCREEN_OVER;
    if (state.score > best) {
      best = state.score;
      saveBest(best);
    }
    announce(complete ? `Tapestry complete! Score ${state.score}.` : `Time's up. Score ${state.score}. Best ${best}.`);
  }

  /** Submit the current trace: weave a valid word away, or shake and say why not. */
  function submitTrace() {
    if (state.trace.cells.length === 0) return;
    const now = performance.now();
    const judged = judgeTrace(state.trace, state.board);
    if (!judged.ok) {
      state.banner = {
        text: judged.reason === 'short' ? 'TOO SHORT — words need 3+ letters' : `"${judged.word}" — NOT IN WORD LIST`,
        kind: 'bad',
        until: now + BANNER_MS,
      };
      state.shakeUntil = now + 350;
      traceClear(state.trace);
      announce(state.banner.text);
      return;
    }
    const scored = applyWord(state, { word: judged.word, path: state.trace.cells.slice() });
    state.banner.until = now + BANNER_MS;
    traceClear(state.trace);
    announce(`${judged.word} found, +${scored.points} points.`);
    if (state.level > TARGETS.length) endGame(true);
  }

  /** Type one letter: join the nearest matching neighbour tile to the trace. */
  function typeLetter(letter) {
    if (screen !== SCREEN_PLAY) return;
    const lastCell = traceLast(state.trace);
    const candidates = [];
    for (let row = 0; row < GRID.rows; row += 1) {
      for (let col = 0; col < GRID.cols; col += 1) {
        if (letterAt(state.board, row, col) !== letter) continue;
        const cell = { row, col };
        if (!lastCell) candidates.push(cell);
        else if (Math.abs(row - lastCell.row) <= 1 && Math.abs(col - lastCell.col) <= 1
          && !(row === lastCell.row && col === lastCell.col)
          && !state.trace.cells.some((c) => c.row === row && c.col === col)) {
          candidates.push(cell);
        }
      }
    }
    if (candidates.length > 0) addToTrace(state.trace, candidates[0]);
  }

  input.onTrace({
    down(cell) {
      if (screen !== SCREEN_PLAY) return;
      traceClear(state.trace);
      dragTrace = true;
      addToTrace(state.trace, cell);
    },
    move(cell) {
      if (screen !== SCREEN_PLAY || !dragTrace) return;
      addToTrace(state.trace, cell);
    },
    up() {
      if (screen !== SCREEN_PLAY || !dragTrace) return;
      dragTrace = false;
      // A drag ends the word; a plain click leaves the trace open for click-by-click.
      if (input.wasDrag()) submitTrace();
    },
  });

  function handleActions() {
    const actions = input.takeActions();
    for (const typed of input.takeTyped()) {
      if (typed === '\b') traceBack(state.trace);
      else typeLetter(typed);
    }
    if (actions & ACTION_CONFIRM) {
      if (screen === SCREEN_TITLE || screen === SCREEN_OVER) startGame();
      else if (screen === SCREEN_PLAY) submitTrace();
      else if (screen === SCREEN_PAUSED) screen = SCREEN_PLAY;
    }
    if (actions & ACTION_PAUSE) {
      if (screen === SCREEN_PLAY) {
        screen = SCREEN_PAUSED;
        announce('Paused.');
      } else if (screen === SCREEN_PAUSED) {
        screen = SCREEN_PLAY;
        announce('Playing.');
      }
    }
    if (actions & ACTION_CANCEL) {
      if (screen === SCREEN_PLAY) traceClear(state.trace);
      else if (screen === SCREEN_PAUSED) screen = SCREEN_PLAY;
    }
  }

  function step() {
    if (screen !== SCREEN_PLAY) return;
    state.timeLeft -= STEP;
    if (state.timeLeft <= 0) {
      state.timeLeft = 0;
      endGame(false);
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_PLAY) {
      while (accumulator >= STEP && screen === SCREEN_PLAY) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(state, screen, best, now);
  }

  // Leaving the tab pauses a running game rather than letting the timer run unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Wordloom. Press Enter or click to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
