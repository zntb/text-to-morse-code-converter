/**
 * @jest-environment jsdom
 */
import React from 'react';
import { render, renderHook } from '@testing-library/react';
import { useLocalStorage } from '@/lib/useLocalStorage';
import {
  STORAGE_ERROR_EVENT,
  STORAGE_SCHEMA_VERSION,
  STORAGE_VERSION_KEY,
} from '@/lib/safe-storage';

describe('useLocalStorage', () => {
  beforeEach(() => {
    localStorage.clear();
    jest.restoreAllMocks();
  });

  afterEach(() => {
    localStorage.clear();
  });

  it('stores the default value and the schema version on mount', () => {
    const { result } = renderHook(() =>
      useLocalStorage<string>('test-key', 'default'),
    );

    expect(result.current[0]).toBe('default');
    expect(localStorage.getItem('test-key')).toBe('"default"');
    expect(localStorage.getItem(STORAGE_VERSION_KEY)).toBe(
      String(STORAGE_SCHEMA_VERSION),
    );
  });

  it('restores a valid stored value after the first render', () => {
    localStorage.setItem('test-key', JSON.stringify('saved'));
    const seen: string[] = [];
    function Probe() {
      const [value] = useLocalStorage<string>('test-key', 'default');
      seen.push(value);
      return null;
    }

    render(React.createElement(Probe));
    expect(seen[0]).toBe('default');
    expect(seen[seen.length - 1]).toBe('saved');
  });

  it('falls back to the default for corrupted JSON', () => {
    localStorage.setItem('bad-key', '{bad json');
    const { result } = renderHook(() =>
      useLocalStorage<string>('bad-key', 'default'),
    );
    expect(result.current[0]).toBe('default');
  });

  it('falls back to the default when the validator rejects the shape', () => {
    localStorage.setItem('presets-key', JSON.stringify({ not: 'array' }));
    const { result } = renderHook(() =>
      useLocalStorage<unknown[]>(
        'presets-key',
        [],
        value => (Array.isArray(value) ? value : []),
      ),
    );
    expect(result.current[0]).toEqual([]);
  });

  it('ignores saved data when the schema version is not supported', () => {
    localStorage.setItem(STORAGE_VERSION_KEY, '999');
    localStorage.setItem('old-key', JSON.stringify('saved'));

    const { result } = renderHook(() =>
      useLocalStorage<string>('old-key', 'default'),
    );

    expect(result.current[0]).toBe('default');
    expect(localStorage.getItem(STORAGE_VERSION_KEY)).toBe(
      String(STORAGE_SCHEMA_VERSION),
    );
    expect(localStorage.getItem('old-key')).toBe('"default"');
  });

  it('reads data saved without a version key from older builds', () => {
    localStorage.setItem('legacy-key', JSON.stringify('saved'));

    const { result } = renderHook(() =>
      useLocalStorage<string>('legacy-key', 'default'),
    );

    expect(result.current[0]).toBe('saved');
    expect(localStorage.getItem(STORAGE_VERSION_KEY)).toBe(
      String(STORAGE_SCHEMA_VERSION),
    );
  });

  it('sends a quota error event when storage is full', () => {
    const events: string[] = [];
    const listener = (event: Event) => {
      events.push((event as CustomEvent<string>).detail);
    };
    window.addEventListener(STORAGE_ERROR_EVENT, listener);
    jest.spyOn(console, 'error').mockImplementation(() => {});
    jest.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      const error = new Error('Storage is full');
      error.name = 'QuotaExceededError';
      throw error;
    });

    try {
      const { result } = renderHook(() =>
        useLocalStorage<string>('quota-key', 'default'),
      );
      expect(result.current[0]).toBe('default');
      expect(events).toContain('quota');
    } finally {
      window.removeEventListener(STORAGE_ERROR_EVENT, listener);
    }
  });

  it('sends an unavailable error event for other storage errors', () => {
    const events: string[] = [];
    const listener = (event: Event) => {
      events.push((event as CustomEvent<string>).detail);
    };
    window.addEventListener(STORAGE_ERROR_EVENT, listener);
    jest.spyOn(console, 'error').mockImplementation(() => {});
    jest.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      const error = new Error('Blocked');
      error.name = 'SecurityError';
      throw error;
    });

    try {
      renderHook(() => useLocalStorage<string>('blocked-key', 'default'));
      expect(events).toContain('unavailable');
    } finally {
      window.removeEventListener(STORAGE_ERROR_EVENT, listener);
    }
  });
});
