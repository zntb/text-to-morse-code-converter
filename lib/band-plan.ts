import { calculateTiming, TIMING_CONFIG } from '@/lib/constants';

export interface CallingFrequency {
  band: string;
  frequencyMHz: string;
  use: string;
}

export const CW_CALLING_FREQUENCIES: CallingFrequency[] = [
  { band: '80 m', frequencyMHz: '3.560', use: 'QRP / CW calling' },
  { band: '40 m', frequencyMHz: '7.030', use: 'QRP / CW calling' },
  { band: '30 m', frequencyMHz: '10.120', use: 'CW calling' },
  { band: '20 m', frequencyMHz: '14.060', use: 'QRP / CW calling' },
  { band: '17 m', frequencyMHz: '18.080', use: 'CW calling' },
  { band: '15 m', frequencyMHz: '21.060', use: 'QRP / CW calling' },
  { band: '10 m', frequencyMHz: '28.060', use: 'QRP / CW calling' },
];

export const BAND_PLAN_NOTE =
  'Band plans differ by region and can change. Check the IARU band plan for your region before you transmit.';

export interface BandPlanLink {
  region: string;
  url: string;
}

export const IARU_BAND_PLAN_LINKS: BandPlanLink[] = [
  {
    region: 'IARU band plan reference',
    url: 'https://www.iaru.org/reference/band-plans/',
  },
  {
    region: 'IARU Region 1 (Europe, Africa, Middle East)',
    url: 'https://www.iaru-r1.org/',
  },
  {
    region: 'IARU Region 2 (Americas)',
    url: 'https://www.iaru-r2.org/',
  },
  {
    region: 'IARU Region 3 (Asia-Pacific)',
    url: 'https://www.iaru-r3.org/',
  },
];

export interface TransmitTimingDetails {
  /** Selected speed in WPM. */
  wpm: number;
  dotMs: number;
  dashMs: number;
  elementGapMs: number;
  letterGapMs: number;
  wordGapMs: number;
  /** Overall effective speed with Farnsworth taken into account. */
  effectiveWpm: number;
  /** Speed of the dots and dashes (the "fist"). */
  characterWpm: number;
}

/**
 * Return exact transmit timing in milliseconds for the selected speed.
 * With Farnsworth on and a speed below the reference speed, characters keep
 * the reference speed and the gaps stretch to reach the selected overall speed.
 */
export function getTransmitTimingDetails(
  wpm: number,
  useFarnsworth: boolean,
): TransmitTimingDetails {
  const timing = calculateTiming(wpm, useFarnsworth);
  const farnsworthActive =
    useFarnsworth && wpm < TIMING_CONFIG.FARNSWORTH_REFERENCE_WPM;
  const characterWpm = farnsworthActive
    ? TIMING_CONFIG.FARNSWORTH_REFERENCE_WPM
    : wpm;

  return {
    wpm,
    dotMs: timing.dotDuration * 1000,
    dashMs: timing.dashDuration * 1000,
    elementGapMs: timing.elementGap * 1000,
    letterGapMs: timing.letterGap * 1000,
    wordGapMs: timing.wordGap * 1000,
    effectiveWpm: wpm,
    characterWpm,
  };
}
