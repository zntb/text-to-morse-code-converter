import { MORSE_CODE_MAP, PROSIGN_MAP, TEXT_TO_MORSE_MAP } from '@/morse-code-data';

/** Marker used in Morse output for a character that cannot be sent. */
export const UNSUPPORTED_CHAR = '?';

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

/**
 * Normalize Morse text before decoding.
 *
 * Accepts ASCII dots (.) and dashes (-), Unicode dots (·, •, ∙, ⋅) and
 * dashes (–, —, −, and other dash forms), and "|" letter gaps from the
 * copied audio-symbol format. Extra whitespace is collapsed to one space.
 */
export function normalizeMorseText(morse: string): string {
  return morse
    .replace(/[·•∙⋅．]/g, '.')
    .replace(/[–—−‐‑‒―－]/g, '-')
    .replace(/\|/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Normalize Morse text while the user types.
 * Converts Unicode dots and dashes to ASCII, turns "|" gaps into spaces,
 * puts spaces around "/" word gaps, collapses extra spaces, and trims the
 * start. One trailing space is kept so the user can start the next group.
 */
export function normalizeMorseInput(morse: string): string {
  const hasTrailingSpace = /\s$/.test(morse);
  const normalized = normalizeMorseText(morse)
    .replace(/\s*\/\s*/g, ' / ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!normalized) return '';
  return hasTrailingSpace ? `${normalized} ` : normalized;
}

/**
 * Convert Morse code back to text.
 * Accepts ASCII or Unicode dots and dashes separated by spaces, "|" letter
 * gaps from the copied audio-symbol format, and "/" (with or without spaces)
 * for word gaps.
 */
export function convertToText(morse: string): string {
  const normalized = normalizeMorseText(morse);
  if (!normalized) return '';

  const words = normalized.split(/\s*\/\s*/).filter(Boolean);
  return words
    .map(word => {
      const letters = word.split(' ');
      return letters.map(code => TEXT_TO_MORSE_MAP[code] || '?').join('');
    })
    .join(' ');
}
