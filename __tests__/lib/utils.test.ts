import {
  debounce,
  cn,
  normalizeNumberArray,
  getMicrophoneErrorMessage,
} from '@/lib/utils';

describe('cn', () => {
  it('joins class names', () => {
    expect(cn('foo', 'bar')).toBe('foo bar');
  });

  it('handles conditional classes', () => {
    expect(cn('base', false && 'hidden', 'visible')).toBe('base visible');
    expect(cn('base', true && 'active')).toBe('base active');
  });

  it('handles undefined and null values', () => {
    // This is a type-check-time thing; at runtime they just get skipped
    expect(cn('foo', undefined, null, 'bar')).toBe('foo bar');
  });

  it('handles empty string', () => {
    expect(cn('')).toBe('');
    expect(cn('', 'foo')).toBe('foo');
  });
});

describe('debounce', () => {
  beforeEach(() => {
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('delays function execution', () => {
    const fn = jest.fn();
    const debouncedFn = debounce(fn, 300);

    debouncedFn();
    expect(fn).not.toHaveBeenCalled();

    jest.advanceTimersByTime(300);
    expect(fn).toHaveBeenCalledTimes(1);
  });

  it('calls the function with the provided arguments', () => {
    const fn = jest.fn();
    const debouncedFn = debounce(fn, 300);

    debouncedFn('hello', 42);
    jest.advanceTimersByTime(300);

    expect(fn).toHaveBeenCalledWith('hello', 42);
  });

  it('resets the timer on subsequent calls', () => {
    const fn = jest.fn();
    const debouncedFn = debounce(fn, 300);

    debouncedFn();
    jest.advanceTimersByTime(200);
    debouncedFn(); // Reset timer
    jest.advanceTimersByTime(200);
    expect(fn).not.toHaveBeenCalled(); // Should not have fired yet

    jest.advanceTimersByTime(100); // Now 300ms since last call
    expect(fn).toHaveBeenCalledTimes(1);
  });

  it('only fires once for rapid successive calls', () => {
    const fn = jest.fn();
    const debouncedFn = debounce(fn, 300);

    for (let i = 0; i < 10; i++) {
      debouncedFn();
    }
    jest.advanceTimersByTime(300);

    expect(fn).toHaveBeenCalledTimes(1);
  });
});

describe('getMicrophoneErrorMessage', () => {
  const makeError = (name: string, message = 'raw error') => {
    const error = new Error(message);
    error.name = name;
    return error;
  };

  it('maps common microphone errors to clear messages', () => {
    expect(getMicrophoneErrorMessage(makeError('NotAllowedError'))).toBe(
      'Microphone access denied. Please allow microphone access in your browser settings.',
    );
    expect(getMicrophoneErrorMessage(makeError('NotFoundError'))).toBe(
      'No microphone found. Please connect a microphone and try again.',
    );
    expect(getMicrophoneErrorMessage(makeError('NotReadableError'))).toBe(
      'Microphone is already in use by another application.',
    );
    expect(getMicrophoneErrorMessage(makeError('OverconstrainedError'))).toBe(
      'No microphone matches the specified constraints.',
    );
    expect(getMicrophoneErrorMessage(makeError('TypeError'))).toBe(
      'Microphone access is not available in this context.',
    );
  });

  it('returns the error message for other errors and a fallback for non-errors', () => {
    expect(getMicrophoneErrorMessage(makeError('SecurityError', 'Blocked by browser'))).toBe(
      'Blocked by browser',
    );
    expect(getMicrophoneErrorMessage('not an error')).toBe(
      'Failed to access microphone.',
    );
  });
});

describe('normalizeNumberArray', () => {
  it('keeps a valid value in range', () => {
    expect(normalizeNumberArray([25], 15, 5, 40)).toEqual([25]);
  });

  it('clamps values outside the range', () => {
    expect(normalizeNumberArray([100], 15, 5, 40)).toEqual([40]);
    expect(normalizeNumberArray([1], 15, 5, 40)).toEqual([5]);
  });

  it('returns the fallback for invalid values', () => {
    expect(normalizeNumberArray(undefined, 15, 5, 40)).toEqual([15]);
    expect(normalizeNumberArray([], 15, 5, 40)).toEqual([15]);
    expect(normalizeNumberArray(['bad'], 15, 5, 40)).toEqual([15]);
  });
});
