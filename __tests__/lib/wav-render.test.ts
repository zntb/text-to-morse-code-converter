import {
  isAbortError,
  renderWavPcm,
  waveformSample,
} from '@/lib/wav-render';
import { buildWavSchedule, type MorseTiming } from '@/lib/wav-export';

const timing: MorseTiming = {
  dotDuration: 0.1,
  dashDuration: 0.3,
  elementGap: 0.1,
  letterGap: 0.3,
  wordGap: 0.7,
};

const instantYield = () => Promise.resolve();

describe('waveformSample', () => {
  it('returns values in the expected range', () => {
    for (let i = 0; i < 16; i++) {
      const phase = (i / 16) * 2 * Math.PI;
      for (const waveform of [
        'sine',
        'square',
        'sawtooth',
        'triangle',
      ] as const) {
        const value = waveformSample(waveform, phase);
        expect(value).toBeGreaterThanOrEqual(-1);
        expect(value).toBeLessThanOrEqual(1);
      }
    }
    expect(Math.abs(waveformSample('square', Math.PI / 2))).toBe(1);
  });
});

describe('renderWavPcm', () => {
  it('renders a mono 16-bit WAV with lead-in silence and audible tones', async () => {
    const sampleRate = 8000;
    const schedule = buildWavSchedule('.', timing, {
      repeatCount: 1,
      leadIn: 'silence',
      sampleRate,
    });
    const buffer = await renderWavPcm({
      schedule,
      sampleRate,
      frequency: 700,
      waveform: 'sine',
      volume: 50,
      yieldControl: instantYield,
    });
    const view = new DataView(buffer);

    expect(view.getUint32(0, false)).toBe(0x52494646); // RIFF
    expect(view.getUint32(8, false)).toBe(0x57415645); // WAVE
    expect(view.getUint16(20, true)).toBe(1); // PCM
    expect(view.getUint16(22, true)).toBe(1); // mono
    expect(view.getUint32(24, true)).toBe(sampleRate);
    expect(view.getUint16(34, true)).toBe(16);
    expect(view.getUint32(40, true)).toBe(buffer.byteLength - 44);

    // The 0.3 s lead-in is silence.
    let leadInPeak = 0;
    for (let i = 0; i < 0.2 * sampleRate; i++) {
      leadInPeak = Math.max(leadInPeak, Math.abs(view.getInt16(44 + i * 2, true)));
    }
    expect(leadInPeak).toBe(0);

    // The tone starts at 0.3 s.
    let tonePeak = 0;
    for (let i = Math.round(0.3 * sampleRate); i < Math.round(0.4 * sampleRate); i++) {
      tonePeak = Math.max(tonePeak, Math.abs(view.getInt16(44 + i * 2, true)));
    }
    expect(tonePeak).toBeGreaterThan(100);

    // End padding is silent.
    const lastSample = view.getInt16(buffer.byteLength - 2, true);
    expect(lastSample).toBe(0);
  });

  it('reports progress and yields between chunks', async () => {
    const sampleRate = 8000;
    const schedule = buildWavSchedule('.-', timing, {
      repeatCount: 1,
      leadIn: 'none',
      sampleRate,
    });
    const progress: number[] = [];
    let yields = 0;
    await renderWavPcm({
      schedule,
      sampleRate,
      frequency: 700,
      waveform: 'sine',
      volume: 50,
      chunkSeconds: 0.05,
      onProgress: value => progress.push(value),
      yieldControl: async () => {
        yields += 1;
      },
    });

    expect(progress[0]).toBe(0);
    expect(progress[progress.length - 1]).toBe(1);
    expect(progress.length).toBeGreaterThan(2);
    expect(yields).toBeGreaterThan(0);
    for (let i = 1; i < progress.length; i++) {
      expect(progress[i]).toBeGreaterThanOrEqual(progress[i - 1]);
    }
  });

  it('stops when cancelled before rendering starts', async () => {
    const schedule = buildWavSchedule('.', timing, {
      repeatCount: 1,
      leadIn: 'none',
      sampleRate: 8000,
    });
    const controller = new AbortController();
    controller.abort();

    try {
      await renderWavPcm({
        schedule,
        sampleRate: 8000,
        frequency: 700,
        waveform: 'sine',
        volume: 50,
        signal: controller.signal,
        yieldControl: instantYield,
      });
      throw new Error('Expected render to fail');
    } catch (error) {
      expect(isAbortError(error)).toBe(true);
    }
  });

  it('stops at the next chunk when cancelled during rendering', async () => {
    const schedule = buildWavSchedule('.-', timing, {
      repeatCount: 1,
      leadIn: 'none',
      sampleRate: 8000,
    });
    const controller = new AbortController();
    const progress: number[] = [];

    let error: unknown;
    try {
      await renderWavPcm({
        schedule,
        sampleRate: 8000,
        frequency: 700,
        waveform: 'sine',
        volume: 50,
        chunkSeconds: 0.05,
        signal: controller.signal,
        onProgress: value => {
          progress.push(value);
          if (value > 0.2) controller.abort();
        },
        yieldControl: instantYield,
      });
    } catch (caught) {
      error = caught;
    }

    expect(isAbortError(error)).toBe(true);
    expect(progress[progress.length - 1]).toBeLessThan(1);
  });
});
