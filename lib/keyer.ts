import { TEXT_TO_MORSE_MAP } from '@/morse-code-data';

export type KeyerInputMode = 'straight' | 'paddles';
export type IambicMode = 'A' | 'B';
export type KeyerElement = 'dit' | 'dah';
export type KeyerGapKind = 'none' | 'element' | 'letter' | 'word';

export const KEYER_WPM_MIN = 5;
export const KEYER_WPM_MAX = 30;
export const KEYER_DEFAULT_WPM = 15;
/** Allowed timing error in percent of the ideal duration. */
export const KEYER_TOLERANCE_PERCENT = 35;
/** Small absolute allowance for browser timer jitter. */
export const KEYER_TIMER_JITTER_MS = 15;
/** A gap below this many dot units is inside a character. */
export const KEYER_LETTER_GAP_THRESHOLD_FACTOR = 2;
/** A gap at or above this many dot units is a word gap. */
export const KEYER_WORD_GAP_THRESHOLD_FACTOR = 5;

export interface KeyerTiming {
  /** Dot length in milliseconds. */
  unitMs: number;
  ditMs: number;
  dahMs: number;
  elementGapMs: number;
  letterGapMs: number;
  wordGapMs: number;
}

export interface KeyerElementScore {
  element: KeyerElement;
  durationMs: number;
  idealMs: number;
  errorPercent: number;
  ok: boolean;
}

export interface KeyerGapScore {
  kind: KeyerGapKind;
  durationMs: number;
  idealMs: number;
  errorPercent: number;
  ok: boolean;
}

export interface KeyerScore {
  score: number;
  elementAccuracy: number;
  gapAccuracy: number;
  okCount: number;
  totalCount: number;
}

export interface PaddleState {
  pressed: { dit: boolean; dah: boolean };
  latched: { dit: boolean; dah: boolean };
  last: KeyerElement | null;
  squeezedDuringElement: boolean;
  extraSent: boolean;
  mode: IambicMode;
}

export interface PaddleDecision {
  element: KeyerElement | null;
  latched: { dit: boolean; dah: boolean };
  extraSent: boolean;
}

/** Keep the keyer speed inside the supported range. */
export function clampKeyerWpm(wpm: number): number {
  if (!Number.isFinite(wpm)) return KEYER_DEFAULT_WPM;
  return Math.min(Math.max(wpm, KEYER_WPM_MIN), KEYER_WPM_MAX);
}

/** Timing values in milliseconds for a sending speed. */
export function getKeyerTiming(wpm: number): KeyerTiming {
  const unitMs = 1200 / clampKeyerWpm(wpm);
  return {
    unitMs,
    ditMs: unitMs,
    dahMs: unitMs * 3,
    elementGapMs: unitMs,
    letterGapMs: unitMs * 3,
    wordGapMs: unitMs * 7,
  };
}

function isWithinTolerance(durationMs: number, idealMs: number): boolean {
  const errorMs = Math.abs(durationMs - idealMs);
  return (
    errorMs / idealMs <= KEYER_TOLERANCE_PERCENT / 100 ||
    errorMs <= KEYER_TIMER_JITTER_MS
  );
}

/** Classify a straight-key press as a dit or a dah. */
export function classifyKeyerElement(
  durationMs: number,
  wpm: number,
): KeyerElement {
  const { unitMs } = getKeyerTiming(wpm);
  return durationMs < unitMs * 2 ? 'dit' : 'dah';
}

/**
 * Compare an element duration with the ideal dit or dah duration.
 * For paddle sending, pass the expected element type. For straight-key
 * sending, leave it out so the duration chooses the element type.
 */
export function evaluateKeyerElement(
  durationMs: number,
  wpm: number,
  expected?: KeyerElement,
): KeyerElementScore {
  const { unitMs } = getKeyerTiming(wpm);
  const element = expected ?? classifyKeyerElement(durationMs, wpm);
  const idealMs = unitMs * (element === 'dit' ? 1 : 3);
  const errorPercent = Math.round(
    (Math.abs(durationMs - idealMs) / idealMs) * 100,
  );
  return {
    element,
    durationMs,
    idealMs,
    errorPercent,
    ok: isWithinTolerance(durationMs, idealMs),
  };
}

