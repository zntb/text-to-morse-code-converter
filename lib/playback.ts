import type { MorseTiming } from '@/lib/wav-export';

/** Long messages show a clear time warning and can be stopped at any time. */
export const LONG_PLAYBACK_SECONDS = 60;

/** Audio scheduling settings. Only a few seconds of audio are scheduled ahead. */
export const PLAYBACK_SCHEDULE_CONFIG = {
  LOOKAHEAD_SECONDS: 2,
  PUMP_INTERVAL_MS: 100,
} as const;

export interface PlaybackToneEvent {
  /** Index of the tone element in the Morse string. */
  morseIndex: number;
  /** Index of the source text character, or null. */
  textIndex: number | null;
  dotDashType: 'dot' | 'dash';
  /** Start time in seconds from the start of this pass. */
  startOffset: number;
  /** Tone length in seconds. */
  duration: number;
}

export interface PlaybackToneSchedule {
  tones: PlaybackToneEvent[];
  /** Total pass length in seconds. */
  totalDurationSeconds: number;
}

/**
 * Build the list of tone events for one playback pass.
 * Offsets are relative to the start of the pass so the player can schedule
 * only the next few seconds of audio at a time.
 */
export function buildPlaybackToneSchedule(
  morse: string,
  timing: MorseTiming,
  mapping: number[] = [],
  startIndex = 0,
): PlaybackToneSchedule {
  const tones: PlaybackToneEvent[] = [];
  const start = Number.isFinite(startIndex)
    ? Math.max(0, Math.min(Math.floor(startIndex), morse.length))
    : 0;
  let offset = 0;

  for (let i = start; i < morse.length; i++) {
    const char = morse[i];
    if (char === '.' || char === '-') {
      const duration = char === '.' ? timing.dotDuration : timing.dashDuration;
      tones.push({
        morseIndex: i,
        textIndex: mapping[i] ?? null,
        dotDashType: char === '.' ? 'dot' : 'dash',
        startOffset: offset,
        duration,
      });
      offset += duration + timing.elementGap;
    } else if (char === ' ') {
      offset += timing.letterGap - timing.elementGap;
    } else if (char === '/') {
      offset += timing.wordGap - timing.elementGap;
    }
  }

  return { tones, totalDurationSeconds: offset };
}

/** Estimated playback time for one pass in seconds. */
export function estimatePlaybackSeconds(
  morse: string,
  timing: MorseTiming,
): number {
  if (!morse.trim()) return 0;
  return buildPlaybackToneSchedule(morse, timing).totalDurationSeconds;
}

/** True when the playback time is long enough to warn the user. */
export function isLongPlayback(seconds: number): boolean {
  return Number.isFinite(seconds) && seconds >= LONG_PLAYBACK_SECONDS;
}

/** Format a playback time for people, for example "1 min 20 s". */
export function formatPlaybackDuration(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) return '0 s';
  const total = Math.max(1, Math.round(seconds));
  if (total < 60) return `${total} s`;
  const minutes = Math.floor(total / 60);
  const remaining = total % 60;
  return remaining === 0
    ? `${minutes} min`
    : `${minutes} min ${remaining} s`;
}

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
