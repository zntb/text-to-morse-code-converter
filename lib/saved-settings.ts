import { WAVEFORMS, type WaveformType } from '@/lib/share-settings';

/**
 * Local storage keys for the settings that are remembered on this device.
 * Keep these names stable so saved settings survive app updates.
 */
export const SAVED_SETTINGS_KEYS = {
  speed: 'morse-speed',
  frequency: 'morse-frequency',
  volume: 'morse-volume',
  receiveWpm: 'morse-receive-wpm',
  waveform: 'morse-waveform',
  repeat: 'morse-repeat',
  useFarnsworthTiming: 'morse-farnsworth-timing',
  flashingEnabled: 'morse-flashing-enabled',
} as const;

/** Default values used when a saved setting is missing or invalid. */
export const DEFAULT_SAVED_SETTINGS = {
  speed: 15,
  frequency: 600,
  volume: 20,
  waveform: 'sine' as WaveformType,
  repeat: false,
  useFarnsworthTiming: false,
  flashingEnabled: true,
} as const;

/**
 * Return a valid saved waveform, or the default when the stored value is
 * missing or not one of the supported waveform types.
 */
export function normalizeSavedWaveform(value: unknown): WaveformType {
  if (
    typeof value === 'string' &&
    (WAVEFORMS as readonly string[]).includes(value)
  ) {
    return value as WaveformType;
  }
  return DEFAULT_SAVED_SETTINGS.waveform;
}

/**
 * Return a saved true/false setting, or the fallback when the stored value
 * is not a boolean.
 */
export function normalizeSavedBoolean(
  value: unknown,
  fallback: boolean,
): boolean {
  return typeof value === 'boolean' ? value : fallback;
}
