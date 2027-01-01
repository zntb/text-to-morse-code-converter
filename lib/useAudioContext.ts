'use client';

import { useRef, useCallback, useEffect } from 'react';
import { AUDIO_CONFIG } from '@/lib/constants';
import {
  acquireSharedAudioContext,
  releaseSharedAudioContext,
  retainSharedAudioContext,
} from '@/lib/audio-context';

interface UseAudioContextOptions {
  /** Whether to create an AnalyserNode alongside the AudioContext */
  createAnalyser?: boolean;
}

interface UseAudioContextReturn {
  /** Initialize (or return existing) AudioContext. Returns null on failure. */
  initAudioContext: () => AudioContext | null;
  /** The AnalyserNode, or null if createAnalyser was false or init not called yet */
  analyserRef: React.RefObject<AnalyserNode | null>;
}

/**
 * Shared hook for using the page AudioContext.
 *
 * - Reuses one shared AudioContext across components (with webkit fallback).
 * - Optionally creates an AnalyserNode (for waveform visualization).
 * - Keeps the shared context open while any component uses it and closes it
 *   when the last component unmounts.
 */
export function useAudioContext(
  options: UseAudioContextOptions = {},
): UseAudioContextReturn {
  const { createAnalyser = false } = options;

  const analyserRef = useRef<AnalyserNode | null>(null);

  const initAudioContext = useCallback(() => {
    const context = acquireSharedAudioContext();
    if (!context) return null;

    // Create analyser only once if requested
    if (createAnalyser && !analyserRef.current) {
      try {
        analyserRef.current = context.createAnalyser();
        analyserRef.current.fftSize = AUDIO_CONFIG.FFT_SIZE;
      } catch (error) {
        console.error('Failed to create AnalyserNode:', error);
        analyserRef.current = null;
      }
    }

    return context;
  }, [createAnalyser]);

  // Hold the shared context while this component is mounted.
  useEffect(() => {
    retainSharedAudioContext();
    return () => {
      releaseSharedAudioContext();
    };
  }, []);

  return { initAudioContext, analyserRef };
}
