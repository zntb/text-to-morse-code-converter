/* eslint-disable @typescript-eslint/no-require-imports */
import {
  convertToMorse,
  convertToText,
  normalizeMorseInput,
  normalizeMorseText,
  buildMorse,
  getUnsupportedCharacters,
  getInvalidMorseTokens,
  parseMorseTokens,
  INVALID_MORSE_MARKER,
  tokenizeWord,
} from '@/lib/morse-conversion';
import { TEXT_TO_MORSE_MAP } from '@/morse-code-data';

describe('convertToMorse', () => {
  it('converts a single letter to Morse', () => {
    expect(convertToMorse('A')).toBe('.-');
    expect(convertToMorse('S')).toBe('...');
    expect(convertToMorse('E')).toBe('.');
    expect(convertToMorse('T')).toBe('-');
  });

  it('converts a word to Morse', () => {
    expect(convertToMorse('SOS')).toBe('... --- ...');
    expect(convertToMorse('HELLO')).toBe('.... . .-.. .-.. ---');
  });

  it('converts uppercase and lowercase the same', () => {
    expect(convertToMorse('sos')).toBe('... --- ...');
    expect(convertToMorse('Sos')).toBe('... --- ...');
  });

  it('handles numbers', () => {
    expect(convertToMorse('123')).toBe('.---- ..--- ...--');
    expect(convertToMorse('007')).toBe('----- ----- --...');
  });

  it('handles spaces between words (word gap)', () => {
    expect(convertToMorse('HELLO WORLD')).toBe(
      '.... . .-.. .-.. --- / .-- --- .-. .-.. -..',
    );
  });

  it('handles punctuation', () => {
    expect(convertToMorse('.')).toBe('.-.-.-');
    expect(convertToMorse('?')).toBe('..--..');
    expect(convertToMorse('!')).toBe('-.-.--');
  });

  it('converts unknown characters to ?', () => {
    expect(convertToMorse('~')).toBe('?');
    expect(convertToMorse('A~B')).toBe('.- ? -...');
  });

  it('handles empty string', () => {
    expect(convertToMorse('')).toBe('');
  });

  it('handles accented characters', () => {
    expect(convertToMorse('É')).toBe('..-..');
    expect(convertToMorse('Ñ')).toBe('--.--');
  });

  it('treats newlines and tabs as word gaps', () => {
    expect(convertToMorse('HELLO\nWORLD')).toBe(
      '.... . .-.. .-.. --- / .-- --- .-. .-.. -..',
    );
    expect(convertToMorse('A\tB')).toBe('.- / -...');
  });

  it('sends prosign tags as one Morse group', () => {
    expect(convertToMorse('DE <SK>')).toBe('-.. . / ...-.-');
    expect(convertToMorse('<ar>')).toBe('.-.-.');
    expect(convertToMorse('TU 73 <SK>')).toBe(
      '- ..- / --... ...-- / ...-.-',
    );
  });

  it('does not treat unknown tags as prosigns', () => {
    expect(convertToMorse('<XX>')).toBe('? -..- -..- ?');
  });
});

describe('tokenizeWord', () => {
  it('tokenizes a prosign tag with its start offset', () => {
    const tokens = tokenizeWord('CQ<SK>', 10);
    expect(tokens).toHaveLength(3);
    expect(tokens[2]).toMatchObject({
      text: '<SK>',
      start: 12,
      morse: '...-.-',
      unsupported: false,
    });
  });
});

describe('buildMorse', () => {
  it('maps every Morse position to a source text index', () => {
    const { morse, mapping } = buildMorse('A B');
    expect(morse).toBe('.- / -...');
    expect(mapping).toHaveLength(morse.length);
    // A is at index 0, B is at index 2
    expect(mapping[0]).toBe(0);
    expect(mapping[1]).toBe(0);
    expect(mapping[morse.length - 1]).toBe(2);
  });

  it('maps a prosign to its tag start index', () => {
    const { morse, mapping } = buildMorse('<SK>');
    expect(morse).toBe('...-.-');
    expect(new Set(mapping)).toEqual(new Set([0]));
  });
});

describe('getUnsupportedCharacters', () => {
  it('lists unique unsupported characters', () => {
    expect(getUnsupportedCharacters('A~B~')).toEqual(['~']);
    expect(getUnsupportedCharacters('a{b}')).toEqual(['{', '}']);
  });

  it('does not report supported text, whitespace, or prosign tags', () => {
    expect(getUnsupportedCharacters('CQ DE <SK>\n73')).toEqual([]);
  });
});

