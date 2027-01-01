import {
  clearSavedData,
  isQuotaExceededError,
  isStorageVersionSupported,
  normalizeStoredString,
  parseStoredJson,
  readStorageVersion,
  STORAGE_SCHEMA_VERSION,
  STORAGE_VERSION_KEY,
  writeStorageVersion,
} from '@/lib/safe-storage';

describe('isQuotaExceededError', () => {
  it('detects common quota error names and codes', () => {
    expect(isQuotaExceededError({ name: 'QuotaExceededError' })).toBe(true);
    expect(
      isQuotaExceededError({ name: 'NS_ERROR_DOM_QUOTA_REACHED' }),
    ).toBe(true);
    expect(isQuotaExceededError({ code: 22 })).toBe(true);
    expect(isQuotaExceededError({ code: 1014 })).toBe(true);
  });

  it('returns false for other values', () => {
    expect(isQuotaExceededError(new Error('other'))).toBe(false);
    expect(isQuotaExceededError({ name: 'SecurityError' })).toBe(false);
    expect(isQuotaExceededError(null)).toBe(false);
    expect(isQuotaExceededError('QuotaExceededError')).toBe(false);
  });
});

describe('parseStoredJson', () => {
  it('parses valid JSON and reports missing or bad data', () => {
    expect(parseStoredJson('{"a":1}')).toEqual({
      ok: true,
      value: { a: 1 },
    });
    expect(parseStoredJson('not json')).toEqual({ ok: false });
    expect(parseStoredJson(null)).toEqual({ ok: false });
  });
});

describe('storage schema version', () => {
  it('accepts missing version data from older builds', () => {
    const storage = { getItem: jest.fn(() => null) };
    expect(readStorageVersion(storage)).toBeNull();
    expect(isStorageVersionSupported(storage)).toBe(true);
  });

  it('accepts the current version and rejects other versions', () => {
    const current = {
      getItem: (key: string) =>
        key === STORAGE_VERSION_KEY ? String(STORAGE_SCHEMA_VERSION) : null,
    };
    expect(readStorageVersion(current)).toBe(STORAGE_SCHEMA_VERSION);
    expect(isStorageVersionSupported(current)).toBe(true);

    const old = {
      getItem: (key: string) => (key === STORAGE_VERSION_KEY ? '99' : null),
    };
    expect(isStorageVersionSupported(old)).toBe(false);

    const bad = {
      getItem: (key: string) => (key === STORAGE_VERSION_KEY ? 'abc' : null),
    };
    expect(Number.isNaN(readStorageVersion(bad))).toBe(true);
    expect(isStorageVersionSupported(bad)).toBe(false);
  });

  it('writes the current schema version', () => {
    const setItem = jest.fn();
    writeStorageVersion({ setItem });
    expect(setItem).toHaveBeenCalledWith(
      STORAGE_VERSION_KEY,
      String(STORAGE_SCHEMA_VERSION),
    );
  });
});

describe('clearSavedData', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('removes all app keys but keeps other keys', () => {
    localStorage.setItem('morse-speed', '[20]');
    localStorage.setItem('morse-custom-presets', '[]');
    localStorage.setItem('other-app-key', 'keep');

    expect(clearSavedData(localStorage)).toBe(2);
    expect(localStorage.getItem('morse-speed')).toBeNull();
    expect(localStorage.getItem('morse-custom-presets')).toBeNull();
    expect(localStorage.getItem('other-app-key')).toBe('keep');
  });

  it('returns zero when there is no saved data', () => {
    expect(clearSavedData(localStorage)).toBe(0);
  });
});

describe('normalizeStoredString', () => {
  it('keeps strings and cuts long values', () => {
    expect(normalizeStoredString('mic-1', '', 5)).toBe('mic-1');
    expect(normalizeStoredString('mic-12345', '', 5)).toBe('mic-1');
  });

  it('uses the fallback for non-strings', () => {
    expect(normalizeStoredString(null, '')).toBe('');
    expect(normalizeStoredString(42, 'default')).toBe('default');
    expect(normalizeStoredString({}, 'default')).toBe('default');
  });
});
