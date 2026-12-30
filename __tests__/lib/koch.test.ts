import {
  clampKochCount,
  getKochCharacters,
  getNextKochCharacter,
  isKochMasteryReached,
  KOCH_LETTERS,
  KOCH_MASTERY_MIN_ANSWERS,
  KOCH_ORDER,
  KOCH_PUNCTUATION,
  KOCH_START_COUNT,
} from '@/lib/koch';

describe('Koch order', () => {
  it('starts with the standard Koch letter sequence', () => {
    expect(KOCH_LETTERS.join('')).toBe('KMRSUAPTLOWINJEFGHZDBXCVYQ');
    expect(KOCH_ORDER[0]).toBe('K');
    expect(KOCH_ORDER[1]).toBe('M');
    expect(KOCH_ORDER[2]).toBe('R');
  });

  it('includes all 26 letters, numbers, and punctuation', () => {
    const letters = KOCH_ORDER.filter(char => /[A-Z]/.test(char));
    expect(letters).toHaveLength(26);
    expect(KOCH_ORDER).toEqual(
      expect.arrayContaining('0123456789'.split('')),
    );
    expect(KOCH_ORDER).toEqual(expect.arrayContaining(KOCH_PUNCTUATION));
  });

  it('has no duplicate characters', () => {
    expect(new Set(KOCH_ORDER).size).toBe(KOCH_ORDER.length);
  });
});

describe('clampKochCount', () => {
  it('keeps the count inside the allowed range', () => {
    expect(clampKochCount(5)).toBe(5);
    expect(clampKochCount(0)).toBe(KOCH_START_COUNT);
    expect(clampKochCount(-1)).toBe(KOCH_START_COUNT);
    expect(clampKochCount(1000)).toBe(KOCH_ORDER.length);
  });

  it('handles fractions, strings, and invalid values', () => {
    expect(clampKochCount(3.9)).toBe(3);
    expect(clampKochCount('4')).toBe(4);
    expect(clampKochCount('bad')).toBe(KOCH_START_COUNT);
    expect(clampKochCount(NaN)).toBe(KOCH_START_COUNT);
    expect(clampKochCount(null)).toBe(KOCH_START_COUNT);
  });
});

describe('getKochCharacters and getNextKochCharacter', () => {
  it('returns the unlocked characters in order', () => {
    expect(getKochCharacters(2)).toEqual(['K', 'M']);
    expect(getKochCharacters(4)).toEqual(['K', 'M', 'R', 'S']);
  });

  it('returns the next character or null at the end', () => {
    expect(getNextKochCharacter(2)).toBe('R');
    expect(getNextKochCharacter(4)).toBe('U');
    expect(getNextKochCharacter(KOCH_ORDER.length)).toBeNull();
  });
});

describe('isKochMasteryReached', () => {
  it('needs at least ten answers and 80 percent accuracy', () => {
    expect(KOCH_MASTERY_MIN_ANSWERS).toBe(10);
    expect(isKochMasteryReached(8, 10)).toBe(true);
    expect(isKochMasteryReached(9, 10)).toBe(true);
    expect(isKochMasteryReached(7, 10)).toBe(false);
    expect(isKochMasteryReached(9, 9)).toBe(false);
    expect(isKochMasteryReached(16, 20)).toBe(true);
    expect(isKochMasteryReached(15, 20)).toBe(false);
  });

  it('rejects invalid values', () => {
    expect(isKochMasteryReached(-1, 10)).toBe(false);
    expect(isKochMasteryReached(11, 10)).toBe(false);
    expect(isKochMasteryReached(NaN, 10)).toBe(false);
    expect(isKochMasteryReached(8, Infinity)).toBe(false);
  });
});