describe('convertToText', () => {
  it('prefers Latin letters when a code is shared with other scripts', () => {
    // '.-' is also Greek Alpha, Cyrillic A, Japanese ア, and Arabic أ.
    expect(convertToText('.-')).toBe('A');
    expect(convertToText('...')).toBe('S');
    expect(convertToText('---')).toBe('O');
    expect(convertToText('-.-.')).toBe('C');
  });

  it('decodes a known Latin Morse sequence to the map value', () => {
    expect(TEXT_TO_MORSE_MAP['.-']).toBe('A');
    expect(convertToText('.-')).toBe('A');
    expect(convertToText('...')).toBe('S');
    expect(convertToText('.')).toBe('E');
    expect(convertToText('-')).toBe('T');
  });

  it('decodes English words and numbers from Morse', () => {
    expect(convertToText('... --- ...')).toBe('SOS');
    expect(convertToText('.... . .-.. .-.. --- / .-- --- .-. .-.. -..')).toBe(
      'HELLO WORLD',
    );
    expect(convertToText('.---- ..--- ...--')).toBe('123');
  });

  it('decodes numbers from Morse', () => {
    expect(convertToText('.----')).toBe('1');
    expect(convertToText('..---')).toBe('2');
    expect(convertToText('...--')).toBe('3');
    expect(convertToText('....-')).toBe('4');
    expect(convertToText('.....')).toBe('5');
    expect(convertToText('-....')).toBe('6');
    expect(convertToText('--...')).toBe('7');
    // Note: '8' = '---..' is shared with Hungarian 'Ő' and Cyrillic 'Ő'.
    // So TEXT_TO_MORSE_MAP returns whichever entry was last in the map.
    // We test via the map instead of hardcoding.
    expect(convertToText('---..')).toBe(TEXT_TO_MORSE_MAP['---..']);
    expect(convertToText('----.')).toBe('9');
    expect(convertToText('-----')).toBe('0');
  });

  it('decodes a word built from numbers', () => {
    expect(convertToText('.---- ..--- ...--')).toBe('123');
  });

  it('handles word gaps (/)', () => {
    // Use numbers which have unique mappings
    const result = convertToText('.---- ..--- ...-- / ....- ..... -....');
    expect(result).toBe('123 456');
  });

  it('decodes punctuation', () => {
    expect(convertToText('.-.-.-')).toBe('.');
    expect(convertToText('--..--')).toBe(',');
    // Note: '?' = '..--..' is shared with Hungarian 'Ű'.
    // We test via the map instead of hardcoding.
    expect(convertToText('..--..')).toBe(TEXT_TO_MORSE_MAP['..--..']);
  });

  it('marks unknown Morse sequences without a bare question mark', () => {
    expect(convertToText('........')).toBe(INVALID_MORSE_MARKER);
    expect(convertToText('... ........ ---')).toBe('S[?]O');
    // A real question mark still decodes from its Morse code.
    expect(convertToText('..--..')).toBe(TEXT_TO_MORSE_MAP['..--..']);
  });

  it('handles empty string', () => {
    expect(convertToText('')).toBe('');
    expect(convertToText('   ')).toBe('');
  });

  it('treats multiple spaces and newlines as word gaps', () => {
    expect(convertToText('...   ---   ...')).toBe('S O S');
    expect(convertToText('...\n---')).toBe('S O');
    expect(convertToText('... ---')).toBe('SO');
  });

  it('decodes Unicode dots and dashes', () => {
    expect(convertToText('··· ——— ···')).toBe('SOS');
    expect(convertToText('••• ––– •••')).toBe('SOS');
    expect(convertToText('−∙−∙ ⋅−⋅ ⋅⋅⋅− ⋅⋅−⋅')).toBe('CRVF');
  });

  it('decodes the copied audio-symbol format with | gaps', () => {
    expect(convertToText('··· | ——— | ···')).toBe('SOS');
    expect(convertToText('··· | ——— | ··· | / | -...')).toBe('SOS B');
    expect(convertToText('.- | / | -...')).toBe('A B');
  });

  it('accepts word-gap slashes with or without spaces', () => {
    expect(convertToText('... --- .../-...')).toBe('SOS B');
    expect(convertToText('... --- ... / -...')).toBe('SOS B');
    expect(convertToText('... --- ... / ')).toBe('SOS');
  });
});

describe('parseMorseTokens', () => {
  it('marks word starts for multiple spaces, newlines, and slashes', () => {
    const tokens = parseMorseTokens('... ---  ... / -...');
    expect(tokens.map(token => token.code)).toEqual([
      '...',
      '---',
      '...',
      '-...',
    ]);
    expect(tokens.map(token => token.wordStart)).toEqual([
      false,
      false,
      true,
      true,
    ]);
    expect(tokens.map(token => token.character)).toEqual(['S', 'O', 'S', 'B']);
  });

  it('keeps | gaps as letter gaps even with spaces around them', () => {
    const tokens = parseMorseTokens('··· | ———');
    expect(tokens.map(token => token.code)).toEqual(['...', '---']);
    expect(tokens.every(token => !token.wordStart)).toBe(true);
  });
});

