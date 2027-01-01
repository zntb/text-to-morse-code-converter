import { AUDIO_CONFIG, getGain } from '@/lib/constants';
import type { WavSchedule } from '@/lib/wav-export';

export type WavWaveform = 'sine' | 'square' | 'sawtooth' | 'triangle';

export interface RenderWavOptions {
  /** Tone schedule built by buildWavSchedule. */
  schedule: WavSchedule;
  /** Output sample rate in Hz. */
  sampleRate: number;
  /** Tone frequency in Hz. */
  frequency: number;
  /** Waveform shape. */
  waveform: WavWaveform;
  /** Volume in percent (0-100). The gain is capped for hearing safety. */
  volume: number;
  /** Called with a value from 0 to 1 while samples are rendered. */
  onProgress?: (progress: number) => void;
  /** Abort signal. Rendering stops at the next chunk boundary. */
  signal?: AbortSignal;
  /** Length of one render chunk in seconds. Default is 0.1 s. */
  chunkSeconds?: number;
  /** Yield control between chunks. Defaults to a zero-delay timer. */
  yieldControl?: () => Promise<void>;
}

export const WAV_RENDER_CHUNK_SECONDS = 0.1;

/** Create an error with the standard AbortError name. */
export function createAbortError(): Error {
  const error = new Error('WAV export cancelled');
  error.name = 'AbortError';
  return error;
}

/** True when an error came from a cancelled operation. */
export function isAbortError(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'name' in error &&
    (error as { name?: string }).name === 'AbortError'
  );
}

/** One waveform sample for a phase in radians. */
export function waveformSample(waveform: WavWaveform, phase: number): number {
  const cycle = phase / (2 * Math.PI);
  const fraction = cycle - Math.floor(cycle);

  switch (waveform) {
    case 'square':
      return fraction < 0.5 ? 1 : -1;
    case 'sawtooth':
      return 2 * fraction - 1;
    case 'triangle':
      return (2 / Math.PI) * Math.asin(Math.sin(phase));
    case 'sine':
    default:
      return Math.sin(phase);
  }
}

/** Write a mono 16-bit PCM WAV header. */
function writeWavHeader(
  view: DataView,
  numSamples: number,
  sampleRate: number,
): void {
  const blockAlign = 2;
  const dataLength = numSamples * blockAlign;
  const bufferLength = 44 + dataLength;

  const writeString = (offset: number, value: string) => {
    for (let i = 0; i < value.length; i++) {
      view.setUint8(offset + i, value.charCodeAt(i));
    }
  };

  writeString(0, 'RIFF');
  view.setUint32(4, bufferLength - 8, true);
  writeString(8, 'WAVE');
  writeString(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, 1, true); // mono
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * blockAlign, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, 16, true); // bits per sample
  writeString(36, 'data');
  view.setUint32(40, dataLength, true);
}

function defaultYield(): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, 0));
}

/**
 * Render the scheduled Morse tones to a mono 16-bit PCM WAV in chunks.
 * The loop yields between chunks so the page stays responsive, progress can
 * update, and the user can cancel a long export.
 */
export async function renderWavPcm(
  options: RenderWavOptions,
): Promise<ArrayBuffer> {
  const {
    schedule,
    sampleRate,
    frequency,
    waveform,
    volume,
    onProgress,
    signal,
    chunkSeconds = WAV_RENDER_CHUNK_SECONDS,
    yieldControl = defaultYield,
  } = options;

  if (signal?.aborted) throw createAbortError();

  const safeSampleRate = Math.max(1, Math.round(sampleRate));
  const numSamples = Math.max(1, Math.ceil(schedule.durationSeconds * safeSampleRate));
  const buffer = new ArrayBuffer(44 + numSamples * 2);
  const view = new DataView(buffer);
  writeWavHeader(view, numSamples, safeSampleRate);

  const tones = schedule.tones;
  const gainValue = getGain(volume / 100);
  const fadeTime = AUDIO_CONFIG.FADE_TIME;
  const chunkSamples = Math.max(
    1,
    Math.round(safeSampleRate * Math.max(0.001, chunkSeconds)),
  );

  let toneIndex = 0;
  let sampleIndex = 0;
  onProgress?.(0);

  while (sampleIndex < numSamples) {
    if (signal?.aborted) throw createAbortError();

    const chunkEnd = Math.min(numSamples, sampleIndex + chunkSamples);
    for (let i = sampleIndex; i < chunkEnd; i++) {
      const time = i / safeSampleRate;

      while (
        toneIndex < tones.length &&
        time >= tones[toneIndex].start + tones[toneIndex].duration
      ) {
        toneIndex++;
      }

      let sample = 0;
      const tone = toneIndex < tones.length ? tones[toneIndex] : null;
      if (tone && time >= tone.start) {
        const elapsed = time - tone.start;
        const remaining = tone.start + tone.duration - time;
        const fade = Math.min(fadeTime, tone.duration / 2);
        const fadeIn = fade > 0 ? Math.min(1, elapsed / fade) : 1;
        const fadeOut = fade > 0 ? Math.min(1, remaining / fade) : 1;
        const envelope = gainValue * Math.min(fadeIn, fadeOut);
        const phase = 2 * Math.PI * frequency * elapsed;
        sample = waveformSample(waveform, phase) * envelope;
      }

      const clamped = Math.max(-1, Math.min(1, sample));
      const int16 = clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff;
      view.setInt16(44 + i * 2, int16, true);
    }

    sampleIndex = chunkEnd;
    onProgress?.(Math.min(1, sampleIndex / numSamples));

    if (sampleIndex < numSamples) {
      await yieldControl();
      if (signal?.aborted) throw createAbortError();
    }
  }

  return buffer;
}

/** Render the scheduled Morse tones to a WAV Blob. */
export async function renderMorseWav(
  options: RenderWavOptions,
): Promise<Blob> {
  const buffer = await renderWavPcm(options);
  return new Blob([buffer], { type: 'audio/wav' });
}
