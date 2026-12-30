import { buildMorse } from '@/lib/morse-conversion';

export type DrillCategory =
  | 'common-callsigns'
  | 'dx-callsigns'
  | 'similar-callsigns'
  | 'rst-reports'
  | 'contest-exchanges';

export interface DrillCategoryConfig {
  id: DrillCategory;
  name: string;
  description: string;
  placeholder: string;
}

export interface DrillItem {
  category: DrillCategory;
  answer: string;
  morse: string;
}

export interface DrillCheck {
  ok: boolean;
  hints: string[];
}

export const DRILL_CATEGORIES: DrillCategoryConfig[] = [
  {
    id: 'common-callsigns',
    name: 'Common callsigns',
    description:
      'US-style calls with common prefixes (K, W, N, KB–KZ), such as K1ABC or W2XY.',
    placeholder: 'Type the callsign you hear',
  },
  {
    id: 'dx-callsigns',
    name: 'DX callsigns',
    description:
      'International calls with common DX prefixes: DL, G, F, JA, VK, ZL, and more.',
    placeholder: 'Type the callsign you hear',
  },
  {
    id: 'similar-callsigns',
    name: 'Similar calls',
    description:
      'Callsigns that differ by one dot or dash, such as K1ABE and K1ABI. Listen for the small difference.',
    placeholder: 'Type the callsign you hear',
  },
  {
    id: 'rst-reports',
    name: 'RST reports',
    description:
      'Signal reports such as 599, 579, 569, and contest shorthand 5NN.',
    placeholder: 'Type the three-character report',
  },
  {
    id: 'contest-exchanges',
    name: 'Contest exchanges',
    description:
      'Callsign, report, and zone or section, such as K1ABC 5NN 05 or W1AW 599 EMA.',
    placeholder: 'Type the callsign, report, and zone or section',
  },
];

export const US_PREFIXES = [
  'K',
  'W',
  'N',
  'KB',
  'KC',
  'KD',
  'KE',
  'KF',
  'KG',
  'KI',
  'KJ',
  'KK',
  'KL',
  'KM',
  'KN',
  'KO',
  'KQ',
  'KR',
  'KS',
  'KT',
  'KU',
  'KV',
  'KW',
  'KX',
  'KY',
  'KZ',
];

export const DX_PREFIXES = [
  'DL',
  'G',
  'M',
  'F',
  'I',
  'EA',
  'CT',
  'PA',
  'ON',
  'SM',
  'LA',
  'OH',
  'OZ',
  'HB9',
  'OE',
  'SP',
  'OK',
  'OM',
  'YO',
  'LZ',
  'UR',
  'UA',
  'JA',
  'HL',
  'BY',
  'VK',
  'ZL',
  'PY',
  'LU',
  'VE',
  'XE',
  'ZS',
  '4X',
  '5B',
  'VU',
  'HS',
  '9M',
  'YB',
];

/**
 * Callsign pairs that differ by one Morse element in the last letter:
 * E/I, T/M, A/N, S/H, U/V, K/R, F/L, C/K, G/Z, Q/Y.
 */
export const SIMILAR_CALL_PAIRS: [string, string][] = [
  ['K1ABE', 'K1ABI'],
  ['K1ABT', 'K1ABM'],
  ['W2AEA', 'W2AEN'],
  ['N3AES', 'N3AEH'],
  ['K4AEU', 'K4AEV'],
  ['W5AEK', 'W5AER'],
  ['N6AEF', 'N6AEL'],
  ['K7AEC', 'K7AEK'],
  ['W8AEG', 'W8AEZ'],
  ['K9AEQ', 'K9AEY'],
];

export const RST_REPORTS = [
  '599',
  '579',
  '589',
  '569',
  '559',
  '549',
  '539',
  '449',
  '339',
  '229',
  '5NN',
];

export const CONTEST_REPORTS = ['599', '5NN', '579', '569', '559'];

export const CONTEST_SECTIONS = [
  'EMA',
  'WMA',
  'CT',
  'ENY',
  'NLI',
  'MDC',
  'VA',
  'NC',
  'SC',
  'GA',
  'NFL',
  'SFL',
  'WCF',
  'MI',
  'OH',
  'IN',
  'IL',
  'WI',
  'MN',
  'IA',
  'MO',
  'KS',
  'NE',
  'CO',
  'WY',
  'UT',
  'AZ',
  'NM',
  'ID',
  'MT',
  'OR',
  'WA',
  'PAC',
  'AK',
  'HI',
  'DX',
];

const SUFFIX_LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

