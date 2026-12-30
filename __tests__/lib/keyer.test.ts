import {
  chooseNextPaddleElement,
  clampKeyerWpm,
  classifyKeyerElement,
  classifyKeyerGap,
  decodeKeyerCode,
  elementsToMorse,
  evaluateKeyerElement,
  evaluateKeyerGap,
  getKeyerScore,
  getKeyerTiming,
  getPaddleForKey,
  KEYER_DEFAULT_WPM,
  KEYER_WPM_MAX,
  KEYER_WPM_MIN,
  type KeyerElementScore,
  type KeyerGapScore,
  type PaddleState,
} from '@/lib/keyer';

const idle = { dit: false, dah: false };
const onlyDit = { dit: true, dah: false };
const onlyDah = { dit: false, dah: true };
const both = { dit: true, dah: true };

function paddleState(overrides: Partial<PaddleState> = {}): PaddleState {
  return {
    pressed: idle,
    latched: idle,
    last: null,
    squeezedDuringElement: false,
    extraSent: false,
    mode: 'B',
    ...overrides,
  };
}

describe('clampKeyerWpm', () => {
  it('keeps the speed in the supported range', () => {
    expect(clampKeyerWpm(1)).toBe(KEYER_WPM_MIN);
    expect(clampKeyerWpm(100)).toBe(KEYER_WPM_MAX);
    expect(clampKeyerWpm(20)).toBe(20);
    expect(clampKeyerWpm(Number.NaN)).toBe(KEYER_DEFAULT_WPM);
  });
});

describe('getKeyerTiming', () => {
  it('calculates element and gap lengths in milliseconds', () => {
    const timing = getKeyerTiming(20);
    expect(timing.unitMs).toBe(60);
    expect(timing.ditMs).toBe(60);
    expect(timing.dahMs).toBe(180);
    expect(timing.elementGapMs).toBe(60);
    expect(timing.letterGapMs).toBe(180);
    expect(timing.wordGapMs).toBe(420);
  });
});

describe('classifyKeyerElement', () => {
  it('uses a two-unit threshold for straight-key presses', () => {
    expect(classifyKeyerElement(50, 20)).toBe('dit');
    expect(classifyKeyerElement(120, 20)).toBe('dah');
  });
});

describe('evaluateKeyerElement', () => {
  it('accepts an ideal dit and an ideal dah', () => {
    const dit = evaluateKeyerElement(60, 20, 'dit');
    expect(dit).toMatchObject({
      element: 'dit',
      idealMs: 60,
      errorPercent: 0,
      ok: true,
    });

    const dah = evaluateKeyerElement(180, 20, 'dah');
    expect(dah).toMatchObject({
      element: 'dah',
      idealMs: 180,
      errorPercent: 0,
      ok: true,
    });
  });

  it('classifies straight-key timing when no element is given', () => {
    expect(evaluateKeyerElement(60, 20).element).toBe('dit');
    expect(evaluateKeyerElement(180, 20).element).toBe('dah');
  });

  it('accepts small timer jitter and rejects big timing errors', () => {
    expect(evaluateKeyerElement(72, 20, 'dit').ok).toBe(true);
    expect(evaluateKeyerElement(150, 20, 'dit').ok).toBe(false);
    expect(evaluateKeyerElement(150, 20, 'dit').errorPercent).toBe(150);
  });
});

describe('classifyKeyerGap and evaluateKeyerGap', () => {
  it('classifies element, letter, and word gaps', () => {
    expect(classifyKeyerGap(0, 20)).toBe('none');
    expect(classifyKeyerGap(Number.NaN, 20)).toBe('none');
    expect(classifyKeyerGap(60, 20)).toBe('element');
    expect(classifyKeyerGap(119, 20)).toBe('element');
    expect(classifyKeyerGap(180, 20)).toBe('letter');
    expect(classifyKeyerGap(299, 20)).toBe('letter');
    expect(classifyKeyerGap(420, 20)).toBe('word');
  });

  it('scores gaps against their ideal duration', () => {
    expect(evaluateKeyerGap(60, 20)).toMatchObject({
      kind: 'element',
      idealMs: 60,
      ok: true,
    });
    expect(evaluateKeyerGap(180, 20)).toMatchObject({
      kind: 'letter',
      idealMs: 180,
      ok: true,
    });
    expect(evaluateKeyerGap(420, 20)).toMatchObject({
      kind: 'word',
      idealMs: 420,
      ok: true,
    });
    expect(evaluateKeyerGap(130, 20)).toMatchObject({
      kind: 'letter',
      idealMs: 180,
      ok: true,
      errorPercent: 28,
    });
    expect(evaluateKeyerGap(280, 20)).toMatchObject({
      kind: 'letter',
      idealMs: 180,
      ok: false,
      errorPercent: 56,
    });
    expect(evaluateKeyerGap(0, 20)).toEqual({
      kind: 'none',
      durationMs: 0,
      idealMs: 0,
      errorPercent: 0,
      ok: true,
    });
  });

  it('rejects a gap with a large timing error', () => {
    // 100 ms is an element gap, but the ideal element gap is 60 ms at 20 WPM.
    const result = evaluateKeyerGap(100, 20);
    expect(result.kind).toBe('element');
    expect(result.ok).toBe(false);
    expect(result.errorPercent).toBe(67);
  });
});

