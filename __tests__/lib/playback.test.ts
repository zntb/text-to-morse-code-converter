import {
  LONG_PLAYBACK_SECONDS,
  buildPlaybackToneSchedule,
  estimatePlaybackSeconds,
  findMorseStartIndex,
  formatPlaybackDuration,
  getSeekPosition,
  isLongPlayback,
} from '@/lib/playback';
import type { MorseTiming } from '@/lib/wav-export';

const timing: MorseTiming = {
  dotDuration: 0.1,
  dashDuration: 0.3,
  elementGap: 0.1,
  letterGap: 0.3,
  wordGap: 0.7,
};

describe('getSeekPosition', () => {
  it('maps slider percentages to Morse indexes', () => {
    expect(getSeekPosition(0, 11)).toBe(0);
    expect(getSeekPosition(50, 11)).toBe(5);
    expect(getSeekPosition(99.9, 11)).toBe(10);
    expect(getSeekPosition(100, 11)).toBe(10);
  });

  it('clamps out-of-range and invalid values', () => {
    expect(getSeekPosition(-10, 11)).toBe(0);
    expect(getSeekPosition(150, 11)).toBe(10);
    expect(getSeekPosition(Number.NaN, 11)).toBe(0);
    expect(getSeekPosition(50, 0)).toBe(0);
  });
});

describe('buildPlaybackToneSchedule', () => {
  it('builds tone offsets with gaps and text mapping', () => {
    const schedule = buildPlaybackToneSchedule('. -', timing, [0, 1, 2]);
    expect(schedule.tones).toEqual([
      {
        morseIndex: 0,
        textIndex: 0,
        dotDashType: 'dot',
        startOffset: 0,
        duration: 0.1,
      },
      {
        morseIndex: 2,
        textIndex: 2,
        dotDashType: 'dash',
        startOffset: 0.4,
        duration: 0.3,
      },
    ]);
    expect(schedule.totalDurationSeconds).toBeCloseTo(0.8, 6);
  });

  it('starts at a seek position', () => {
    const schedule = buildPlaybackToneSchedule('. -', timing, [0, 1, 2], 2);
    expect(schedule.tones).toHaveLength(1);
    expect(schedule.tones[0].startOffset).toBe(0);
    expect(schedule.tones[0].dotDashType).toBe('dash');
  });
});

describe('playback time estimates', () => {
  it('estimates one pass in seconds', () => {
    expect(estimatePlaybackSeconds('', timing)).toBe(0);
    expect(estimatePlaybackSeconds('.', timing)).toBeCloseTo(0.2, 6);
    expect(estimatePlaybackSeconds('... --- ...', timing)).toBeGreaterThan(0);
  });

  it('formats durations for people', () => {
    expect(formatPlaybackDuration(0)).toBe('0 s');
    expect(formatPlaybackDuration(42)).toBe('42 s');
    expect(formatPlaybackDuration(60)).toBe('1 min');
    expect(formatPlaybackDuration(125)).toBe('2 min 5 s');
  });

  it('marks long playback', () => {
    expect(isLongPlayback(LONG_PLAYBACK_SECONDS - 1)).toBe(false);
    expect(isLongPlayback(LONG_PLAYBACK_SECONDS)).toBe(true);
    expect(isLongPlayback(Number.NaN)).toBe(false);
  });
});

describe('findMorseStartIndex', () => {
  const morse = '... --- ...';

  it('returns the signal element at the position', () => {
    expect(findMorseStartIndex(morse, 0)).toBe(0);
    expect(findMorseStartIndex(morse, 4)).toBe(4);
    expect(findMorseStartIndex(morse, 10)).toBe(10);
  });

  it('skips spaces to the next signal element', () => {
    expect(findMorseStartIndex(morse, 3)).toBe(4);
    expect(findMorseStartIndex(morse, 7)).toBe(8);
  });

  it('uses the last signal element when seeking past the end', () => {
    expect(findMorseStartIndex(morse, 11)).toBe(10);
    expect(findMorseStartIndex(morse, 999)).toBe(10);
  });

  it('returns -1 for empty or signal-free input', () => {
    expect(findMorseStartIndex('', 0)).toBe(-1);
    expect(findMorseStartIndex(' / ', 1)).toBe(-1);
  });
});
