/**
 * @jest-environment jsdom
 */
import { renderHook } from '@testing-library/react';
import {
  acquireSharedAudioContext,
  closeAudioContext,
  createTemporaryAudioContext,
  releaseSharedAudioContext,
  resetSharedAudioContext,
  retainSharedAudioContext,
} from '@/lib/audio-context';
import { useAudioContext } from '@/lib/useAudioContext';

function createMockContext(state: AudioContextState = 'running') {
  return {
    state,
    close: jest.fn().mockResolvedValue(undefined),
    resume: jest.fn().mockResolvedValue(undefined),
    createAnalyser: jest.fn().mockReturnValue({
      fftSize: 0,
      frequencyBinCount: 256,
      connect: jest.fn(),
      disconnect: jest.fn(),
    }),
  } as unknown as AudioContext;
}

describe('audio-context manager', () => {
  let contexts: AudioContext[];
  let AudioContextMock: jest.Mock;

  beforeEach(() => {
    resetSharedAudioContext();
    contexts = [];
    AudioContextMock = jest.fn(() => {
      const context = createMockContext();
      contexts.push(context);
      return context;
    });
    const windowWithAudio = window as unknown as {
      AudioContext: unknown;
      webkitAudioContext?: unknown;
    };
    windowWithAudio.AudioContext = AudioContextMock;
    windowWithAudio.webkitAudioContext = undefined;
  });

  afterEach(() => {
    resetSharedAudioContext();
    jest.restoreAllMocks();
  });

  it('reuses one shared AudioContext', () => {
    const first = acquireSharedAudioContext();
    const second = acquireSharedAudioContext();

    expect(first).not.toBeNull();
    expect(second).toBe(first);
    expect(AudioContextMock).toHaveBeenCalledTimes(1);
  });

  it('closes the shared context when the last user releases it', () => {
    const context = acquireSharedAudioContext();
    retainSharedAudioContext();
    retainSharedAudioContext();

    releaseSharedAudioContext();
    expect(context?.close).not.toHaveBeenCalled();
    expect(acquireSharedAudioContext()).toBe(context);

    releaseSharedAudioContext();
    expect(context?.close).toHaveBeenCalledTimes(1);

    // A new user gets a fresh context.
    const next = acquireSharedAudioContext();
    expect(next).not.toBe(context);
    expect(AudioContextMock).toHaveBeenCalledTimes(2);
  });

  it('creates a new temporary context for each call', () => {
    const first = createTemporaryAudioContext();
    const second = createTemporaryAudioContext();

    expect(first).not.toBeNull();
    expect(second).not.toBeNull();
    expect(first).not.toBe(second);
    expect(AudioContextMock).toHaveBeenCalledTimes(2);
  });

  it('closes a context only when it is still open', () => {
    const running = createMockContext('running');
    closeAudioContext(running);
    closeAudioContext(running);
    expect(running.close).toHaveBeenCalledTimes(1);

    const closed = createMockContext('closed');
    closeAudioContext(closed);
    expect(closed.close).not.toHaveBeenCalled();

    closeAudioContext(null);
    closeAudioContext(undefined);
  });

  it('handles a close that throws or returns no promise', () => {
    const throwing = {
      state: 'running',
      close: jest.fn(() => {
        throw new Error('already closed');
      }),
    } as unknown as AudioContext;
    expect(() => closeAudioContext(throwing)).not.toThrow();

    const syncClose = {
      state: 'running',
      close: jest.fn(),
    } as unknown as AudioContext;
    expect(() => closeAudioContext(syncClose)).not.toThrow();
    expect(syncClose.close).toHaveBeenCalledTimes(1);
  });

  it('returns null when the browser has no AudioContext', () => {
    const windowWithAudio = window as unknown as {
      AudioContext?: unknown;
      webkitAudioContext?: unknown;
    };
    windowWithAudio.AudioContext = undefined;
    windowWithAudio.webkitAudioContext = undefined;

    expect(acquireSharedAudioContext()).toBeNull();
    expect(createTemporaryAudioContext()).toBeNull();
  });
});

describe('useAudioContext', () => {
  let AudioContextMock: jest.Mock;

  beforeEach(() => {
    resetSharedAudioContext();
    AudioContextMock = jest.fn(() => createMockContext());
    const windowWithAudio = window as unknown as {
      AudioContext: unknown;
      webkitAudioContext?: unknown;
    };
    windowWithAudio.AudioContext = AudioContextMock;
    windowWithAudio.webkitAudioContext = undefined;
  });

  afterEach(() => {
    resetSharedAudioContext();
    jest.restoreAllMocks();
  });

  it('shares one context between components and closes it after unmount', () => {
    const first = renderHook(() => useAudioContext());
    const second = renderHook(() => useAudioContext({ createAnalyser: true }));

    const firstContext = first.result.current.initAudioContext();
    const secondContext = second.result.current.initAudioContext();

    expect(firstContext).not.toBeNull();
    expect(secondContext).toBe(firstContext);
    expect(AudioContextMock).toHaveBeenCalledTimes(1);
    expect(second.result.current.analyserRef.current).not.toBeNull();

    const close = (firstContext as unknown as { close: jest.Mock }).close;

    first.unmount();
    expect(close).not.toHaveBeenCalled();

    second.unmount();
    expect(close).toHaveBeenCalledTimes(1);
  });
});
