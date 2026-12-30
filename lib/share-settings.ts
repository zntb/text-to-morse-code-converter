import type { PresetMessage } from '@/lib/types';
import {
  normalizeStationProfile,
  type StationProfile,
} from '@/lib/station-profile';
import { sanitizeCustomPresets } from '@/lib/presets';
import { AUDIO_SLIDER_CONFIG } from '@/lib/constants';
import { DECODER_CONFIG } from '@/lib/morse-decoder';

export const SHARE_FILE_VERSION = 1;
export const SHARE_FILE_MAX_BYTES = 1024 * 1024;

export const WAVEFORMS = [
  'sine',
  'square',
  'sawtooth',
  'triangle',
] as const;

export type WaveformType = (typeof WAVEFORMS)[number];

export interface SharedAppSettings {
  speed: number;
  frequency: number;
  volume: number;
  receiveWpm: number;
  waveform: WaveformType;
  repeat: boolean;
  useFarnsworthTiming: boolean;
  flashingEnabled: boolean;
}

export interface SharedSettingsInput {
  stationProfile: StationProfile;
  customPresets: PresetMessage[];
  settings: SharedAppSettings;
}

export interface ShareFile extends SharedSettingsInput {
  version: typeof SHARE_FILE_VERSION;
  exportedAt: string;
}

export interface ParsedShareData {
  stationProfile?: StationProfile;
  customPresets?: PresetMessage[];
  settings?: Partial<SharedAppSettings>;
}

export type ParseShareResult =
  | { ok: true; data: ParsedShareData }
  | { ok: false; error: string };

const DEFAULT_SHARED_SETTINGS: SharedAppSettings = {
  speed: 15,
  frequency: 600,
  volume: 20,
  receiveWpm: DECODER_CONFIG.DEFAULT_WPM,
  waveform: 'sine',
  repeat: false,
  useFarnsworthTiming: false,
  flashingEnabled: true,
};

function clampSetting(
  value: unknown,
  min: number,
  max: number,
  integer = true,
): number | undefined {
  if (typeof value !== 'number' || !Number.isFinite(value)) return undefined;
  const clamped = Math.min(max, Math.max(min, value));
  return integer ? Math.round(clamped) : clamped;
}

/**
 * Keep only valid settings from a raw object. Numbers are clamped to the
 * allowed slider or decoder ranges, and unknown values are dropped.
 */
export function sanitizeSharedSettings(
  value: unknown,
): Partial<SharedAppSettings> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return {};
  }

  const source = value as Record<string, unknown>;
  const settings: Partial<SharedAppSettings> = {};

  const speed = clampSetting(
    source.speed,
    AUDIO_SLIDER_CONFIG.speed.min,
    AUDIO_SLIDER_CONFIG.speed.max,
  );
  if (speed !== undefined) settings.speed = speed;

  const frequency = clampSetting(
    source.frequency,
    AUDIO_SLIDER_CONFIG.frequency.min,
    AUDIO_SLIDER_CONFIG.frequency.max,
  );
  if (frequency !== undefined) settings.frequency = frequency;

  const volume = clampSetting(
    source.volume,
    AUDIO_SLIDER_CONFIG.volume.min,
    AUDIO_SLIDER_CONFIG.volume.max,
  );
  if (volume !== undefined) settings.volume = volume;

  const receiveWpm = clampSetting(
    source.receiveWpm,
    DECODER_CONFIG.MIN_WPM,
    DECODER_CONFIG.MAX_WPM,
  );
  if (receiveWpm !== undefined) settings.receiveWpm = receiveWpm;

  if (
    typeof source.waveform === 'string' &&
    (WAVEFORMS as readonly string[]).includes(source.waveform)
  ) {
    settings.waveform = source.waveform as WaveformType;
  }

  if (typeof source.repeat === 'boolean') {
    settings.repeat = source.repeat;
  }
  if (typeof source.useFarnsworthTiming === 'boolean') {
    settings.useFarnsworthTiming = source.useFarnsworthTiming;
  }
  if (typeof source.flashingEnabled === 'boolean') {
    settings.flashingEnabled = source.flashingEnabled;
  }

  return settings;
}

/** Build the JSON object for one settings export. */
export function buildShareFile(
  input: SharedSettingsInput,
  now: Date = new Date(),
): ShareFile {
  const settings: SharedAppSettings = {
    ...DEFAULT_SHARED_SETTINGS,
    ...sanitizeSharedSettings(input.settings),
  };

  return {
    version: SHARE_FILE_VERSION,
    exportedAt: now.toISOString(),
    stationProfile: normalizeStationProfile(input.stationProfile),
    customPresets: sanitizeCustomPresets(input.customPresets),
    settings,
  };
}

/**
 * Parse and check JSON text from an imported settings file.
 * Returns a clear error message for bad JSON, a wrong version, or a file
 * with no usable data.
 */
export function parseShareFile(text: string): ParseShareResult {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return {
      ok: false,
      error:
        'Could not read this file. Choose a settings JSON file exported from this app.',
    };
  }

  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
    return {
      ok: false,
      error: 'This file does not contain presets or settings.',
    };
  }

  const source = raw as Record<string, unknown>;
  if (source.version !== SHARE_FILE_VERSION) {
    return {
      ok: false,
      error:
        'Unsupported settings file version. Export the settings again from this app.',
    };
  }

  const data: ParsedShareData = {};
  let hasData = false;

  if (
    typeof source.stationProfile === 'object' &&
    source.stationProfile !== null &&
    !Array.isArray(source.stationProfile)
  ) {
    data.stationProfile = normalizeStationProfile(source.stationProfile);
    hasData = true;
  }

  if (Array.isArray(source.customPresets)) {
    data.customPresets = sanitizeCustomPresets(source.customPresets);
    hasData = true;
  }

  if (
    typeof source.settings === 'object' &&
    source.settings !== null &&
    !Array.isArray(source.settings)
  ) {
    const settings = sanitizeSharedSettings(source.settings);
    if (Object.keys(settings).length > 0) {
      data.settings = settings;
      hasData = true;
    }
  }

  if (!hasData) {
    return {
      ok: false,
      error:
        'No valid presets, station profile, or settings were found in this file.',
    };
  }

  return { ok: true, data };
}

/** Short success message that says what was imported. */
export function summarizeShareImport(data: ParsedShareData): string {
  const parts: string[] = [];

  if (data.customPresets !== undefined) {
    const count = data.customPresets.length;
    parts.push(`${count} custom ${count === 1 ? 'preset' : 'presets'}`);
  }
  if (data.stationProfile !== undefined) {
    parts.push('station profile');
  }
  if (data.settings) {
    const count = Object.keys(data.settings).length;
    if (count > 0) {
      parts.push(`${count} ${count === 1 ? 'setting' : 'settings'}`);
    }
  }

  if (parts.length === 0) return 'Nothing to import.';
  if (parts.length === 1) return `Imported ${parts[0]}.`;
  return `Imported ${parts.slice(0, -1).join(', ')} and ${
    parts[parts.length - 1]
  }.`;
}
