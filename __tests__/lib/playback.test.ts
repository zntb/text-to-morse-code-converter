import { findMorseStartIndex, getSeekPosition } from '@/lib/playback';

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
