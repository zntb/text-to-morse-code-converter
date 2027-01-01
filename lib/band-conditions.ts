import {
  AUDIO_CONFIG,
  AUDIO_SLIDER_CONFIG,
  calculateTiming,
  getGain,
} from '@/lib/constants';
import { convertToMorse } from '@/lib/morse-conversion';
import { buildPlaybackToneSchedule } from '@/lib/playback';

/** Settings for optional noise, fading, and pileup practice. */
export interface BandConditionSettings {
  /** White noise at the chosen signal-to-noise ratio. */
  noiseEnabled: boolean;
  /** Signal-to-noise ratio in dB. Lower values mean louder noise. */
  snrDb: number;
  /** Slow volume fading (QSB). */
  fadingEnabled: boolean;
  /** A second station sending at the same time (QRM pileup). */
  pileupEnabled: boolean;
}

export const DEFAULT_BAND_CONDITIONS: BandConditionSettings = {
  noiseEnabled: false,
  snrDb: 10,
  fadingEnabled: false,
  pileupEnabled: false,
};

export const BAND_CONDITION_CONFIG = {
  SNR_MIN_DB: 0,
  SNR_MAX_DB: 30,
  SNR_DEFAULT_DB: 10,
  /** The second station is always this far from the wanted tone. */
  INTERFERER_OFFSET_HZ: 220,
  /** Share of the output volume given to the second station. */
  INTERFERER_SHARE: 0.2,
  /** Share of the output volume left for the wanted signal and noise. */
  NOISE_BUFFER_SECONDS: 2,
  FADING_MIN_GAIN: 0.35,
  FADING_MAX_GAIN: 1,
  FADING_RATE_HZ: 0.18,
  INTERFERER_WPM: 15,
  INTERFERER_TEXT: 'CQ CQ DE K1ABC K',
  FALLBACK_FREQUENCY_HZ: 700,
} as const;

export type BandGainMix = {
  signalGain: number;
  noiseGain: number;
  interfererGain: number;
};

/** Keep the SNR slider value in the allowed range and round to whole dB. */
export function clampSnrDb(value: number): number {
  if (!Number.isFinite(value)) return BAND_CONDITION_CONFIG.SNR_DEFAULT_DB;
  return Math.min(
    BAND_CONDITION_CONFIG.SNR_MAX_DB,
    Math.max(BAND_CONDITION_CONFIG.SNR_MIN_DB, Math.round(value)),
  );
}

/**
 * Noise amplitude share for a signal-to-noise ratio in dB.
 * The return value is the noise share of the combined signal and noise
 * amplitude. For example, 0 dB gives 0.5 and 10 dB gives about 0.24.
 */
export function getNoiseShare(snrDb: number): number {
  const snr = clampSnrDb(snrDb);
  const ratio = Math.pow(10, -snr / 20);
  return ratio / (1 + ratio);
}

/**
 * Split the requested output gain between the wanted signal, noise, and
 * second station. The shares always add up to the capped output gain.
 */
export function getBandGainMix(
  volumePercent: number,
  settings: Pick<
    BandConditionSettings,
    'noiseEnabled' | 'snrDb' | 'pileupEnabled'
  >,
): BandGainMix {
  const total = getGain(volumePercent / 100);
  if (total <= 0) {
    return { signalGain: 0, noiseGain: 0, interfererGain: 0 };
  }

  const noiseShare = settings.noiseEnabled ? getNoiseShare(settings.snrDb) : 0;
  const interfererShare = settings.pileupEnabled
    ? BAND_CONDITION_CONFIG.INTERFERER_SHARE
    : 0;
  const signalShare = Math.max(0, 1 - noiseShare - interfererShare);

  return {
    signalGain: total * signalShare,
    noiseGain: total * noiseShare,
    interfererGain: total * interfererShare,
  };
}

/**
 * Pick a pitch for the second station that is always different from the
 * wanted tone and stays inside the frequency range.
 */
export function getInterferingFrequency(wantedFrequencyHz: number): number {
  const min = AUDIO_SLIDER_CONFIG.frequency.min;
  const max = AUDIO_SLIDER_CONFIG.frequency.max;
  const wanted = Number.isFinite(wantedFrequencyHz)
    ? Math.min(max, Math.max(min, wantedFrequencyHz))
    : BAND_CONDITION_CONFIG.FALLBACK_FREQUENCY_HZ;
  const offset = BAND_CONDITION_CONFIG.INTERFERER_OFFSET_HZ;
  if (wanted + offset <= max) return wanted + offset;
  return Math.max(min, wanted - offset);
}

/**
 * Build a smooth, slow fading curve (QSB) for the playback length.
 * The curve starts at full level, then fades slowly between the minimum and
 * maximum gain.
 */
