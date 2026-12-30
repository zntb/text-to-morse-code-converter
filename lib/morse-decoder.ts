/**
 * Pure helper functions for the microphone Morse decoder.
 * Timing thresholds scale with the receive WPM, and the noise floor adapts
 * while listening.
 */

export const DECODER_CONFIG = {
  DEFAULT_WPM: 20,
  MIN_WPM: 5,
  MAX_WPM: 40,
  /** Dot length in milliseconds at 1 WPM (1.2 seconds per dot). */
  DOT_MS_AT_1_WPM: 1200,
  /** Signal durations below this part of a dot are ignored as noise. */
  DOT_MIN_FACTOR: 0.4,
  /** Signal durations at or above this part of a dot are a dash. */
  DASH_FACTOR: 2.5,
  /** Silence at or above this part of a dot ends an element. */
  ELEMENT_GAP_FACTOR: 2,
  /** Silence at or above this part of a dot ends a letter. */
  LETTER_GAP_FACTOR: 4.7,
  /** Silence at or above this part of a dot ends a word. */
  WORD_GAP_FACTOR: 10,
  /** Minimum signal threshold for quiet rooms. */
  MIN_THRESHOLD: 0.02,
  /** Threshold is this many times the measured noise floor. */
  THRESHOLD_MULTIPLIER: 3,
  /** How fast the noise floor follows the room while no signal is present. */
  NOISE_ADAPT_RATE: 0.02,
} as const;

export interface DecoderThresholds {
  /** Minimum signal duration (ms) to count as a dot or dash. */
  dotMinThreshold: number;
  /** Signal duration (ms) at or above this value is a dash. */
  dashThreshold: number;
  /** Silence (ms) at or above this value commits an element. */
  elementGapThreshold: number;
  /** Silence (ms) at or above this value ends a letter. */
  letterGapThreshold: number;
  /** Silence (ms) at or above this value ends a word. */
  wordGapThreshold: number;
}

export type GapType = 'element' | 'letter' | 'word';
export type SignalQuality = 'none' | 'weak' | 'fair' | 'good';

/** Keep the receive speed inside the supported range. */
export function clampWpm(wpm: number): number {
  if (!Number.isFinite(wpm)) return DECODER_CONFIG.DEFAULT_WPM;
  return Math.min(Math.max(wpm, DECODER_CONFIG.MIN_WPM), DECODER_CONFIG.MAX_WPM);
}

/**
 * Calculate decoder timing thresholds from the receive speed in WPM.
 * Higher WPM values give shorter thresholds.
 */
export function getDecoderThresholds(wpm: number): DecoderThresholds {
  const unit = DECODER_CONFIG.DOT_MS_AT_1_WPM / clampWpm(wpm);
  return {
    dotMinThreshold: Math.max(10, unit * DECODER_CONFIG.DOT_MIN_FACTOR),
    dashThreshold: unit * DECODER_CONFIG.DASH_FACTOR,
    elementGapThreshold: unit * DECODER_CONFIG.ELEMENT_GAP_FACTOR,
    letterGapThreshold: unit * DECODER_CONFIG.LETTER_GAP_FACTOR,
    wordGapThreshold: unit * DECODER_CONFIG.WORD_GAP_FACTOR,
  };
}

/** Signal threshold from the noise floor. */
export function computeSignalThreshold(noiseFloor: number): number {
  if (!Number.isFinite(noiseFloor) || noiseFloor <= 0) {
    return DECODER_CONFIG.MIN_THRESHOLD;
  }
  return Math.max(
    DECODER_CONFIG.MIN_THRESHOLD,
    noiseFloor * DECODER_CONFIG.THRESHOLD_MULTIPLIER,
  );
}

/**
 * Follow the room noise with a small exponential moving average.
 * Call this while no signal is present.
 */
export function updateNoiseFloor(
  current: number,
  rms: number,
  rate: number = DECODER_CONFIG.NOISE_ADAPT_RATE,
): number {
  if (!Number.isFinite(rms) || rms < 0) return current;
  const safeRate = Math.min(Math.max(rate, 0), 1);
  return current * (1 - safeRate) + rms * safeRate;
}

/** Return a dot, a dash, or null when the signal is too short. */
export function classifySignalDuration(
  durationMs: number,
  thresholds: DecoderThresholds,
): '.' | '-' | null {
  if (!Number.isFinite(durationMs) || durationMs < thresholds.dotMinThreshold) {
    return null;
  }
  return durationMs < thresholds.dashThreshold ? '.' : '-';
}

/** Return the gap type, or null when the silence is still within an element gap. */
export function classifyGap(
  durationMs: number,
  thresholds: DecoderThresholds,
): GapType | null {
  if (!Number.isFinite(durationMs)) return null;
  if (durationMs >= thresholds.wordGapThreshold) return 'word';
  if (durationMs >= thresholds.letterGapThreshold) return 'letter';
  if (durationMs >= thresholds.elementGapThreshold) return 'element';
  return null;
}

/**
 * Signal quality from 0 to 100.
 * A signal at the threshold gives 0. A signal at three times the threshold gives 100.
 */
export function computeSignalConfidence(rms: number, threshold: number): number {
  if (
    !Number.isFinite(rms) ||
    !Number.isFinite(threshold) ||
    threshold <= 0 ||
    rms <= threshold
  ) {
    return 0;
  }
  const ratio = rms / threshold;
  return Math.round(Math.min(100, Math.max(0, ((ratio - 1) / 2) * 100)));
}

/** Smooth the displayed confidence between frames. */
export function smoothConfidence(previous: number, instant: number): number {
  if (instant > 0) {
    return Math.round(previous * 0.3 + instant * 0.7);
  }
  return Math.round(previous * 0.85);
}

export function getSignalQuality(confidence: number): SignalQuality {
  if (confidence >= 70) return 'good';
  if (confidence >= 40) return 'fair';
  if (confidence > 0) return 'weak';
  return 'none';
}

export function getSignalQualityLabel(confidence: number): string {
  switch (getSignalQuality(confidence)) {
    case 'good':
      return 'Good';
    case 'fair':
      return 'Fair';
    case 'weak':
      return 'Weak';
    default:
      return 'No signal';
  }
}