function pick<T>(items: T[], random: () => number): T {
  const index = Math.min(
    items.length - 1,
    Math.max(0, Math.floor(random() * items.length)),
  );
  return items[index];
}

function randomSuffix(random: () => number, minLength = 2): string {
  const length = minLength + Math.floor(random() * 2);
  let suffix = '';
  for (let i = 0; i < length; i++) {
    const index = Math.min(
      SUFFIX_LETTERS.length - 1,
      Math.max(0, Math.floor(random() * SUFFIX_LETTERS.length)),
    );
    suffix += SUFFIX_LETTERS[index];
  }
  return suffix;
}

function randomDigit(random: () => number, min = 0, max = 9): number {
  return Math.min(max, Math.max(min, min + Math.floor(random() * (max - min + 1))));
}

function generateCommonCallsign(random: () => number): string {
  const prefix = pick(US_PREFIXES, random);
  const digit = randomDigit(random, 0, 9);
  return `${prefix}${digit}${randomSuffix(random, 2)}`;
}

function generateDxCallsign(random: () => number): string {
  const prefix = pick(DX_PREFIXES, random);
  const suffix = randomSuffix(random, 2);
  if (/\d$/.test(prefix)) {
    return `${prefix}${suffix}`;
  }
  const digit = randomDigit(random, 1, 9);
  return `${prefix}${digit}${suffix}`;
}

function generateSimilarCallsign(random: () => number): string {
  const pair = pick(SIMILAR_CALL_PAIRS, random);
  return random() < 0.5 ? pair[0] : pair[1];
}

function generateContestExchange(random: () => number): string {
  const callsign =
    random() < 0.5
      ? generateCommonCallsign(random)
      : generateDxCallsign(random);
  const report = pick(CONTEST_REPORTS, random);
  const useZone = random() < 0.5;
  if (useZone) {
    const zone = randomDigit(random, 1, 40);
    return `${callsign} ${report} ${String(zone).padStart(2, '0')}`;
  }
  const section = pick(CONTEST_SECTIONS, random);
  return `${callsign} ${report} ${section}`;
}

function generateAnswer(
  category: DrillCategory,
  random: () => number,
): string {
  switch (category) {
    case 'common-callsigns':
      return generateCommonCallsign(random);
    case 'dx-callsigns':
      return generateDxCallsign(random);
    case 'similar-callsigns':
      return generateSimilarCallsign(random);
    case 'rst-reports':
      return pick(RST_REPORTS, random);
    case 'contest-exchanges':
      return generateContestExchange(random);
  }
}

/** Make one random drill item for a category. */
export function generateDrillItem(
  category: DrillCategory,
  random: () => number = Math.random,
): DrillItem {
  const answer = generateAnswer(category, random);
  return {
    category,
    answer,
    morse: buildMorse(answer).morse,
  };
}

/** Trim, upper-case, and collapse spaces in a typed copy. */
export function normalizeDrillAnswer(value: string): string {
  return value.trim().toUpperCase().replace(/\s+/g, ' ');
}

/** Check a typed copy and return part-level hints for a wrong answer. */
export function checkDrillAnswer(item: DrillItem, answer: string): DrillCheck {
  const normalized = normalizeDrillAnswer(answer);
  if (!normalized) {
    return { ok: false, hints: ['Type what you copied first.'] };
  }

  const expected = normalizeDrillAnswer(item.answer);
  if (normalized === expected) {
    return { ok: true, hints: [] };
  }

  switch (item.category) {
    case 'rst-reports':
      return {
        ok: false,
        hints: ['Check all three characters of the report.'],
      };
    case 'similar-callsigns':
      return {
        ok: false,
        hints: [
          'Check the last letter carefully. The calls differ by one dot or dash.',
        ],
      };
    case 'contest-exchanges': {
      const expectedParts = expected.split(' ');
      const tokens = normalized.split(' ');
      const [expectedCall, expectedReport, expectedRef] = expectedParts;
      const hints: string[] = [];
      if (!tokens.includes(expectedCall)) {
        hints.push('Check the callsign.');
      }
      if (!tokens.includes(expectedReport)) {
        hints.push('Check the signal report.');
      }
      if (!tokens.includes(expectedRef)) {
        hints.push('Check the zone or section.');
      }
      if (hints.length === 0) {
        hints.push(
          'Check the order: callsign, report, then zone or section.',
        );
      }
      return { ok: false, hints };
    }
    case 'common-callsigns':
    case 'dx-callsigns':
      return {
        ok: false,
        hints: ['Listen again and check each character of the callsign.'],
      };
  }
}