describe('decodeKeyerCode and elementsToMorse', () => {
  it('converts elements to Morse and back to characters', () => {
    expect(elementsToMorse(['dit', 'dah'])).toBe('.-');
    expect(decodeKeyerCode('.-')).toBe('A');
    expect(decodeKeyerCode('...')).toBe('S');
    expect(decodeKeyerCode('....')).toBe('H');
    expect(decodeKeyerCode('')).toBe('');
    expect(decodeKeyerCode('.........-')).toBe('?');
  });
});

describe('getKeyerScore', () => {
  it('returns zero values when nothing was sent', () => {
    expect(getKeyerScore([], [])).toEqual({
      score: 0,
      elementAccuracy: 0,
      gapAccuracy: 0,
      okCount: 0,
      totalCount: 0,
    });
  });

  it('scores elements and gaps together', () => {
    const elements = [
      { ok: true },
      { ok: false },
      { ok: true },
    ] as KeyerElementScore[];
    const gaps = [{ ok: true }, { ok: true }, { ok: true }] as KeyerGapScore[];
    expect(getKeyerScore(elements, gaps)).toEqual({
      score: 83,
      elementAccuracy: 67,
      gapAccuracy: 100,
      okCount: 5,
      totalCount: 6,
    });
  });

  it('reports gap accuracy with no gaps', () => {
    const elements = [{ ok: true }] as KeyerElementScore[];
    expect(getKeyerScore(elements, [])).toEqual({
      score: 100,
      elementAccuracy: 100,
      gapAccuracy: 0,
      okCount: 1,
      totalCount: 1,
    });
  });
});

describe('getPaddleForKey', () => {
  it('maps Z and the left arrow to dit, X and the right arrow to dah', () => {
    expect(getPaddleForKey('z')).toBe('dit');
    expect(getPaddleForKey('Z')).toBe('dit');
    expect(getPaddleForKey('ArrowLeft')).toBe('dit');
    expect(getPaddleForKey('x')).toBe('dah');
    expect(getPaddleForKey('X')).toBe('dah');
    expect(getPaddleForKey('ArrowRight')).toBe('dah');
    expect(getPaddleForKey(' ')).toBeNull();
  });
});

describe('chooseNextPaddleElement', () => {
  it('starts with dit when both paddles are pressed together', () => {
    const result = chooseNextPaddleElement(
      paddleState({ pressed: both, last: null }),
    );
    expect(result.element).toBe('dit');
  });

  it('alternates when both paddles are held', () => {
    expect(
      chooseNextPaddleElement(paddleState({ pressed: both, last: 'dit' }))
        .element,
    ).toBe('dah');
    expect(
      chooseNextPaddleElement(paddleState({ pressed: both, last: 'dah' }))
        .element,
    ).toBe('dit');
  });

  it('repeats the remaining paddle after one is released', () => {
    expect(
      chooseNextPaddleElement(paddleState({ pressed: onlyDah, last: 'dit' }))
        .element,
    ).toBe('dah');
    expect(
      chooseNextPaddleElement(paddleState({ pressed: onlyDit, last: 'dah' }))
        .element,
    ).toBe('dit');
  });

  it('uses latched taps when memory is on and clears the latch', () => {
    const result = chooseNextPaddleElement(
      paddleState({ latched: onlyDah, last: 'dit' }),
    );
    expect(result.element).toBe('dah');
    expect(result.latched).toEqual(idle);

    const bothLatched = chooseNextPaddleElement(
      paddleState({ latched: both, last: 'dit' }),
    );
    expect(bothLatched.element).toBe('dah');
    expect(bothLatched.latched).toEqual(onlyDit);
  });

  it('stops in mode A when both paddles are released', () => {
    expect(
      chooseNextPaddleElement(
        paddleState({
          last: 'dit',
          squeezedDuringElement: true,
          mode: 'A',
        }),
      ).element,
    ).toBeNull();
  });

  it('sends one extra element in mode B after a squeeze', () => {
    const extra = chooseNextPaddleElement(
      paddleState({
        last: 'dit',
        squeezedDuringElement: true,
        mode: 'B',
      }),
    );
    expect(extra.element).toBe('dah');
    expect(extra.extraSent).toBe(true);

    const afterExtra = chooseNextPaddleElement(
      paddleState({
        last: 'dah',
        squeezedDuringElement: false,
        extraSent: true,
        mode: 'B',
      }),
    );
    expect(afterExtra.element).toBeNull();
  });

  it('sends nothing when no paddle is pressed or latched', () => {
    expect(
      chooseNextPaddleElement(paddleState({ last: 'dit' })).element,
    ).toBeNull();
  });
});
