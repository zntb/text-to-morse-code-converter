import {
  buildShareFile,
  parseShareFile,
  sanitizeSharedSettings,
  SHARE_FILE_VERSION,
  summarizeShareImport,
  WAVEFORMS,
  type SharedAppSettings,
  type SharedSettingsInput,
} from '@/lib/share-settings';
import type { StationProfile } from '@/lib/station-profile';
import type { PresetMessage } from '@/lib/types';

const profile: StationProfile = {
  callsign: 'K1ABC',
  name: 'Sam',
  qth: 'Boston MA',
  rig: 'IC-7300',
  antenna: 'Dipole',
  power: '100 W',
};

const presets: PresetMessage[] = [
  { id: 'custom-1', name: 'Test', text: 'TEST DE K1ABC K' },
  { id: 'custom-2', name: 'Long call', text: 'CQ CQ DE K1ABC K1ABC K' },
];

const settings: SharedAppSettings = {
  speed: 20,
  frequency: 700,
  volume: 30,
  receiveWpm: 25,
  waveform: 'square',
  repeat: true,
  useFarnsworthTiming: true,
  flashingEnabled: false,
};

const input: SharedSettingsInput = {
  stationProfile: profile,
  customPresets: presets,
  settings,
};

describe('sanitizeSharedSettings', () => {
  it('returns an empty object for non-object values', () => {
    expect(sanitizeSharedSettings(null)).toEqual({});
    expect(sanitizeSharedSettings('bad')).toEqual({});
    expect(sanitizeSharedSettings([])).toEqual({});
  });

  it('keeps valid settings and clamps numbers to allowed ranges', () => {
    expect(
      sanitizeSharedSettings({
        speed: 100,
        frequency: 10,
        volume: 150,
        receiveWpm: 1,
        waveform: 'triangle',
        repeat: true,
        useFarnsworthTiming: false,
        flashingEnabled: true,
      }),
    ).toEqual({
      speed: 40,
      frequency: 300,
      volume: 100,
      receiveWpm: 5,
      waveform: 'triangle',
      repeat: true,
      useFarnsworthTiming: false,
      flashingEnabled: true,
    });
  });

  it('rounds fractional numbers and accepts lower bounds', () => {
    expect(
      sanitizeSharedSettings({
        speed: 15.6,
        frequency: 500.4,
        volume: 0,
        receiveWpm: 40,
      }),
    ).toEqual({ speed: 16, frequency: 500, volume: 0, receiveWpm: 40 });
  });

  it('drops invalid types and unknown waveform values', () => {
    expect(
      sanitizeSharedSettings({
        speed: 'fast',
        frequency: Number.NaN,
        volume: null,
        receiveWpm: Number.POSITIVE_INFINITY,
        waveform: 'noise',
        repeat: 'yes',
        useFarnsworthTiming: 1,
        flashingEnabled: 'off',
        extra: 'ignored',
      }),
    ).toEqual({});
  });
});

describe('buildShareFile', () => {
  it('builds a versioned export with profile, presets, and settings', () => {
    const file = buildShareFile(
      input,
      new Date('2026-12-30T12:00:00.000Z'),
    );
    expect(file).toEqual({
      version: SHARE_FILE_VERSION,
      exportedAt: '2026-12-30T12:00:00.000Z',
      stationProfile: profile,
      customPresets: presets,
      settings,
    });
    expect(JSON.parse(JSON.stringify(file))).toEqual(file);
  });

  it('normalizes the profile and custom presets', () => {
    const file = buildShareFile({
      stationProfile: {
        ...profile,
        callsign: 'K1ABC',
        name: 'x'.repeat(100),
      },
      customPresets: [
        { id: 'ok', name: 'OK', text: 'OK' },
        { id: '', name: 'Bad', text: 'Bad' },
      ] as PresetMessage[],
      settings,
    });
    expect(file.stationProfile.name).toHaveLength(40);
    expect(file.customPresets).toEqual([
      { id: 'ok', name: 'OK', text: 'OK' },
    ]);
  });

  it('fills defaults for missing or invalid settings', () => {
    const file = buildShareFile({
      stationProfile: profile,
      customPresets: [],
      settings: {
        speed: 25,
        waveform: 'bad',
      } as unknown as SharedAppSettings,
    });
    expect(file.settings).toEqual({
      speed: 25,
      frequency: 600,
      volume: 20,
      receiveWpm: 20,
      waveform: 'sine',
      repeat: false,
      useFarnsworthTiming: false,
      flashingEnabled: true,
    });
  });
});

