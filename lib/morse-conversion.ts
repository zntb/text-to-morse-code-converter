import { MORSE_CODE_MAP, PROSIGN_MAP, TEXT_TO_MORSE_MAP } from '@/morse-code-data';

/** Marker used in Morse output for a character that cannot be sent. */
export const UNSUPPORTED_CHAR = '?';

/** Marker used in decoded text for a Morse code with no character. */
export const INVALID_MORSE_MARKER = '[?]';

/** Matches a prosign tag such as <AR> or <SK> at the start of a string. */
const PROSIGN_TAG_PATTERN = /^<([A-Z]+)>/;

export interface MorseToken {
  /** Text form of the token, e.g. "A" or "<AR>". */
  text: string;
  /** Start index of the token in the source text. */
  start: number;
  /** Morse group for this token. */
  morse: string;
  /** True when the character has no Morse mapping. */
  unsupported: boolean;
}

/**
 * Split one word into tokens. A prosign tag like "<AR>" is one token.
 * Unsupported characters are marked with UNSUPPORTED_CHAR.
 */
export function tokenizeWord(word: string, offset = 0): MorseToken[] {
  const tokens: MorseToken[] = [];
  const upper = word.toUpperCase();
  let index = 0;

  while (index < upper.length) {
    const tagMatch = PROSIGN_TAG_PATTERN.exec(upper.slice(index));
    const prosignName = tagMatch?.[1];
    if (tagMatch && prosignName && PROSIGN_MAP[prosignName]) {
      tokens.push({
        text: tagMatch[0],
        start: offset + index,
        morse: PROSIGN_MAP[prosignName],
        unsupported: false,
      });
      index += tagMatch[0].length;
      continue;
    }

    const char = upper[index];
    const morse = MORSE_CODE_MAP[char];
    tokens.push({
      text: char,
      start: offset + index,
      morse: morse ?? UNSUPPORTED_CHAR,
      unsupported: morse === undefined,
    });
    index += 1;
  }

  return tokens;
}

/**
 * Build Morse code and an index map from each Morse position to its source character.
 * Prosign tags such as "<AR>" are sent as one character (no inner letter gap).
 * Any whitespace separates words.
 */
export function buildMorse(text: string): {
  morse: string;
  mapping: number[];
} {
  let morse = '';
  const mapping: number[] = [];

  const append = (chars: string, sourceIndex: number) => {
    for (let i = 0; i < chars.length; i++) {
      morse += chars[i];
      mapping.push(sourceIndex);
    }
  };

  const wordPattern = /\S+/g;
  let match: RegExpExecArray | null;
  let firstWord = true;

  while ((match = wordPattern.exec(text)) !== null) {
    if (!firstWord) {
      const previousIndex = mapping.length > 0 ? mapping[mapping.length - 1] : 0;
      append(' / ', previousIndex);
    }
    firstWord = false;

    const tokens = tokenizeWord(match[0], match.index);
    tokens.forEach((token, tokenIndex) => {
      if (tokenIndex > 0) {
        append(' ', token.start);
      }
      append(token.morse, token.start);
    });
  }

  return { morse, mapping };
}

/**
 * Convert text to Morse code.
 * Each character is mapped to its Morse representation, separated by spaces.
 * Prosigns can be written as tags such as "<SK>".
 */
export function convertToMorse(text: string): string {
  return buildMorse(text).morse;
}

/**
 * List the characters in the text that cannot be sent as Morse.
 * Prosign tags and whitespace are not reported.
 */
export function getUnsupportedCharacters(text: string): string[] {
  const unsupported = new Set<string>();
  const wordPattern = /\S+/g;
  let match: RegExpExecArray | null;

  while ((match = wordPattern.exec(text)) !== null) {
    for (const token of tokenizeWord(match[0], match.index)) {
      if (token.unsupported) {
        unsupported.add(token.text);
      }
    }
  }

  return Array.from(unsupported);
}

/** Convert Unicode dot/dash forms and copied-audio "|" gaps to ASCII. */
function normalizeMorseSymbols(morse: string): string {
  return morse
    .replace(/[·•∙⋅．]/g, '.')
    .replace(/[–—−‐‑‒―－]/g, '-')
    .replace(/\s*\|\s*/g, ' ');
}

/**
 * Normalize Morse text before decoding.
 *
 * Accepts ASCII dots (.) and dashes (-), Unicode dots (·, •, ∙, ⋅) and
 * dashes (–, —, −, and other dash forms), and "|" letter gaps from the
 * copied audio-symbol format. Extra whitespace is collapsed to one space.
 */
