import {
  decodeAudioSamples,
  estimateWpmFromDurations,
  isSupportedAudioFile,
  measureToneFrames,
} from '@/lib/audio-file-decoder';
import { convertToMorse } from '@/lib/morse-conversion';

/**
 * Build a sine-tone audio buffer from Morse text for decoder tests.
 * Follows standard Morse timing: dot = 1.2 / WPM seconds, letter gap = 3 dots,
 * word gap = 7 dots.
 */
function synthesizeMorse(
  morseText: string,
  wpm: number,
  toneHz: number,
  sampleRate = 8000,
  amplitude = 0.8,
): Float32Array {
  const dotMs = 1200 / wpm;
  const samplesPerMs = sampleRate / 1000;
  const chunks: Float32Array[] = [];

  const addTone = (durationMs: number) => {
    const length = Math.round(durationMs * samplesPerMs);
    const chunk = new Float32Array(length);
    for (let i = 0; i < length; i++) {
      chunk[i] =
        amplitude * Math.sin((2 * Math.PI * toneHz * i) / sampleRate);
    }
    chunks.push(chunk);
  };

  const addSilence = (durationMs: number) => {
    chunks.push(new Float32Array(Math.round(durationMs * samplesPerMs)));
  };

  addSilence(dotMs * 5);

  const words = morseText.split(' / ');
  words.forEach((word, wordIndex) => {
    if (wordIndex > 0) addSilence(dotMs * 7);
    const letters = word.split(' ').filter(Boolean);
    letters.forEach((code, letterIndex) => {
      if (letterIndex > 0) addSilence(dotMs * 3);
      for (let i = 0; i < code.length; i++) {
        if (i > 0) addSilence(dotMs);
        addTone(code[i] === '.' ? dotMs : dotMs * 3);
      }
    });
  });

  addSilence(dotMs * 10);

  const total = chunks.reduce((sum, chunk) => sum + chunk.length, 0);
  const result = new Float32Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    result.set(chunk, offset);
    offset += chunk.length;
  }
  return result;
}

describe('measureToneFrames', () => {
  it('returns no frames for empty or invalid input', () => {
    expect(measureToneFrames(new Float32Array(0), 8000, 600).amplitudes).toEqual(
      [],
    );
    expect(measureToneFrames(new Float32Array(800), 0, 600).amplitudes).toEqual(
      [],
    );
    expect(measureToneFrames(new Float32Array(800), 8000, 0).amplitudes).toEqual(
      [],
    );
  });

  it('returns no frames for silence', () => {
    expect(
      measureToneFrames(new Float32Array(8000), 8000, 600).amplitudes,
    ).toEqual([]);
  });

  it('finds strong tone frames and quiet frames', () => {
    const audio = synthesizeMorse(convertToMorse('SOS'), 20, 600, 8000);
    const { amplitudes, frameMs } = measureToneFrames(audio, 8000, 600);
    expect(amplitudes.length).toBeGreaterThan(10);
    expect(frameMs).toBeCloseTo(10, 5);
    expect(Math.max(...amplitudes)).toBeGreaterThan(0.5);
    expect(Math.min(...amplitudes)).toBeLessThan(0.01);
  });
});

describe('estimateWpmFromDurations', () => {
  it('returns the default for no durations', () => {
    expect(estimateWpmFromDurations([])).toBe(20);
    expect(estimateWpmFromDurations([0, NaN, -5])).toBe(20);
  });

  it('estimates speed from dot durations', () => {
    expect(estimateWpmFromDurations([60, 60, 180, 60, 180, 60])).toBe(20);
    expect(estimateWpmFromDurations([120, 120, 360, 120])).toBe(10);
    expect(estimateWpmFromDurations([30, 30, 90, 30])).toBe(40);
  });

  it('clamps out-of-range estimates', () => {
    expect(estimateWpmFromDurations([400, 400])).toBe(5);
    expect(estimateWpmFromDurations([5, 5])).toBe(40);
  });
});

describe('decodeAudioSamples', () => {
  it('decodes SOS at 20 WPM', () => {
    const audio = synthesizeMorse(convertToMorse('SOS'), 20, 600);
    const result = decodeAudioSamples(audio, 8000, 600);
    expect(result.morse).toBe('... --- ...');
    expect(result.detectedWpm).toBe(20);
    expect(result.wpmUsed).toBe(20);
  });

  it('decodes words and letters at 15 WPM', () => {
    const morse = convertToMorse('HELLO WORLD');
    const audio = synthesizeMorse(morse, 15, 600);
    const result = decodeAudioSamples(audio, 8000, 600);
    expect(result.morse).toBe(morse);
    expect(result.detectedWpm).toBe(15);
  });

  it('decodes numbers at 25 WPM', () => {
    const morse = convertToMorse('123 73');
    const audio = synthesizeMorse(morse, 25, 700);
    const result = decodeAudioSamples(audio, 8000, 700);
    expect(result.morse).toBe(morse);
    expect(Math.abs(result.detectedWpm - 25)).toBeLessThanOrEqual(2);
  });

  it('uses a manual WPM when given', () => {
    const audio = synthesizeMorse(convertToMorse('SOS'), 20, 600);
    const result = decodeAudioSamples(audio, 8000, 600, 15);
    expect(result.detectedWpm).toBe(20);
    expect(result.wpmUsed).toBe(15);
  });

  it('decodes quiet recordings and letter gaps', () => {
    const audio = synthesizeMorse(convertToMorse('ET'), 20, 600);
    for (let i = 0; i < audio.length; i++) audio[i] *= 0.05;
    const result = decodeAudioSamples(audio, 8000, 600);
    expect(result.morse).toBe('. -');
  });

  it('returns empty output for silence, wrong tone, and invalid input', () => {
    expect(decodeAudioSamples(new Float32Array(8000), 8000, 600).morse).toBe(
      '',
    );
    const audio = synthesizeMorse(convertToMorse('SOS'), 20, 600);
    expect(decodeAudioSamples(audio, 8000, 300).morse).toBe('');
    expect(decodeAudioSamples(audio, 0, 600).morse).toBe('');
    expect(decodeAudioSamples(new Float32Array(0), 8000, 600).morse).toBe('');
  });

  it('decodes a continuous tone as one element', () => {
    const samples = new Float32Array(8000);
    for (let i = 0; i < samples.length; i++) {
      samples[i] = 0.8 * Math.sin((2 * Math.PI * 600 * i) / 8000);
    }
    const result = decodeAudioSamples(samples, 8000, 600);
    expect(result.morse).toBe('-');
  });
});

describe('isSupportedAudioFile', () => {
  it('accepts common audio file extensions', () => {
    expect(isSupportedAudioFile('signal.wav')).toBe(true);
    expect(isSupportedAudioFile('SIGNAL.MP3')).toBe(true);
    expect(isSupportedAudioFile('recording.ogg')).toBe(true);
    expect(isSupportedAudioFile('note.m4a')).toBe(true);
  });

  it('rejects other files', () => {
    expect(isSupportedAudioFile('text.txt')).toBe(false);
    expect(isSupportedAudioFile('audio.flac')).toBe(false);
    expect(isSupportedAudioFile('')).toBe(false);
  });
});
