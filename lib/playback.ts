/**
 * Convert a progress slider percentage (0–100) to a Morse code index.
 * The result is clamped to the valid range so seeking near 100% stays on the
 * last element.
 */
export function getSeekPosition(percent: number, totalLength: number): number {
  if (totalLength <= 0 || !Number.isFinite(percent)) return 0;
  const clamped = Math.min(100, Math.max(0, percent));
  return Math.min(totalLength - 1, Math.floor((clamped / 100) * totalLength));
}

/**
 * Find the start index for playback at or after a chosen position.
 * Spaces and word-gap slashes are skipped. If no signal element follows the
 * position, the last signal element before it is used.
 */
export function findMorseStartIndex(morse: string, position: number): number {
  if (!morse) return -1;

  const length = morse.length;
  const start = Number.isFinite(position)
    ? Math.min(length - 1, Math.max(0, Math.floor(position)))
    : 0;

  for (let i = start; i < length; i++) {
    if (morse[i] === '.' || morse[i] === '-') return i;
  }
  for (let i = start - 1; i >= 0; i--) {
    if (morse[i] === '.' || morse[i] === '-') return i;
  }
  return -1;
}