export function normalizeMorseText(morse: string): string {
  return normalizeMorseSymbols(morse).replace(/\s+/g, ' ').trim();
}

/**
 * Normalize Morse text while the user types.
 * Converts Unicode dots and dashes to ASCII, turns "|" gaps into spaces,
 * turns two or more spaces (or a newline) into a "/" word gap, puts spaces
 * around "/" word gaps, and collapses extra spaces. One trailing space is
 * kept so the user can start the next group.
 */
export function normalizeMorseInput(morse: string): string {
  const hasTrailingSpace = /\s$/.test(morse);
  const normalized = normalizeMorseSymbols(morse)
    .replace(/\r\n|\r|\n/g, '  ')
    .replace(/\t/g, ' ')
    .replace(/^\s+/, '')
    .replace(/\s*\/\s*/g, ' / ')
    .replace(/ {2,}/g, ' / ')
    .replace(/ +/g, ' ')
    .trim();
  if (!normalized) return '';
  return hasTrailingSpace ? `${normalized} ` : normalized;
}

export interface MorseDecodeToken {
  /** Morse code group, for example "..." or "........". */
  code: string;
  /** Decoded character, or null when the code has no mapping. */
  character: string | null;
  /** True when the code has no character mapping. */
  invalid: boolean;
  /** True when this token starts a new word. */
  wordStart: boolean;
}

export interface InvalidMorseToken {
  /** The invalid Morse code group. */
  code: string;
  /** Reversed code when it is a valid code, otherwise null. */
  reversedCode: string | null;
  /** Character for the reversed code, otherwise null. */
  reversedCharacter: string | null;
}

/**
 * Split Morse input into tokens and decode each one.
 * Single spaces and "|" are letter gaps; two or more spaces, newlines, and
 * "/" are word gaps.
 */
export function parseMorseTokens(morse: string): MorseDecodeToken[] {
  const source = normalizeMorseSymbols(morse);
  const tokens: MorseDecodeToken[] = [];
  let code = '';
  let pendingGap: 'none' | 'letter' | 'word' = 'none';
  let nextWordStart = false;

  const commit = () => {
    if (!code) return;
    const character = TEXT_TO_MORSE_MAP[code];
    tokens.push({
      code,
      character: character ?? null,
      invalid: character === undefined,
      wordStart: nextWordStart && tokens.length > 0,
    });
    code = '';
    nextWordStart = false;
  };

  for (let i = 0; i < source.length; i++) {
    const ch = source[i];
    if (ch === '.' || ch === '-') {
      if (!code) {
        nextWordStart = pendingGap === 'word';
        pendingGap = 'none';
      }
      code += ch;
    } else if (ch === '/') {
      commit();
      pendingGap = 'word';
    } else if (/\s/.test(ch)) {
      let end = i;
      let hasNewline = false;
      while (end < source.length && /\s/.test(source[end])) {
        if (source[end] === '\n' || source[end] === '\r') hasNewline = true;
        end++;
      }
      const runLength = end - i;
      commit();
      if (runLength >= 2 || hasNewline) {
        pendingGap = 'word';
      } else if (pendingGap !== 'word') {
        pendingGap = 'letter';
      }
      i = end - 1;
    }
  }

  commit();
  return tokens;
}

/** List invalid Morse codes and note if the reversed code is valid. */
export function getInvalidMorseTokens(morse: string): InvalidMorseToken[] {
  const seen = new Set<string>();
  const invalid: InvalidMorseToken[] = [];

  for (const token of parseMorseTokens(morse)) {
    if (!token.invalid || seen.has(token.code)) continue;
    seen.add(token.code);

    const reversedCode = token.code.split('').reverse().join('');
    const reversedCharacter =
      reversedCode !== token.code
        ? TEXT_TO_MORSE_MAP[reversedCode] ?? null
        : null;

    invalid.push({
      code: token.code,
      reversedCode: reversedCharacter ? reversedCode : null,
      reversedCharacter,
    });
  }

  return invalid;
}

/**
 * Convert Morse code back to text.
 * Accepts ASCII or Unicode dots and dashes separated by spaces, "|" letter
 * gaps from the copied audio-symbol format, "/" word gaps with or without
 * spaces, and two or more spaces (or newlines) as word gaps. Unknown codes
 * display INVALID_MORSE_MARKER instead of a bare question mark.
 */
export function convertToText(morse: string): string {
  const tokens = parseMorseTokens(morse);
  if (tokens.length === 0) return '';

  return tokens
    .map((token, index) => {
      const prefix = token.wordStart && index > 0 ? ' ' : '';
      return `${prefix}${token.invalid ? INVALID_MORSE_MARKER : token.character}`;
    })
    .join('');
}