export function buildFadingCurve(durationSeconds: number): number[] {
  const duration =
    Number.isFinite(durationSeconds) && durationSeconds > 0
      ? durationSeconds
      : 1;
  const sampleCount = Math.max(2, Math.min(512, Math.ceil(duration * 20)));
  const curve: number[] = [];
  for (let i = 0; i < sampleCount; i++) {
    const t = (i / (sampleCount - 1)) * duration;
    const wave =
      0.5 +
      0.5 *
        Math.cos(2 * Math.PI * BAND_CONDITION_CONFIG.FADING_RATE_HZ * t);
    const min = BAND_CONDITION_CONFIG.FADING_MIN_GAIN;
    const max = BAND_CONDITION_CONFIG.FADING_MAX_GAIN;
    curve.push(Number((min + (max - min) * wave).toFixed(4)));
  }
  return curve;
}

export interface BandAudioBedOptions {
  noiseGain: number;
  interfererGain: number;
  interfererFrequency: number;
  fading: boolean;
  durationSeconds: number;
  /** Text sent by the second station. */
  interfererText?: string;
  interfererWpm?: number;
  waveform?: OscillatorType;
}

export interface BandAudioBed {
  /** Connect wanted tones to this node so fading and output sharing apply. */
  output: GainNode;
  stop: () => void;
}

/**
 * Create the background audio layer and the shared output node.
 * White noise loops for the pass, fading changes the output gain slowly,
 * and the second station sends a short CQ call at a different pitch.
 */
export function createBandAudioBed(
  context: AudioContext,
  options: BandAudioBedOptions,
): BandAudioBed {
  const output = context.createGain();
  output.connect(context.destination);

  const startTime = context.currentTime;
  const sources: AudioScheduledSourceNode[] = [];
  const duration = Math.max(
    0.1,
    Number.isFinite(options.durationSeconds) ? options.durationSeconds : 1,
  );

  if (
    options.fading &&
    typeof output.gain.setValueCurveAtTime === 'function'
  ) {
    output.gain.setValueCurveAtTime(
      new Float32Array(buildFadingCurve(duration)),
      startTime,
      duration,
    );
  } else {
    output.gain.setValueAtTime(1, startTime);
  }

  if (
    options.noiseGain > 0 &&
    typeof context.createBuffer === 'function' &&
    typeof context.createBufferSource === 'function'
  ) {
    const sampleRate = context.sampleRate || 44100;
    const length = Math.max(
      1,
      Math.floor(sampleRate * BAND_CONDITION_CONFIG.NOISE_BUFFER_SECONDS),
    );
    const buffer = context.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    const noiseSource = context.createBufferSource();
    noiseSource.buffer = buffer;
    noiseSource.loop = true;
    const noiseGainNode = context.createGain();
    noiseGainNode.gain.setValueAtTime(options.noiseGain, startTime);
    noiseSource.connect(noiseGainNode);
    noiseGainNode.connect(output);
    noiseSource.start(startTime);
    sources.push(noiseSource);
  }

  if (options.interfererGain > 0) {
    const timing = calculateTiming(
      options.interfererWpm ?? BAND_CONDITION_CONFIG.INTERFERER_WPM,
      false,
    );
    const schedule = buildPlaybackToneSchedule(
      convertToMorse(
        options.interfererText ?? BAND_CONDITION_CONFIG.INTERFERER_TEXT,
      ),
      timing,
    );

    for (const tone of schedule.tones) {
      const oscillator = context.createOscillator();
      const toneGain = context.createGain();
      const toneStart = startTime + tone.startOffset;
      const fadeEnd = toneStart + tone.duration;
      const fadeStart = Math.max(
        toneStart + AUDIO_CONFIG.FADE_TIME,
        fadeEnd - AUDIO_CONFIG.FADE_TIME,
      );

      oscillator.type = options.waveform ?? 'sine';
      oscillator.frequency.setValueAtTime(
        options.interfererFrequency,
        toneStart,
      );
      oscillator.connect(toneGain);
      toneGain.connect(output);

      toneGain.gain.setValueAtTime(0, toneStart);
      toneGain.gain.linearRampToValueAtTime(
        options.interfererGain,
        toneStart + AUDIO_CONFIG.FADE_TIME,
      );
      toneGain.gain.linearRampToValueAtTime(
        options.interfererGain,
        fadeStart,
      );
      toneGain.gain.linearRampToValueAtTime(0, fadeEnd);

      oscillator.start(toneStart);
      oscillator.stop(fadeEnd);
      sources.push(oscillator);
    }
  }

  let stopped = false;
  return {
    output,
    stop: () => {
      if (stopped) return;
      stopped = true;
      for (const source of sources) {
        try {
          source.stop();
        } catch {
          // The source may already have stopped.
        }
        try {
          source.disconnect();
        } catch {
          // The source may already be disconnected.
        }
      }
      try {
        output.disconnect();
      } catch {
        // The output may already be disconnected.
      }
    },
  };
}
