// Constants for better maintainability
export const AUDIO_CONFIG = {
  DEFAULT_GAIN: 0.2,
  /** Maximum output gain. Keeps loud tones from harming hearing. */
  MAX_GAIN: 0.6,
  FFT_SIZE: 1024,
  FADE_TIME: 0.01, // Small fade to prevent audio clicks
  /** Soft-start ramp time (seconds) when playback begins. */
  SOFT_START_TIME: 0.08,
} as const;

/** Safety limits. */
export const SAFETY_CONFIG = {
  /** Maximum full-screen flashes per second (WCAG 2.3.1 limit is 3). */
  MAX_FLASHES_PER_SECOND: 3,
} as const;

/** Shared slider configuration for audio parameter controls. */
export const AUDIO_SLIDER_CONFIG = {
  speed: { min: 5, max: 40, step: 1, unit: 'WPM', label: 'Speed' },
  frequency: { min: 300, max: 1000, step: 10, unit: 'Hz', label: 'Frequency' },
  volume: { min: 0, max: 100, step: 1, unit: '%', label: 'Volume' },
} as const;

/** Common CW speeds offered as quick buttons next to the speed slider. */
export const QUICK_SPEED_WPM = [5, 12, 15, 20, 25, 30] as const;

/**
 * Get the output gain for a volume value.
 * The value is clamped between 0 and AUDIO_CONFIG.MAX_GAIN for hearing safety.
 */
export const getGain = (volume?: number) => {
  const value = volume ?? AUDIO_CONFIG.DEFAULT_GAIN;
  return Math.min(Math.max(value, 0), AUDIO_CONFIG.MAX_GAIN);
};

/**
 * True when a dot (and the element gap after it) is slow enough that
 * flashing stays at or below the safe rate of 3 flashes per second.
 */
export function isFlashRateSafe(dotDuration: number): boolean {
  if (!(dotDuration > 0)) return false;
  const elementsPerSecond = 1 / (dotDuration * 2);
  return elementsPerSecond <= SAFETY_CONFIG.MAX_FLASHES_PER_SECOND;
}

export const TIMING_CONFIG = {
  DOT_MULTIPLIER: 1.2,
  DASH_MULTIPLIER: 3.6,
  LETTER_GAP_MULTIPLIER: 3,
  WORD_GAP_MULTIPLIER: 7,
  ELEMENT_GAP_MULTIPLIER: 1,
  REPEAT_DELAY: 1000,
  // Farnsworth timing configuration
  FARNSWORTH_REFERENCE_WPM: 18, // Standard "fist" speed for Farnsworth timing
  MIN_FARNSWORTH_WPM: 5, // Minimum effective WPM for Farnsworth gaps
  MAX_SPEED_WPM: 40,
  MIN_SPEED_WPM: 5,
} as const;

/**
 * Calculate Farnsworth timing values.
 *
 * Farnsworth timing keeps the "fist" (dot/dash rhythm) at a fixed reference speed
 * while stretching the gaps between characters and words to achieve the overall WPM.
 * This is how professional morse code is typically taught.
 *
 * @param overallWpm - The target overall words per minute
 * @param useFarnsworth - Whether to use Farnsworth timing
 * @returns Object with timing values in seconds
 */
export function calculateTiming(
  overallWpm: number,
  useFarnsworth: boolean,
): {
  dotDuration: number;
  dashDuration: number;
  elementGap: number;
  letterGap: number;
  wordGap: number;
} {
  const {
    DOT_MULTIPLIER,
    DASH_MULTIPLIER,
    ELEMENT_GAP_MULTIPLIER,
    FARNSWORTH_REFERENCE_WPM,
  } = TIMING_CONFIG;

  if (!useFarnsworth || overallWpm >= FARNSWORTH_REFERENCE_WPM) {
    // Standard timing: everything scales with the WPM
    const dotDuration = DOT_MULTIPLIER / overallWpm;
    return {
      dotDuration,
      dashDuration: DASH_MULTIPLIER / overallWpm,
      elementGap: dotDuration * ELEMENT_GAP_MULTIPLIER,
      letterGap: dotDuration * TIMING_CONFIG.LETTER_GAP_MULTIPLIER,
      wordGap: dotDuration * TIMING_CONFIG.WORD_GAP_MULTIPLIER,
    };
  }

  // Farnsworth timing: keep the fist at reference speed, stretch the gaps
  // Base timing at reference WPM (the "fist")
  const baseDotDuration = DOT_MULTIPLIER / FARNSWORTH_REFERENCE_WPM;
  const baseElementGap = baseDotDuration * ELEMENT_GAP_MULTIPLIER;

  // For Farnsworth, we keep marks at reference speed and add extra gap time
  // to slow down the overall effective speed.
  // We scale linearly between reference speed and minimum speed.
  const minWpm = TIMING_CONFIG.MIN_FARNSWORTH_WPM;
  const stretchFactor =
    (FARNSWORTH_REFERENCE_WPM - overallWpm) /
    (FARNSWORTH_REFERENCE_WPM - minWpm);

  // Minimum gap multipliers at reference speed
  const minLetterGapMult = 3;
  const minWordGapMult = 7;

  // Maximum gap multipliers at slowest speed
  const maxLetterGapMult = 12; // 3 + 9
  const maxWordGapMult = 24; // 7 + 17

  const letterGapMultiplier =
    minLetterGapMult + stretchFactor * (maxLetterGapMult - minLetterGapMult);
  const wordGapMultiplier =
    minWordGapMult + stretchFactor * (maxWordGapMult - minWordGapMult);

  return {
    dotDuration: baseDotDuration,
    dashDuration: DASH_MULTIPLIER / FARNSWORTH_REFERENCE_WPM,
    elementGap: baseElementGap,
    letterGap: baseDotDuration * letterGapMultiplier,
    wordGap: baseDotDuration * wordGapMultiplier,
  };
}
