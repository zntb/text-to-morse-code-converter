import {
  clampWpm,
  classifyGap,
  classifySignalDuration,
  computeSignalThreshold,
  DECODER_CONFIG,
  getDecoderThresholds,
} from '@/lib/morse-decoder';

export const AUDIO_FILE_CONFIG = {
  /** Analysis frame length in milliseconds. */
  FRAME_MS: 10,
  /** Maximum audio file size in bytes (10 MB). */
  MAX_FILE_BYTES: 10 * 1024 * 1024,
  /** Fraction of quiet frames used to estimate the noise floor. */
  NOISE_QUANTILE: 0.2,
  /** Audio with a peak below this value is treated as silence. */
  MIN_PEAK: 1e-4,
} as const;

export interface AudioDecodeResult {
  /** Morse groups separated by spaces; words separated by " / ". */
  morse: string;
  /** Speed found from the signal timing. */
  detectedWpm: number;
  /** Speed used for the final thresholds. */
  wpmUsed: number;
}

interface AudioMark {
  on: boolean;
  durationMs: number;
}

/** Goertzel tone amplitude for one frame, normalized by the frame length. */
function goertzelAmplitude(
  samples: Float32Array,
  start: number,
  length: number,
  sampleRate: number,
  frequency: number,
): number {
  if (length <= 0 || sampleRate <= 0 || frequency <= 0) return 0;

  const coeff = 2 * Math.cos((2 * Math.PI * frequency) / sampleRate);
  let s1 = 0;
  let s2 = 0;

  for (let i = 0; i < length; i++) {
    const s0 = samples[start + i] + coeff * s1 - s2;
    s2 = s1;
    s1 = s0;
  }

  const power = Math.max(0, s1 * s1 + s2 * s2 - coeff * s1 * s2);
  return (Math.sqrt(power) * 2) / length;
}

/**
 * Measure the tone amplitude in each frame of the audio.
 * Amplitudes are normalized by the peak sample so quiet files still decode.
 */
export function measureToneFrames(
  samples: Float32Array,
  sampleRate: number,
  toneHz: number,
  frameMs: number = AUDIO_FILE_CONFIG.FRAME_MS,
): { amplitudes: number[]; frameMs: number } {
  if (samples.length === 0 || sampleRate <= 0 || toneHz <= 0) {
    return { amplitudes: [], frameMs };
  }

  let peak = 0;
  for (let i = 0; i < samples.length; i++) {
    const value = Math.abs(samples[i]);
    if (value > peak) peak = value;
  }
  if (peak < AUDIO_FILE_CONFIG.MIN_PEAK) {
    return { amplitudes: [], frameMs };
  }

  const frameSize = Math.max(1, Math.round((sampleRate * frameMs) / 1000));
  const frameCount = Math.floor(samples.length / frameSize);
  const amplitudes: number[] = new Array(frameCount);

  for (let i = 0; i < frameCount; i++) {
    const amplitude = goertzelAmplitude(
      samples,
      i * frameSize,
      frameSize,
      sampleRate,
      toneHz,
    );
    amplitudes[i] = amplitude / peak;
  }

  return {
    amplitudes,
    frameMs: (frameSize / sampleRate) * 1000,
  };
}

/**
 * Estimate the sending speed from signal durations in milliseconds.
 * Dot durations are the short group of the sorted durations.
 */
export function estimateWpmFromDurations(durationsMs: number[]): number {
  const sorted = durationsMs
    .filter(duration => Number.isFinite(duration) && duration > 0)
    .sort((a, b) => a - b);

  if (sorted.length === 0) return DECODER_CONFIG.DEFAULT_WPM;

  const groupSize = Math.max(1, Math.ceil(sorted.length / 3));
  const shortest = sorted.slice(0, groupSize);
  const dotMs = shortest[Math.floor(shortest.length / 2)];
  if (!(dotMs > 0)) return DECODER_CONFIG.DEFAULT_WPM;

  return clampWpm(
    Math.round(DECODER_CONFIG.DOT_MS_AT_1_WPM / dotMs),
  );
}

/**
 * Decode Morse code from audio samples.
 *
 * The tone detector uses a Goertzel filter at the chosen tone frequency,
 * then applies the same timing and gap rules as the microphone decoder.
 * Pass wpm = null to detect the speed from the audio.
 */
export function decodeAudioSamples(
  samples: Float32Array,
  sampleRate: number,
  toneHz: number,
  wpm: number | null = null,
): AudioDecodeResult {
  const emptyResult: AudioDecodeResult = {
    morse: '',
    detectedWpm: DECODER_CONFIG.DEFAULT_WPM,
    wpmUsed: wpm === null ? DECODER_CONFIG.DEFAULT_WPM : clampWpm(wpm),
  };

  const { amplitudes, frameMs } = measureToneFrames(samples, sampleRate, toneHz);
  if (amplitudes.length === 0) return emptyResult;

  // Noise floor from the quietest frames.
  const sortedAmplitudes = [...amplitudes].sort((a, b) => a - b);
  const noiseIndex = Math.min(
    sortedAmplitudes.length - 1,
    Math.floor(sortedAmplitudes.length * AUDIO_FILE_CONFIG.NOISE_QUANTILE),
  );
  const maxAmplitude = sortedAmplitudes[sortedAmplitudes.length - 1];
  const noiseFloor = Math.min(
    sortedAmplitudes[noiseIndex],
    maxAmplitude * 0.2,
  );
  const threshold = computeSignalThreshold(noiseFloor);

  let firstSignal = -1;
  for (let i = 0; i < amplitudes.length; i++) {
    if (amplitudes[i] > threshold) {
      firstSignal = i;
      break;
    }
  }
  if (firstSignal === -1) return emptyResult;

  // Run-length marks: signal and silence durations.
  const marks: AudioMark[] = [];
  let isOn = true;
  let runStart = firstSignal;

  for (let i = firstSignal + 1; i <= amplitudes.length; i++) {
    const current = i < amplitudes.length && amplitudes[i] > threshold;
    if (current !== isOn) {
      marks.push({ on: isOn, durationMs: (i - runStart) * frameMs });
      isOn = current;
      runStart = i;
    }
  }

  const signalDurations = marks
    .filter(mark => mark.on)
    .map(mark => mark.durationMs);

  const detectedWpm = estimateWpmFromDurations(signalDurations);
  const wpmUsed = wpm === null ? detectedWpm : clampWpm(wpm);
  const thresholds = getDecoderThresholds(wpmUsed);

  let morse = '';
  let code = '';

  for (const mark of marks) {
    if (mark.on) {
      const symbol = classifySignalDuration(mark.durationMs, thresholds);
      if (symbol) code += symbol;
      continue;
    }

    if (!code) continue;

    const gap = classifyGap(mark.durationMs, thresholds);
    if (gap === 'word') {
      morse += `${code} / `;
      code = '';
    } else if (gap === 'letter') {
      morse += `${code} `;
      code = '';
    } else if (gap === 'element') {
      morse += code;
      code = '';
    }
  }

  if (code) morse += code;

  return {
    morse: morse.replace(/\s+/g, ' ').trim(),
    detectedWpm,
    wpmUsed,
  };
}

/** True when the file type is a supported audio format. */
export function isSupportedAudioFile(fileName: string): boolean {
  return /\.(wav|mp3|ogg|m4a)$/i.test(fileName);
}