describe('parseShareFile', () => {
  it('parses a full exported file back to its data', () => {
    const file = buildShareFile(
      input,
      new Date('2026-12-30T12:00:00.000Z'),
    );
    const result = parseShareFile(JSON.stringify(file));
    expect(result).toEqual({
      ok: true,
      data: {
        stationProfile: profile,
        customPresets: presets,
        settings,
      },
    });
  });

  it('returns a clear error for invalid JSON', () => {
    expect(parseShareFile('{not json')).toEqual({
      ok: false,
      error:
        'Could not read this file. Choose a settings JSON file exported from this app.',
    });
  });

  it('returns an error for non-object JSON', () => {
    expect(parseShareFile('[]')).toEqual({
      ok: false,
      error: 'This file does not contain presets or settings.',
    });
    expect(parseShareFile('null')).toEqual({
      ok: false,
      error: 'This file does not contain presets or settings.',
    });
  });

  it('rejects a missing or unsupported version', () => {
    const expectedError =
      'Unsupported settings file version. Export the settings again from this app.';
    expect(parseShareFile(JSON.stringify({ settings }))).toEqual({
      ok: false,
      error: expectedError,
    });
    expect(
      parseShareFile(
        JSON.stringify({ version: 2, settings: { speed: 20 } }),
      ),
    ).toEqual({ ok: false, error: expectedError });
  });

  it('accepts partial files with only some valid sections', () => {
    const result = parseShareFile(
      JSON.stringify({
        version: 1,
        stationProfile: { callsign: 'W1AW', name: 'Alex' },
      }),
    );
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.data.stationProfile?.callsign).toBe('W1AW');
      expect(result.data.stationProfile?.name).toBe('Alex');
      expect(result.data.stationProfile?.qth).toBe('');
      expect(result.data.customPresets).toBeUndefined();
      expect(result.data.settings).toBeUndefined();
    }
  });

  it('sanitizes invalid settings and drops bad presets', () => {
    const result = parseShareFile(
      JSON.stringify({
        version: 1,
        customPresets: [
          { id: 'a', name: 'A', text: '.-' },
          { id: 'b', name: '', text: 'bad' },
        ],
        settings: {
          speed: 999,
          frequency: 'bad',
          waveform: WAVEFORMS[3],
        },
      }),
    );
    expect(result).toEqual({
      ok: true,
      data: {
        customPresets: [{ id: 'a', name: 'A', text: '.-' }],
        settings: { speed: 40, waveform: 'triangle' },
      },
    });
  });

  it('errors when no valid sections are present', () => {
    const expectedError =
      'No valid presets, station profile, or settings were found in this file.';
    expect(
      parseShareFile(JSON.stringify({ version: 1, settings: 'bad' })),
    ).toEqual({ ok: false, error: expectedError });
    expect(
      parseShareFile(
        JSON.stringify({ version: 1, stationProfile: [], customPresets: 'x' }),
      ),
    ).toEqual({ ok: false, error: expectedError });
  });
});

describe('summarizeShareImport', () => {
  it('summarizes presets, profile, and settings', () => {
    expect(
      summarizeShareImport({
        stationProfile: profile,
        customPresets: presets,
        settings: {
          speed: 20,
          frequency: 700,
          volume: 30,
          receiveWpm: 25,
          waveform: 'square',
          repeat: true,
          useFarnsworthTiming: true,
          flashingEnabled: false,
        },
      }),
    ).toBe('Imported 2 custom presets, station profile and 8 settings.');
  });

  it('uses singular words and joins two parts with "and"', () => {
    expect(
      summarizeShareImport({
        customPresets: [presets[0]],
        settings: { speed: 20 },
      }),
    ).toBe('Imported 1 custom preset and 1 setting.');
    expect(summarizeShareImport({ stationProfile: profile })).toBe(
      'Imported station profile.',
    );
  });

  it('handles empty preset lists and no data', () => {
    expect(summarizeShareImport({ customPresets: [] })).toBe(
      'Imported 0 custom presets.',
    );
    expect(summarizeShareImport({})).toBe('Nothing to import.');
    expect(
      summarizeShareImport({
        stationProfile: profile,
        settings: {},
      }),
    ).toBe('Imported station profile.');
  });
});
