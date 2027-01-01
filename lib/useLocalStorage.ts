'use client';

import { useState, useEffect } from 'react';
import {
  isQuotaExceededError,
  isStorageVersionSupported,
  notifyStorageError,
  parseStoredJson,
  writeStorageVersion,
} from '@/lib/safe-storage';

export type ValidateStoredValue<T> = (value: unknown) => T;

/**
 * Read one stored value, check the schema version, and validate the shape.
 * Bad or changed data falls back to the default value.
 */
function readStoredValue<T>(
  key: string,
  defaultValue: T,
  validate?: ValidateStoredValue<T>,
): T {
  if (typeof window === 'undefined') return defaultValue;

  try {
    const storage = window.localStorage;
    if (!isStorageVersionSupported(storage)) return defaultValue;

    const parsed = parseStoredJson(storage.getItem(key));
    if (!parsed.ok) return defaultValue;

    return validate ? validate(parsed.value) : (parsed.value as T);
  } catch (error) {
    console.error(`Failed to read localStorage key "${key}"`, error);
    return defaultValue;
  }
}

/**
 * A hook that syncs state with localStorage.
 *
 * - Starts with the default value on the first render so server and client
 *   HTML match during hydration, then loads the saved value after mount.
 * - Checks a schema version and validates the stored shape with the optional
 *   validate function. Bad data falls back to the default value.
 * - Automatically writes to localStorage when the value changes.
 * - Reports quota and blocked-storage errors to the UI.
 *
 * @param key - The localStorage key
 * @param defaultValue - The default value if nothing is stored or data is bad
 * @param validate - Optional function that returns a safe value from stored data
 * @returns A tuple of [value, setValue] similar to useState
 */
export function useLocalStorage<T>(
  key: string,
  defaultValue: T,
  validate?: ValidateStoredValue<T>,
): [T, (value: T | ((prev: T) => T)) => void] {
  const [value, setValue] = useState<T>(defaultValue);
  const [isLoaded, setIsLoaded] = useState(false);

  // Load saved data after hydration. The first client render must match SSR.
  useEffect(() => {
    const storedValue = readStoredValue(key, defaultValue, validate);
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setValue(storedValue);
    setIsLoaded(true);
    // Only run when the key changes; default and validate are read once.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  // Sync to localStorage after the saved value has been loaded.
  useEffect(() => {
    if (!isLoaded) return;
    try {
      const storage = window.localStorage;
      // On a version mismatch, remove the old value and save the fresh default.
      if (!isStorageVersionSupported(storage)) {
        storage.removeItem(key);
      }
      writeStorageVersion(storage);
      storage.setItem(key, JSON.stringify(value));
    } catch (error) {
      console.error(`Failed to save to localStorage key "${key}"`, error);
      notifyStorageError(
        isQuotaExceededError(error) ? 'quota' : 'unavailable',
      );
    }
  }, [key, value, isLoaded]);

  return [value, setValue];
}