/** Classify the silence between two strokes. */
export function classifyKeyerGap(
  durationMs: number,
  wpm: number,
): KeyerGapKind {
  if (!Number.isFinite(durationMs) || durationMs <= 0) return 'none';
  const { unitMs } = getKeyerTiming(wpm);
  const factor = durationMs / unitMs;
  if (factor < KEYER_LETTER_GAP_THRESHOLD_FACTOR) return 'element';
  if (factor < KEYER_WORD_GAP_THRESHOLD_FACTOR) return 'letter';
  return 'word';
}

/** Compare a gap with the ideal element, letter, or word gap. */
export function evaluateKeyerGap(
  durationMs: number,
  wpm: number,
): KeyerGapScore {
  const kind = classifyKeyerGap(durationMs, wpm);
  if (kind === 'none') {
    return {
      kind,
      durationMs: 0,
      idealMs: 0,
      errorPercent: 0,
      ok: true,
    };
  }
  const { unitMs } = getKeyerTiming(wpm);
  const idealMs =
    kind === 'element'
      ? unitMs
      : kind === 'letter'
      ? unitMs * 3
      : unitMs * 7;
  const errorPercent = Math.round(
    (Math.abs(durationMs - idealMs) / idealMs) * 100,
  );
  return {
    kind,
    durationMs,
    idealMs,
    errorPercent,
    ok: isWithinTolerance(durationMs, idealMs),
  };
}

/** Decode a Morse code string such as ".-" to one character. */
export function decodeKeyerCode(code: string): string {
  if (!code) return '';
  return TEXT_TO_MORSE_MAP[code] ?? '?';
}

/** Convert sent elements to a Morse code string. */
export function elementsToMorse(elements: KeyerElement[]): string {
  return elements
    .map(element => (element === 'dit' ? '.' : '-'))
    .join('');
}

/**
 * Score all timing checks. The score is the share of elements and gaps
 * that are within the timing tolerance.
 */
export function getKeyerScore(
  elements: KeyerElementScore[],
  gaps: KeyerGapScore[],
): KeyerScore {
  const elementOk = elements.filter(item => item.ok).length;
  const gapOk = gaps.filter(item => item.ok).length;
  const totalCount = elements.length + gaps.length;
  const okCount = elementOk + gapOk;
  return {
    score: totalCount === 0 ? 0 : Math.round((okCount / totalCount) * 100),
    elementAccuracy:
      elements.length === 0
        ? 0
        : Math.round((elementOk / elements.length) * 100),
    gapAccuracy:
      gaps.length === 0 ? 0 : Math.round((gapOk / gaps.length) * 100),
    okCount,
    totalCount,
  };
}

/** Map a keyboard key to a paddle. */
export function getPaddleForKey(key: string): KeyerElement | null {
  switch (key.toLowerCase()) {
    case 'z':
    case 'arrowleft':
      return 'dit';
    case 'x':
    case 'arrowright':
      return 'dah';
    default:
      return null;
  }
}

/**
 * Choose the next element for the iambic paddle keyer.
 *
 * - Both paddles: alternate dits and dahs.
 * - One paddle: repeat that element.
 * - Memory latches: send a tapped element after the current element.
 * - Both paddles released during an element:
 *   - Mode A stops after the current element.
 *   - Mode B sends one extra element (the opposite of the last element).
 */
export function chooseNextPaddleElement(state: PaddleState): PaddleDecision {
  const { pressed, latched, last, squeezedDuringElement, extraSent, mode } =
    state;
  const effectiveDit = pressed.dit || latched.dit;
  const effectiveDah = pressed.dah || latched.dah;
  const nextLatched = { ...latched };

  if (effectiveDit && effectiveDah) {
    const element: KeyerElement = last === 'dit' ? 'dah' : 'dit';
    if (element === 'dit') {
      nextLatched.dit = false;
    } else {
      nextLatched.dah = false;
    }
    return { element, latched: nextLatched, extraSent: false };
  }

  if (effectiveDit) {
    nextLatched.dit = false;
    return { element: 'dit', latched: nextLatched, extraSent: false };
  }

  if (effectiveDah) {
    nextLatched.dah = false;
    return { element: 'dah', latched: nextLatched, extraSent: false };
  }

  if (squeezedDuringElement && mode === 'B' && last && !extraSent) {
    return {
      element: last === 'dit' ? 'dah' : 'dit',
      latched: nextLatched,
      extraSent: true,
    };
  }

  return { element: null, latched: nextLatched, extraSent: false };
}
