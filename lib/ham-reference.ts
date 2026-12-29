import { PROSIGNS } from '@/morse-code-data';
import { convertToMorse } from '@/lib/morse-conversion';

export type ReferenceGroup = 'Q-codes' | 'Abbreviations' | 'Prosigns';

export interface ReferenceEntry {
  term: string;
  meaning: string;
  morse: string;
  group: ReferenceGroup;
}

const Q_CODES: [string, string][] = [
  ['QRL', 'Is this frequency busy? / The frequency is busy.'],
  ['QRM', 'Man-made interference.'],
  ['QRN', 'Atmospheric noise (static).'],
  ['QRO', 'Increase transmitter power.'],
  ['QRP', 'Decrease transmitter power / low power.'],
  ['QRS', 'Send more slowly.'],
  ['QRT', 'Stop sending / close the station.'],
  ['QRV', 'I am ready.'],
  ['QRX', 'Wait / I will call again.'],
  ['QRZ', 'Who is calling me?'],
  ['QSB', 'Your signals are fading.'],
  ['QSL', 'Acknowledge receipt / QSL card.'],
  ['QSO', 'A contact between two stations.'],
  ['QSY', 'Change frequency.'],
  ['QTH', 'My location is ...'],
];

const ABBREVIATIONS: [string, string][] = [
  ['73', 'Best regards.'],
  ['88', 'Love and kisses.'],
  ['DE', 'From (this station is ...).'],
  ['K', 'Go ahead (any station may answer).'],
  ['KN', 'Go ahead (only the named station may answer).'],
  ['R', 'Received / roger.'],
  ['BK', 'Break.'],
  ['TU', 'Thank you.'],
  ['GE', 'Good evening.'],
  ['GM', 'Good morning.'],
  ['GA', 'Good afternoon / go ahead.'],
  ['RST', 'Readability, strength, and tone report.'],
  ['OM', 'Old man (any male operator).'],
  ['YL', 'Young lady (female operator).'],
  ['XYL', 'Wife.'],
  ['ES', 'And.'],
  ['PSE', 'Please.'],
  ['FB', 'Fine business / excellent.'],
  ['HI', 'Laughter (hi hi).'],
  ['CUL', 'See you later.'],
];

const qCodeEntries: ReferenceEntry[] = Q_CODES.map(([term, meaning]) => ({
  term,
  meaning,
  morse: convertToMorse(term),
  group: 'Q-codes',
}));

const abbreviationEntries: ReferenceEntry[] = ABBREVIATIONS.map(
  ([term, meaning]) => ({
    term,
    meaning,
    morse: convertToMorse(term),
    group: 'Abbreviations',
  }),
);

const prosignEntries: ReferenceEntry[] = PROSIGNS.map(prosign => ({
  // Show prosigns as tags so users know how to type them
  term: `<${prosign.name}>`,
  meaning: prosign.meaning,
  morse: prosign.morse,
  group: 'Prosigns',
}));

/** All Q-codes, CW abbreviations, and prosigns for the reference table. */
export const HAM_REFERENCE: ReferenceEntry[] = [
  ...qCodeEntries,
  ...abbreviationEntries,
  ...prosignEntries,
];

export const REFERENCE_GROUPS: ReferenceGroup[] = [
  'Q-codes',
  'Abbreviations',
  'Prosigns',
];
