import {
  checkDrillAnswer,
  CONTEST_REPORTS,
  CONTEST_SECTIONS,
  DRILL_CATEGORIES,
  DX_PREFIXES,
  generateDrillItem,
  normalizeDrillAnswer,
  RST_REPORTS,
  SIMILAR_CALL_PAIRS,
  US_PREFIXES,
  type DrillCategory,
  type DrillItem,
} from '@/lib/contest-drills';

/** Deterministic pseudo-random generator for repeated format checks. */
function seededRandom(seed: number) {
  let value = seed >>> 0;
  return () => {
    value = (value * 1664525 + 1013904223) >>> 0;
    return value / 0x100000000;
  };
}

function item(category: DrillCategory, answer: string): DrillItem {
  return { category, answer, morse: '' };
}

describe('DRILL_CATEGORIES', () => {
  it('lists all five drill sets with names, descriptions, and placeholders', () => {
    expect(DRILL_CATEGORIES.map(category => category.id)).toEqual([
      'common-callsigns',
      'dx-callsigns',
      'similar-callsigns',
      'rst-reports',
      'contest-exchanges',
    ]);
    for (const category of DRILL_CATEGORIES) {
      expect(category.name.length).toBeGreaterThan(0);
      expect(category.description.length).toBeGreaterThan(0);
      expect(category.placeholder.length).toBeGreaterThan(0);
    }
  });
});

describe('generateDrillItem', () => {
  it('builds a deterministic callsign with random values of zero', () => {
    const result = generateDrillItem('common-callsigns', () => 0);
    expect(result.answer).toBe(`${US_PREFIXES[0]}0AA`);
    expect(result.morse).toBe('-.- ----- .- .-');
    expect(result.category).toBe('common-callsigns');
  });

  it('uses common US callsign prefixes and valid format', () => {
    const random = seededRandom(1);
    for (let i = 0; i < 100; i++) {
      const { answer } = generateDrillItem('common-callsigns', random);
      expect(answer).toMatch(/^[A-Z]{1,2}[0-9][A-Z]{2,3}$/);
      const prefix = US_PREFIXES.find(itemPrefix =>
        answer.startsWith(itemPrefix),
      );
      expect(prefix).toBeDefined();
    }
  });

  it('builds DX callsigns for prefixes with and without a digit', () => {
    expect(generateDrillItem('dx-callsigns', () => 0).answer).toBe('DL1AA');

    const random = seededRandom(2);
    for (let i = 0; i < 150; i++) {
      const { answer } = generateDrillItem('dx-callsigns', random);
      expect(answer).toMatch(/^[A-Z0-9]{2,4}[A-Z]{2,3}$/);
      const prefix = DX_PREFIXES.find(itemPrefix =>
        answer.startsWith(itemPrefix),
      );
      expect(prefix).toBeDefined();
      if (prefix && /\d$/.test(prefix)) {
        // Prefixes like HB9 have no extra district digit.
        expect(answer.slice(prefix.length)).toMatch(/^[A-Z]{2,3}$/);
      } else {
        expect(answer.slice((prefix ?? '').length)).toMatch(
          /^[1-9][A-Z]{2,3}$/,
        );
      }
    }
  });

  it('picks one callsign from the similar-sounding pairs', () => {
    expect(generateDrillItem('similar-callsigns', () => 0).answer).toBe(
      SIMILAR_CALL_PAIRS[0][0],
    );
    const last = generateDrillItem('similar-callsigns', () => 0.999999);
    const lastPair = SIMILAR_CALL_PAIRS[SIMILAR_CALL_PAIRS.length - 1];
    expect([lastPair[0], lastPair[1]]).toContain(last.answer);

    const random = seededRandom(3);
    for (let i = 0; i < 50; i++) {
      const { answer } = generateDrillItem('similar-callsigns', random);
      expect(SIMILAR_CALL_PAIRS.flat()).toContain(answer);
    }
  });

  it('picks RST reports from the report list', () => {
    expect(generateDrillItem('rst-reports', () => 0).answer).toBe(
      RST_REPORTS[0],
    );
    const last = generateDrillItem('rst-reports', () => 0.999999);
    expect(last.answer).toBe(RST_REPORTS[RST_REPORTS.length - 1]);
  });

  it('builds contest exchanges with callsign, report, and zone or section', () => {
    const first = generateDrillItem('contest-exchanges', () => 0);
    expect(first.answer).toBe('K0AA 599 01');
    expect(first.morse).toContain(' / ');

    const random = seededRandom(4);
    let sawZone = false;
    let sawSection = false;
    for (let i = 0; i < 150; i++) {
      const { answer, morse } = generateDrillItem('contest-exchanges', random);
      expect(morse.length).toBeGreaterThan(0);
      const parts = answer.split(' ');
      expect(parts).toHaveLength(3);
      expect(parts[0]).toMatch(/^[A-Z0-9]{2,6}$/);
      expect(CONTEST_REPORTS).toContain(parts[1]);
      if (/^\d{2}$/.test(parts[2])) {
        const zone = Number(parts[2]);
        expect(zone).toBeGreaterThanOrEqual(1);
        expect(zone).toBeLessThanOrEqual(40);
        sawZone = true;
      } else {
        expect(CONTEST_SECTIONS).toContain(parts[2]);
        sawSection = true;
      }
    }
    expect(sawZone).toBe(true);
    expect(sawSection).toBe(true);
  });

  it('builds Morse for each drill answer', () => {
    expect(generateDrillItem('rst-reports', () => 0).morse).toBe(
      '..... ----. ----.',
    );
  });
});

