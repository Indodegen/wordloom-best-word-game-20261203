// Scoring: letter values, the golden thread, and the chain weave.
// Points = (sum of the word's letter values + a length bonus) x gold x chain.
// The golden thread triples a word that runs through the glowing tile; a word
// that starts with the last letter of the previous word chains, and the chain
// multiplier grows: x2, then x3, then x4, and so on.
import { LETTER_POINTS, MIN_WORD } from './config.js';

/** Length bonus: longer words weave more than the sum of their letters. */
export function lengthBonus(word) {
  if (word.length <= 3) return 0;
  if (word.length === 4) return 5;
  if (word.length === 5) return 12;
  if (word.length === 6) return 22;
  if (word.length === 7) return 35;
  return 50;
}

/** The word's base points before any multiplier: letter values plus length bonus. */
export function basePoints(word) {
  let sum = 0;
  for (const letter of word) sum += LETTER_POINTS[letter] ?? 1;
  return sum + lengthBonus(word);
}

/** True when the traced path runs through the golden tile. */
export function usesGold(path, gold) {
  return path.some((cell) => cell.row === gold.row && cell.col === gold.col);
}

/**
 * The full score of a word: `{ points, gold, chain }`. `chain` is the current
 * chain length (1 for an unchained word, 2 for the first chained word, ...).
 */
export function scoreWord(word, path, gold, chain) {
  const goldHit = usesGold(path, gold);
  const goldMult = goldHit ? 3 : 1;
  const chainMult = Math.max(1, chain);
  const points = basePoints(word) * goldMult * chainMult;
  return { points, gold: goldHit, chain: chainMult };
}

/** True when `word` chains off `lastWord`: it starts with the last word's last letter. */
export function chainsOff(word, lastWord) {
  if (!lastWord || word.length < MIN_WORD) return false;
  return word[0] === lastWord[lastWord.length - 1];
}

/**
 * The next chain length after finding `word`: the chain grows when the word
 * starts with the previous word's last letter, and resets to 1 otherwise.
 */
export function nextChain(word, lastWord, chain) {
  return chainsOff(word, lastWord) ? chain + 1 : 1;
}
