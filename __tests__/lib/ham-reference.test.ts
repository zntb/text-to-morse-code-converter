import { HAM_REFERENCE, REFERENCE_GROUPS } from '@/lib/ham-reference';

describe('HAM_REFERENCE', () => {
  it('contains Q-codes, abbreviations, and prosigns', () => {
    expect(REFERENCE_GROUPS).toEqual(['Q-codes', 'Abbreviations', 'Prosigns']);
    const groups = new Set(HAM_REFERENCE.map(entry => entry.group));
    expect(groups).toEqual(new Set(REFERENCE_GROUPS));
  });

  it('has a term, meaning, and Morse code for every entry', () => {
    for (const entry of HAM_REFERENCE) {
      expect(entry.term.length).toBeGreaterThan(0);
      expect(entry.meaning.length).toBeGreaterThan(0);
      expect(entry.morse).toMatch(/^[.\- /]+$/);
    }
  });

  it('includes common Q-codes and abbreviations', () => {
    const terms = HAM_REFERENCE.map(entry => entry.term);
    expect(terms).toEqual(
      expect.arrayContaining(['QTH', 'QSL', 'QRZ', '73', 'RST', 'DE']),
    );
  });

  it('encodes prosigns as a single Morse group without spaces', () => {
    const prosigns = HAM_REFERENCE.filter(entry => entry.group === 'Prosigns');
    expect(prosigns.length).toBeGreaterThan(0);
    for (const prosign of prosigns) {
      expect(prosign.morse).not.toContain(' ');
    }
  });

  it('has no duplicate terms', () => {
    const terms = HAM_REFERENCE.map(entry => entry.term);
    expect(new Set(terms).size).toBe(terms.length);
  });
});
