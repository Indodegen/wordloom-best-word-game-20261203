// The screenshot scenes behind ?shot=start|play|play2|end. Each one plays the real
// rules forward from a fresh board for a fixed number of moves, steered by a simple
// autopilot (find the longest word on the board, prefer one that chains off the last
// word), so the frame is what a short game really looks like and the same seed
// always gives the same frame.
import { ROUND, TARGETS } from './config.js';
import { createBoard, findWordOnBoard, findWordStartingWith, pickGoldCell, weaveAway } from './grid.js';
import { createTrace } from './trace.js';
import { nextChain, scoreWord } from './score.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const PLAY_WORDS = 6;
const CHAIN_WORDS = 5;
const END_WORDS = 30;

/** A fresh game state, the same shape the live loop in main.js uses. */
export function freshState(random) {
  return {
    board: createBoard(random),
    trace: createTrace(),
    score: 0,
    level: 1,
    target: TARGETS[0],
    timeLeft: ROUND.seconds,
    roundSeconds: ROUND.seconds,
    found: [],
    chain: 1,
    lastWord: '',
    bestWord: '',
    banner: null,
    shakeUntil: 0,
    targetReached: false,
    random,
  };
}

/** Score one found word into the state, exactly as the live loop does. */
export function applyWord(state, found) {
  const chain = nextChain(found.word, state.lastWord, state.chain);
  const scored = scoreWord(found.word, found.path, state.board.gold, chain);
  state.score += scored.points;
  state.chain = chain;
  state.lastWord = found.word;
  if (!state.bestWord || found.word.length > state.bestWord.length) state.bestWord = found.word;
  state.found.push({ word: found.word, points: scored.points, gold: scored.gold, chain: scored.chain });
  weaveAway(state.board, found.path, state.random);
  state.board.gold = pickGoldCell(state.random, state.board.cells, state.board.gold);
  state.banner = {
    text: scored.gold
      ? `WORD FOUND +${scored.points}  ✦ GOLDEN THREAD x3!`
      : `WORD FOUND +${scored.points}`,
    kind: 'good',
    until: Number.POSITIVE_INFINITY,
  };
  if (state.score >= state.target) {
    state.targetReached = true;
    state.level += 1;
    if (state.level <= TARGETS.length) {
      state.target = TARGETS[state.level - 1];
      state.timeLeft += ROUND.bonusSeconds;
      state.roundSeconds += ROUND.bonusSeconds;
    }
  }
  return scored;
}

/** The autopilot's next move: the longest word, preferring one that chains. */
export function autopilotMove(state) {
  const found = findWordOnBoard(state.board);
  if (!found) return null;
  if (state.lastWord) {
    // A chaining word of 4+ letters beats the longest word: the chain is the
    // twist, and the autopilot should show it, not just chase raw length.
    const chained = findChainingWord(state);
    if (chained && chained.word.length >= 4) return chained;
  }
  return found;
}

/** The longest word on the board that starts with the last word's last letter. */
export function findChainingWord(state) {
  const want = state.lastWord[state.lastWord.length - 1];
  return findWordStartingWith(state.board, want);
}

/** Play `count` autopilot moves, or stop early when the tapestry is complete. */
export function playMoves(state, count) {
  for (let index = 0; index < count; index += 1) {
    if (state.level > TARGETS.length) break;
    const move = autopilotMove(state);
    if (!move) break;
    applyWord(state, move);
    state.timeLeft = Math.max(0, state.timeLeft - 7);
  }
}

/** Leave a live trace on the board: the first cells of the next autopilot word. */
export function stageLiveTrace(state, length) {
  const move = autopilotMove(state);
  if (!move) return;
  state.trace.cells = move.path.slice(0, Math.min(length, move.path.length));
}

/**
 * Set `state` to the named scene (start, play, play2 or end; any other name is
 * start) and return the screen to draw over it and the best score to show.
 */
export function stageShot(name, random) {
  const state = freshState(random);
  if (name !== 'play' && name !== 'play2' && name !== 'end') {
    return { screen: SCREEN_TITLE, state, best: 0 };
  }
  if (name === 'play') {
    playMoves(state, PLAY_WORDS);
    state.timeLeft = 62;
    stageLiveTrace(state, 3);
    return { screen: SCREEN_PLAY, state, best: state.score };
  }
  if (name === 'play2') {
    playMoves(state, CHAIN_WORDS);
    // Keep weaving until a chain is live, so the frame shows the Chain Weave
    // twist in action (a combo multiplier above x1) rather than a plain word.
    let guard = 0;
    while (state.chain < 2 && state.level <= TARGETS.length && guard < 8) {
      playMoves(state, 1);
      guard += 1;
    }
    state.timeLeft = 41;
    stageLiveTrace(state, 4);
    return { screen: SCREEN_PLAY, state, best: state.score };
  }
  playMoves(state, END_WORDS);
  state.timeLeft = 0;
  state.banner = null;
  return { screen: SCREEN_OVER, state, best: state.score };
}
