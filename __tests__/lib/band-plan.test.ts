import {
  BAND_PLAN_NOTE,
  CW_CALLING_FREQUENCIES,
  getTransmitTimingDetails,
  IARU_BAND_PLAN_LINKS,
} from '@/lib/band-plan';

describe('CW calling frequencies', () => {
  it('lists the common CW calling spots', () => {
    const frequencies = CW_CALLING_FREQUENCIES.map(
      item => item.frequencyMHz,
    );
    expect(frequencies).toEqual([
      '3.560',
      '7.030',
      '10.120',
      '14.060',
      '18.080',
      '21.060',
      '28.060',
    ]);
  });

  it('has a band and use for every frequency', () => {
    for (const item of CW_CALLING_FREQUENCIES) {
      expect(item.band).toBeTruthy();
      expect(item.use).toBeTruthy();
    }
  });
});

describe('band plan note and links', () => {
  it('notes that band plans differ by region and can change', () => {
    expect(BAND_PLAN_NOTE).toMatch(/differ by region/i);
    expect(BAND_PLAN_NOTE).toMatch(/can change/i);
  });

  it('links to official IARU sources', () => {
    expect(IARU_BAND_PLAN_LINKS.length).toBeGreaterThan(0);
    expect(IARU_BAND_PLAN_LINKS[0].url).toBe(
      'https://www.iaru.org/reference/band-plans/',
    );
    for (const link of IARU_BAND_PLAN_LINKS) {
      expect(link.url).toMatch(/^https:\/\/www\.iaru/);
      expect(link.region).toBeTruthy();
    }
  });
});

describe('getTransmitTimingDetails', () => {
  it('gives exact standard timing at 20 WPM', () => {
    const timing = getTransmitTimingDetails(20, false);
    expect(timing.dotMs).toBeCloseTo(60);
    expect(timing.dashMs).toBeCloseTo(180);
    expect(timing.elementGapMs).toBeCloseTo(60);
    expect(timing.letterGapMs).toBeCloseTo(180);
    expect(timing.wordGapMs).toBeCloseTo(420);
    expect(timing.effectiveWpm).toBe(20);
    expect(timing.characterWpm).toBe(20);
  });

  it('uses Farnsworth timing below the reference speed', () => {
    const timing = getTransmitTimingDetails(10, true);
    expect(timing.effectiveWpm).toBe(10);
    expect(timing.characterWpm).toBe(18);
    expect(timing.dotMs).toBeCloseTo((1.2 / 18) * 1000);
    // Gaps are longer than standard 10 WPM gaps would be for the same fist.
    expect(timing.letterGapMs).toBeGreaterThan(timing.dotMs * 3);
    expect(timing.wordGapMs).toBeGreaterThan(timing.dotMs * 7);
  });

  it('ignores Farnsworth at or above the reference speed', () => {
    const timing = getTransmitTimingDetails(25, true);
    expect(timing.effectiveWpm).toBe(25);
    expect(timing.characterWpm).toBe(25);
    expect(timing.dotMs).toBeCloseTo(48);
  });
});
