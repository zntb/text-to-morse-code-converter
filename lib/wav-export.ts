import { TIMING_CONFIG } from '@/lib/constants';

/** Sample rates offered for WAV export. */
export const WAV_SAMPLE_RATES = [44100, 8000] as const;
export type WavSampleRate = (typeof WAV_SAMPLE_RATES)[number];

/** Lead-in modes for VOX. */
export const WAV_LEAD_IN_MODES = ['none', 'silence', 'tone'] as const;
export type WavLeadInMode = (typeof WAV_LEAD_IN_MODES)[number];

export const WAV_MIN_REPEAT = 1;
export const WAV_MAX_REPEAT = 10;
export const WAV_LEAD_IN_SECONDS = 0.3;
export const WAV_REPEAT_GAP_SECONDS = TIMING_CONFIG.REPEAT_DELAY / 1000;
export const WAV_PADDING_SECONDS = 0.5;
/** Maximum WAV export length in seconds. Protects against very large files. */
export const WAV_MAX_DURATION_SECONDS = 300;

export interface WavExportOptions {
  /** Number of times the Morse message plays in the exported file. */
  repeatCount: number;
  /** Lead-in before the message: none, silence, or a short tone. */
  leadIn: WavLeadInMode;
  /** Output sample rate in Hz. */
  sampleRate: WavSampleRate;
}

export const WAV_DEFAULT_OPTIONS: WavExportOptions = {
  repeatCount: 1,
  leadIn: 'none',
  sampleRate: 44100,
};

export interface MorseTiming {
  dotDuration: number;
  dashDuration: number;
  letterGap: number;
  wordGap: number;
  elementGap: number;
}

export interface WavTone {
  /** Start time in seconds. */
  start: number;
  /** Tone length in seconds. */
  duration: number;
}

export interface WavSchedule {
  tones: WavTone[];
  /** Total length in seconds, including the end padding. */
  durationSeconds: number;
}

/** Check WAV export options and fall back to defaults for invalid values. */
export function sanitizeWavExportOptions(value: unknown): WavExportOptions {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return { ...WAV_DEFAULT_OPTIONS };
  }

  const source = value as Record<string, unknown>;

  const repeatRaw =
    typeof source.repeatCount === 'number' &&
    Number.isFinite(source.repeatCount)
      ? Math.round(source.repeatCount)
      : WAV_DEFAULT_OPTIONS.repeatCount;
  const repeatCount = Math.min(
    WAV_MAX_REPEAT,
    Math.max(WAV_MIN_REPEAT, repeatRaw),
  );

  const leadIn =
    typeof source.leadIn === 'string' &&
    (WAV_LEAD_IN_MODES as readonly string[]).includes(source.leadIn)
      ? (source.leadIn as WavLeadInMode)
      : WAV_DEFAULT_OPTIONS.leadIn;

  const sampleRate =
    typeof source.sampleRate === 'number' &&
    (WAV_SAMPLE_RATES as readonly number[]).includes(source.sampleRate)
      ? (source.sampleRate as WavSampleRate)
      : WAV_DEFAULT_OPTIONS.sampleRate;

  return { repeatCount, leadIn, sampleRate };
}

/**
 * Build the tone list for a WAV export.
 *
 * Adds the lead-in (silence or a short tone), repeats the Morse message the
 * chosen number of times with a gap between repeats, and includes end padding.
 */
/** Return an error message when a WAV export is longer than the limit. */
export function getWavDurationError(durationSeconds: number): string | null {
  if (
    !Number.isFinite(durationSeconds) ||
    durationSeconds <= WAV_MAX_DURATION_SECONDS
  ) {
    return null;
  }
  return `This WAV export is too long. The maximum length is ${
    WAV_MAX_DURATION_SECONDS / 60
  } minutes. Use fewer repeats, a higher speed, or shorter text.`;
}

export function buildWavSchedule(
  morse: string,
  timing: MorseTiming,
  options: unknown = WAV_DEFAULT_OPTIONS,
): WavSchedule {
  const { repeatCount, leadIn } = sanitizeWavExportOptions(options);
  const leadInSeconds = leadIn === 'none' ? 0 : WAV_LEAD_IN_SECONDS;
  const tones: WavTone[] = [];

  if (leadIn === 'tone') {
    tones.push({ start: 0, duration: WAV_LEAD_IN_SECONDS });
  }

  let cursor = leadInSeconds;

  for (let pass = 0; pass < repeatCount; pass++) {
    for (let i = 0; i < morse.length; i++) {
      const char = morse[i];
      const nextChar = morse[i + 1];

      if (char === '.' || char === '-') {
        const duration =
          char === '.' ? timing.dotDuration : timing.dashDuration;
        tones.push({ start: cursor, duration });
        cursor += duration;
        if (nextChar === '.' || nextChar === '-') {
          cursor += timing.elementGap;
        }
      } else if (char === ' ') {
        cursor += timing.letterGap;
      } else if (char === '/') {
        cursor += timing.wordGap;
      }
    }

    if (pass < repeatCount - 1) {
      cursor += WAV_REPEAT_GAP_SECONDS;
    }
  }

  return { tones, durationSeconds: cursor + WAV_PADDING_SECONDS };
}