describe('getInvalidMorseTokens', () => {
  it('lists unique invalid codes in order', () => {
    expect(getInvalidMorseTokens('... ........ ... ........ ---')).toEqual([
      {
        code: '........',
        reversedCode: null,
        reversedCharacter: null,
      },
    ]);
    expect(getInvalidMorseTokens('... --- ...')).toEqual([]);
  });

  it('notes when the reversed code is valid', () => {
    const validCode = Object.keys(TEXT_TO_MORSE_MAP).find(code => {
      const reversed = code.split('').reverse().join('');
      return (
        code.length > 0 &&
        reversed !== code &&
        TEXT_TO_MORSE_MAP[reversed] === undefined
      );
    });
    expect(validCode).toBeDefined();
    if (!validCode) return;

    const reversedCode = validCode.split('').reverse().join('');
    const invalid = getInvalidMorseTokens(reversedCode);
    expect(invalid).toHaveLength(1);
    expect(invalid[0]).toEqual({
      code: reversedCode,
      reversedCode: validCode,
      reversedCharacter: TEXT_TO_MORSE_MAP[validCode],
    });
  });
});

describe('normalizeMorseText', () => {
  it('converts Unicode dot and dash forms to ASCII', () => {
    expect(normalizeMorseText('· • ∙ ⋅ – — − ‐ ‑ ‒ ― －')).toBe(
      '. . . . - - - - - - - -',
    );
  });

  it('replaces | gaps, collapses spaces, and trims', () => {
    expect(normalizeMorseText('  ···   |   ———  ')).toBe('... ---');
    expect(normalizeMorseText('\n\t.-\t')).toBe('.-');
    expect(normalizeMorseText('')).toBe('');
  });
});

describe('normalizeMorseInput', () => {
  it('converts Unicode dot and dash forms to ASCII', () => {
    expect(normalizeMorseInput('··· ——— ···')).toBe('... --- ...');
    expect(normalizeMorseInput('••• –––')).toBe('... ---');
  });

  it('turns multiple spaces and newlines into word gaps and trims leading spaces', () => {
    expect(normalizeMorseInput('   ...    ---   ...')).toBe(
      '... / --- / ...',
    );
    expect(normalizeMorseInput('...\n---')).toBe('... / ---');
    expect(normalizeMorseInput('\n\t...\t--')).toBe('... --');
  });

  it('turns | gaps into spaces and spaces around / word gaps', () => {
    expect(normalizeMorseInput('··· | ———')).toBe('... ---');
    expect(normalizeMorseInput('... --- .../-...')).toBe('... --- ... / -...');
    expect(normalizeMorseInput('.../ -...')).toBe('... / -...');
    expect(normalizeMorseInput('...   /   -...')).toBe('... / -...');
  });

  it('keeps one trailing space so the next group can be typed', () => {
    expect(normalizeMorseInput('... ')).toBe('... ');
    expect(normalizeMorseInput('...   ')).toBe('... / ');
    expect(normalizeMorseInput('... / ')).toBe('... / ');
    expect(normalizeMorseInput('   ')).toBe('');
    expect(normalizeMorseInput('')).toBe('');
  });
});

describe('Roundtrip: text → morse → text', () => {
  // Most numbers have unique Morse codes (0-7, 9 have unique codes; 8 is shared)
  it('roundtrips number sequences correctly', () => {
    expect(convertToText(convertToMorse('1234567'))).toBe('1234567');
    expect(convertToText(convertToMorse('90'))).toBe('90');
    expect(convertToText(convertToMorse('404'))).toBe('404');
    expect(convertToText(convertToMorse('007'))).toBe('007');
  });

  it('roundtrips unique punctuation', () => {
    expect(convertToText(convertToMorse('.'))).toBe('.');
    expect(convertToText(convertToMorse(','))).toBe(',');
    expect(convertToText(convertToMorse('!'))).toBe('!');
  });
});

describe('Bidirectional map integrity', () => {
  it('every MORSE_CODE_MAP entry has a corresponding TEXT_TO_MORSE_MAP entry', () => {
    const { MORSE_CODE_MAP } = require('@/morse-code-data');

    for (const [char, morse] of Object.entries(MORSE_CODE_MAP)) {
      // Skip space which maps to '/' as a special case
      if (char === ' ') continue;
      const morseStr = morse as string;
      expect(TEXT_TO_MORSE_MAP[morseStr]).toBeDefined();
    }
  });

  it('TEXT_TO_MORSE_MAP has valid keys (dots/dashes or slash for space)', () => {
    for (const [code] of Object.entries(TEXT_TO_MORSE_MAP)) {
      // Keys should be dots/dashes, with '/' representing a space
      expect(code).toMatch(/^[.\/-]+$/);
    }
  });

  it('every TEXT_TO_MORSE_MAP entry has a corresponding MORSE_CODE_MAP entry', () => {
    const { MORSE_CODE_MAP } = require('@/morse-code-data');
    const morseValues = new Set(Object.values(MORSE_CODE_MAP) as string[]);

    for (const [code] of Object.entries(TEXT_TO_MORSE_MAP)) {
      // '/' is the space word separator, not a real Morse code
      if (code === '/') continue;
      expect(morseValues.has(code)).toBe(true);
    }
  });
});
