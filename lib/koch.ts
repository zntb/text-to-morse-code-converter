/**
 * Koch-style character order and drill progression helpers.
 *
 * Learners start with a small set of characters and add one new character
 * only after a good score on the current set.
 */

export const KOCH_LETTERS = 'KMRSUAPTLOWINJEFGHZDBXCVYQ'.split('');

export const KOCH_NUMBERS = '0123456789'.split('');

export const KOCH_PUNCTUATION = ['.', ',', '?', '/', '=', '+', '-'];

export const KOCH_ORDER = [
  ...KOCH_LETTERS,
  ...KOCH_NUMBERS,
  ...KOCH_PUNCTUATION,
];

/** Starting drill set: K and M. */
export const KOCH_START_COUNT = 2;
/** Minimum answers needed before the next character can be unlocked. */
export const KOCH_MASTERY_MIN_ANSWERS = 10;
/** Required accuracy percentage on the current set. */
export const KOCH_MASTERY_PERCENT = 80;

/** Keep the unlocked character count inside the Koch order range. */
export function clampKochCount(value: unknown): number {
  const numeric = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(numeric)) return KOCH_START_COUNT;
  const count = Math.floor(numeric);
  return Math.min(Math.max(count, KOCH_START_COUNT), KOCH_ORDER.length);
}

/** Return the unlocked Koch characters in learning order. */
export function getKochCharacters(count: unknown): string[] {
  return KOCH_ORDER.slice(0, clampKochCount(count));
}

/** Return the next character to unlock, or null when all are unlocked. */
export function getNextKochCharacter(count: unknown): string | null {
  const unlocked = clampKochCount(count);
  if (unlocked >= KOCH_ORDER.length) return null;
  return KOCH_ORDER[unlocked];
}

/**
 * True when the score on the current set is good enough to add a character.
 * Needs at least 10 answers and at least 80% accuracy.
 */
export function isKochMasteryReached(correct: number, total: number): boolean {
  if (!Number.isFinite(correct) || !Number.isFinite(total)) return false;
  if (total < KOCH_MASTERY_MIN_ANSWERS || correct < 0 || correct > total) {
    return false;
  }
  return correct / total >= KOCH_MASTERY_PERCENT / 100;
}
