import {
  DEFAULT_SAVED_SETTINGS,
  SAVED_SETTINGS_KEYS,
  normalizeSavedBoolean,
  normalizeSavedWaveform,
} from '@/lib/saved-settings';
import { WAVEFORMS } from '@/lib/share-settings';

describe('SAVED_SETTINGS_KEYS', () => {
  it('uses unique storage keys for every remembered setting', () => {
    const keys = Object.values(SAVED_SETTINGS_KEYS);
    expect(new Set(keys).size).toBe(keys.length);
    expect(SAVED_SETTINGS_KEYS).toEqual({
      speed: 'morse-speed',
      frequency: 'morse-frequency',
      volume: 'morse-volume',
      receiveWpm: 'morse-receive-wpm',
      waveform: 'morse-waveform',
      repeat: 'morse-repeat',
      useFarnsworthTiming: 'morse-farnsworth-timing',
      flashingEnabled: 'morse-flashing-enabled',
    });
  });

  it('provides defaults for every saved setting', () => {
    expect(DEFAULT_SAVED_SETTINGS).toEqual({
      speed: 15,
      frequency: 600,
      volume: 20,
      waveform: 'sine',
      repeat: false,
      useFarnsworthTiming: false,
      flashingEnabled: true,
    });
  });
});

describe('normalizeSavedWaveform', () => {
  it('accepts every supported waveform', () => {
    for (const waveform of WAVEFORMS) {
      expect(normalizeSavedWaveform(waveform)).toBe(waveform);
    }
  });

  it('falls back to the default for missing or invalid values', () => {
    expect(normalizeSavedWaveform(undefined)).toBe('sine');
    expect(normalizeSavedWaveform(null)).toBe('sine');
    expect(normalizeSavedWaveform('noise')).toBe('sine');
    expect(normalizeSavedWaveform(42)).toBe('sine');
    expect(normalizeSavedWaveform({})).toBe('sine');
  });
});

describe('normalizeSavedBoolean', () => {
  it('keeps saved true and false values', () => {
    expect(normalizeSavedBoolean(true, false)).toBe(true);
    expect(normalizeSavedBoolean(false, true)).toBe(false);
  });

  it('uses the fallback for missing or invalid values', () => {
    expect(normalizeSavedBoolean(undefined, true)).toBe(true);
    expect(normalizeSavedBoolean('true', false)).toBe(false);
    expect(normalizeSavedBoolean(1, true)).toBe(true);
    expect(normalizeSavedBoolean(null, false)).toBe(false);
  });
});