describe('normalizeDrillAnswer', () => {
  it('trims, upper-cases, and collapses spaces', () => {
    expect(normalizeDrillAnswer('  k1abc   599  ')).toBe('K1ABC 599');
    expect(normalizeDrillAnswer('\t')).toBe('');
  });
});

describe('checkDrillAnswer', () => {
  it('accepts exact and normalized copies of a callsign', () => {
    const callsign = item('common-callsigns', 'K1ABC');
    expect(checkDrillAnswer(callsign, 'k1abc')).toEqual({
      ok: true,
      hints: [],
    });
    expect(checkDrillAnswer(callsign, '  K1ABC  ').ok).toBe(true);
  });

  it('rejects a wrong callsign with a character hint', () => {
    const callsign = item('dx-callsigns', 'DL1ABC');
    expect(checkDrillAnswer(callsign, 'DL1ABD')).toEqual({
      ok: false,
      hints: ['Listen again and check each character of the callsign.'],
    });
    expect(checkDrillAnswer(callsign, '   ')).toEqual({
      ok: false,
      hints: ['Type what you copied first.'],
    });
  });

  it('gives a last-letter hint for similar-sounding calls', () => {
    const similar = item('similar-callsigns', 'K1ABE');
    expect(checkDrillAnswer(similar, 'K1ABI')).toEqual({
      ok: false,
      hints: [
        'Check the last letter carefully. The calls differ by one dot or dash.',
      ],
    });
  });

  it('accepts and checks RST reports', () => {
    const report = item('rst-reports', '599');
    expect(checkDrillAnswer(report, '599').ok).toBe(true);
    expect(checkDrillAnswer(report, '699')).toEqual({
      ok: false,
      hints: ['Check all three characters of the report.'],
    });
  });

  it('accepts contest exchanges regardless of case or extra spaces', () => {
    const exchange = item('contest-exchanges', 'K1ABC 5NN 05');
    expect(checkDrillAnswer(exchange, ' k1abc  5nn 05 ').ok).toBe(true);
  });

  it('lists the missing contest exchange parts as hints', () => {
    const exchange = item('contest-exchanges', 'K1ABC 5NN 05');
    expect(checkDrillAnswer(exchange, 'K1ABC 599')).toEqual({
      ok: false,
      hints: ['Check the signal report.', 'Check the zone or section.'],
    });
  });

  it('asks for the exchange order when all parts are present but wrong', () => {
    const exchange = item('contest-exchanges', 'K1ABC 5NN 05');
    expect(checkDrillAnswer(exchange, '05 K1ABC 5NN')).toEqual({
      ok: false,
      hints: ['Check the order: callsign, report, then zone or section.'],
    });
  });

  it('reports all three missing parts for an empty exchange', () => {
    const exchange = item('contest-exchanges', 'W1AW 599 EMA');
    expect(checkDrillAnswer(exchange, 'TEST')).toEqual({
      ok: false,
      hints: [
        'Check the callsign.',
        'Check the signal report.',
        'Check the zone or section.',
      ],
    });
  });
});
