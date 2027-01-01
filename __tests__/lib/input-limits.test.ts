import {
  MORSE_INPUT_MAX_LENGTH,
  TEXT_INPUT_MAX_LENGTH,
  clampInputLength,
  clampMorseInput,
  clampTextInput,
  getInputLimitMessage,
} from '@/lib/input-limits';

describe('input limits', () => {
  it('uses clear limits for text and Morse input', () => {
    expect(TEXT_INPUT_MAX_LENGTH).toBe(500);
    expect(MORSE_INPUT_MAX_LENGTH).toBe(2000);
  });

  it('leaves short text unchanged', () => {
    expect(clampInputLength('SOS', 5)).toEqual({
      text: 'SOS',
      truncated: false,
      removed: 0,
    });
  });

  it('cuts text past the limit and reports the removed count', () => {
    expect(clampInputLength('ABCDEFGH', 5)).toEqual({
      text: 'ABCDE',
      truncated: true,
      removed: 3,
    });
  });

  it('clamps with the shared text and Morse limits', () => {
    expect(clampTextInput('A'.repeat(510)).text).toHaveLength(
      TEXT_INPUT_MAX_LENGTH,
    );
    expect(clampTextInput('A'.repeat(510)).removed).toBe(10);
    expect(clampMorseInput('.'.repeat(2010)).text).toHaveLength(
      MORSE_INPUT_MAX_LENGTH,
    );
  });

  it('handles zero and invalid limits safely', () => {
    expect(clampInputLength('ABC', 0)).toEqual({
      text: '',
      truncated: true,
      removed: 3,
    });
    expect(clampInputLength('ABC', Number.NaN).text).toBe('');
  });

  it('gives a clear limit message', () => {
    expect(getInputLimitMessage(500, 'Text')).toBe(
      'Text is limited to 500 characters. Extra characters are removed.',
    );
    expect(getInputLimitMessage(2000, 'Morse input')).toContain('2000');
  });
});
