/**
 * Safe helpers for local storage.
 *
 * - One schema version key for all saved items.
 * - Parsing helpers so damaged or changed data falls back to defaults.
 * - Quota error detection and a clear-data helper.
 */

export const STORAGE_SCHEMA_VERSION = 1;
export const STORAGE_VERSION_KEY = 'morse-storage-version';
export const STORAGE_KEY_PREFIX = 'morse-';

/** Keys for saved data that is not part of the playback settings. */
export const STORAGE_KEYS = {
  stationProfile: 'morse-station-profile',
  customPresets: 'morse-custom-presets',
  conversionHistory: 'morse-conversion-history',
  kochUnlocked: 'morse-koch-unlocked',
  selectedDevice: 'morse-selected-device',
} as const;

export const HISTORY_MAX_ITEMS = 20;
export const HISTORY_ENTRY_MAX_LENGTH = 2000;

/** Event sent on window when saving to local storage fails. */
export const STORAGE_ERROR_EVENT = 'morse-storage-error';
/** Event sent on window after saved data is cleared. */
export const SAVED_DATA_CLEARED_EVENT = 'morse-saved-data-cleared';

export type StorageErrorReason = 'quota' | 'unavailable';

/** True when an error is a browser storage quota error. */
export function isQuotaExceededError(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const candidate = error as { name?: unknown; code?: unknown };
  if (
    candidate.name === 'QuotaExceededError' ||
    candidate.name === 'NS_ERROR_DOM_QUOTA_REACHED'
  ) {
    return true;
  }
  return candidate.code === 22 || candidate.code === 1014;
}

export type ParsedStoredJson =
  | { ok: true; value: unknown }
  | { ok: false };

/** Parse one stored JSON value. Returns ok: false for missing or bad data. */
export function parseStoredJson(raw: string | null): ParsedStoredJson {
  if (raw === null) return { ok: false };
  try {
    return { ok: true, value: JSON.parse(raw) };
  } catch {
    return { ok: false };
  }
}

/** Return the stored schema version, or null when no version is saved. */
export function readStorageVersion(
  storage: Pick<Storage, 'getItem'>,
): number | null {
  try {
    const raw = storage.getItem(STORAGE_VERSION_KEY);
    if (raw === null) return null;
    const version = Number(raw);
    return Number.isFinite(version) ? version : NaN;
  } catch {
    return null;
  }
}

/**
 * True when saved data can be read: the stored version matches the current
 * schema version, or no version was saved yet (data from an older app build).
 */
export function isStorageVersionSupported(
  storage: Pick<Storage, 'getItem'>,
): boolean {
  const version = readStorageVersion(storage);
  return version === null || version === STORAGE_SCHEMA_VERSION;
}

/** Save the current schema version after a value is written. */
export function writeStorageVersion(storage: Pick<Storage, 'setItem'>): void {
  storage.setItem(STORAGE_VERSION_KEY, String(STORAGE_SCHEMA_VERSION));
}

/** Send a storage error event so the UI can show a message. */
export function notifyStorageError(reason: StorageErrorReason): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent(STORAGE_ERROR_EVENT, { detail: reason }));
}

/** Send an event so components reset their state after saved data is cleared. */
export function notifySavedDataCleared(): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new Event(SAVED_DATA_CLEARED_EVENT));
}

/** Remove all saved app data. Returns the number of removed keys. */
export function clearSavedData(storage: Storage): number {
  const keys: string[] = [];
  try {
    for (let i = 0; i < storage.length; i += 1) {
      const key = storage.key(i);
      if (key && key.startsWith(STORAGE_KEY_PREFIX)) keys.push(key);
    }
  } catch {
    return 0;
  }

  let removed = 0;
  for (const key of keys) {
    try {
      storage.removeItem(key);
      removed += 1;
    } catch {
      // Ignore one failed remove and try the rest.
    }
  }
  return removed;
}

/** Return a valid stored string, or the fallback when the value is not a string. */
export function normalizeStoredString(
  value: unknown,
  fallback = '',
  maxLength = 200,
): string {
  return typeof value === 'string' ? value.slice(0, maxLength) : fallback;
}
