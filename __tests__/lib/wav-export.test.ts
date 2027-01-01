import {
  WAV_LEAD_IN_SECONDS,
  WAV_PADDING_SECONDS,
  WAV_REPEAT_GAP_SECONDS,
  WAV_DEFAULT_OPTIONS,
  WAV_MAX_DURATION_SECONDS,
  buildWavSchedule,
  getWavDurationError,
  sanitizeWavExportOptions,
  type MorseTiming,
} from '@/lib/wav-export';

const timing: MorseTiming = {
  dotDuration: 0.1,
  dashDuration: 0.3,
  elementGap: 0.1,
  letterGap: 0.3,
  wordGap: 0.7,
};

describe('sanitizeWavExportOptions', () => {
  it('returns the defaults for non-object values', () => {
    expect(sanitizeWavExportOptions(null)).toEqual(WAV_DEFAULT_OPTIONS);
    expect(sanitizeWavExportOptions('bad')).toEqual(WAV_DEFAULT_OPTIONS);
    expect(sanitizeWavExportOptions([])).toEqual(WAV_DEFAULT_OPTIONS);
  });

  it('keeps valid options', () => {
    expect(
      sanitizeWavExportOptions({
        repeatCount: 5,
        leadIn: 'tone',
        sampleRate: 8000,
      }),
    ).toEqual({ repeatCount: 5, leadIn: 'tone', sampleRate: 8000 });
  });

  it('clamps the repeat count and rounds fractions', () => {
    expect(sanitizeWavExportOptions({ repeatCount: 0 }).repeatCount).toBe(1);
    expect(sanitizeWavExportOptions({ repeatCount: 99 }).repeatCount).toBe(10);
    expect(sanitizeWavExportOptions({ repeatCount: 2.6 }).repeatCount).toBe(3);
  });

  it('falls back for invalid lead-in and sample rate values', () => {
    expect(
      sanitizeWavExportOptions({
        repeatCount: 3,
        leadIn: 'noise',
        sampleRate: 12345,
      }),
    ).toEqual({ repeatCount: 3, leadIn: 'none', sampleRate: 44100 });
    expect(
      sanitizeWavExportOptions({
        repeatCount: Number.NaN,
        leadIn: 1,
        sampleRate: '8000',
      }),
    ).toEqual(WAV_DEFAULT_OPTIONS);
  });
});

describe('getWavDurationError', () => {
  it('allows exports up to the maximum length', () => {
    expect(getWavDurationError(1)).toBeNull();
    expect(getWavDurationError(WAV_MAX_DURATION_SECONDS)).toBeNull();
  });

  it('rejects exports that are too long with a clear message', () => {
    const error = getWavDurationError(WAV_MAX_DURATION_SECONDS + 1);
    expect(error).toContain('too long');
    expect(error).toContain('5 minutes');
  });
});

describe('buildWavSchedule', () => {
  it('builds one pass with the standard gaps and end padding', () => {
    // 'E T' = '. - ' -> dot + letter gap + dash + letter gap
    const schedule = buildWavSchedule('. -', timing, {
      repeatCount: 1,
      leadIn: 'none',
      sampleRate: 44100,
    });
    expect(schedule.tones).toEqual([
      { start: 0, duration: 0.1 },
      { start: 0.4, duration: 0.3 },
    ]);
    // dot 0.1 + letter gap 0.3 + dash 0.3 + padding 0.5
    expect(schedule.durationSeconds).toBeCloseTo(
      0.1 + 0.3 + 0.3 + WAV_PADDING_SECONDS,
      6,
    );
  });

  it('adds element and word gaps between tones', () => {
    // '..' has an element gap; ' / ' adds a word gap
    const schedule = buildWavSchedule('.. / -', timing, {
      repeatCount: 1,
      leadIn: 'none',
      sampleRate: 44100,
    });
    expect(schedule.tones.map(tone => tone.start)).toEqual([0, 0.2, 1.6]);
  });

  it('repeats the message with a gap between passes', () => {
    const one = buildWavSchedule('.-', timing, {
      repeatCount: 1,
      leadIn: 'none',
      sampleRate: 44100,
    });
    const two = buildWavSchedule('.-', timing, {
      repeatCount: 2,
      leadIn: 'none',
      sampleRate: 44100,
    });
    expect(two.tones).toHaveLength(one.tones.length * 2);
    const secondPassStart = two.tones[one.tones.length].start;
    const onePassEnd =
      one.durationSeconds - WAV_PADDING_SECONDS;
    expect(secondPassStart).toBeCloseTo(
      onePassEnd + WAV_REPEAT_GAP_SECONDS,
      6,
    );
  });

  it('adds a silence lead-in before the first tone', () => {
    const none = buildWavSchedule('.', timing, {
      repeatCount: 1,
      leadIn: 'none',
      sampleRate: 44100,
    });
    const silence = buildWavSchedule('.', timing, {
      repeatCount: 1,
      leadIn: 'silence',
      sampleRate: 44100,
    });
    expect(silence.tones).toEqual([
      { start: WAV_LEAD_IN_SECONDS, duration: 0.1 },
    ]);
    expect(silence.durationSeconds).toBeCloseTo(
      none.durationSeconds + WAV_LEAD_IN_SECONDS,
      6,
    );
  });

  it('adds a short tone lead-in before the first Morse tone', () => {
    const schedule = buildWavSchedule('.', timing, {
      repeatCount: 1,
      leadIn: 'tone',
      sampleRate: 44100,
    });
    expect(schedule.tones).toEqual([
      { start: 0, duration: WAV_LEAD_IN_SECONDS },
      { start: WAV_LEAD_IN_SECONDS, duration: 0.1 },
    ]);
  });
});
