/* eslint-disable @typescript-eslint/no-unused-vars */
'use client';

import {
  useState,
  useRef,
  useCallback,
  useMemo,
  useEffect,
  useLayoutEffect,
} from 'react';

import { Card, CardContent, CardHeader } from '@/components/ui/card';
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from '@/components/ui/sheet';

import { Volume2, Settings2, Smartphone } from 'lucide-react';
import {
  buildMorse,
  convertToText,
  getUnsupportedCharacters,
} from '@/lib/morse-conversion';

import { AudioInputMode } from './conversion-mode-toggle';
import PresetButtons, { BUILT_IN_PRESETS } from './PresetButtons';
import ConverterHeader from './ConverterHeader';
import MorseToTextConverter from './MorseToTextConverter';
import ConverterFooter from './ConverterFooter';
import MorseTextDisplay from './MorseTextDisplay';
import MorseOutputDisplay from './MorseOutputDisplay';
import ControlPanel from './ControlPanel';
import WaveformCanvas from './WaveformCanvas';
import PracticeQuiz from './PracticeQuiz';
import PlaybackProgress from './PlaybackProgress';
import CharacterReferenceTable from './CharacterReferenceTable';
import QCodeTable from './QCodeTable';
import StatusNotice from './StatusNotice';
import StationProfileForm from './StationProfileForm';
import {
  debounce,
  sleep,
  getMicrophoneErrorMessage,
  normalizeNumberArray,
} from '@/lib/utils';
import type { StatusNotice as StatusNoticeType } from '@/lib/types';
import {
  applyStationProfile,
  DEFAULT_STATION_PROFILE,
  normalizeStationProfile,
  type StationProfile,
} from '@/lib/station-profile';
import { useConversionHistory } from '@/lib/useConversionHistory';
import HistoryDropdown from '@/components/HistoryDropdown';
import {
  AUDIO_CONFIG,
  AUDIO_SLIDER_CONFIG,
  TIMING_CONFIG,
  getGain,
  calculateTiming,
  isFlashRateSafe,
} from '@/lib/constants';
import { useAudioContext } from '@/lib/useAudioContext';
import { playTone as playToneAudio } from '@/lib/playTone';
import { audioBufferToWav } from '@/lib/audio-utils';
import { useLocalStorage } from '@/lib/useLocalStorage';
import {
  createPreset,
  isDuplicatePresetName,
  movePreset,
  renamePreset,
  sanitizeCustomPresets,
} from '@/lib/presets';

export default function Converter() {
  // --- State Management ---
  const [inputText, setInputText] = useState('');
  const [isPlaying, setIsPlaying] = useState(false);
  // Speed, tone, and volume are saved on this device.
  const [storedSpeed, setStoredSpeed] = useLocalStorage<number[]>(
    'morse-speed',
    [15],
  );
  const speed = useMemo(
    () =>
      normalizeNumberArray(
        storedSpeed,
        15,
        AUDIO_SLIDER_CONFIG.speed.min,
        AUDIO_SLIDER_CONFIG.speed.max,
      ),
    [storedSpeed],
  );
  const setSpeed = setStoredSpeed;
  const [repeat, setRepeat] = useState(false);
  const [highlightIndex, setHighlightIndex] = useState<number | null>(null);
  const [currentTextIndex, setCurrentTextIndex] = useState<number | null>(null);
  const [currentDotDashType, setCurrentDotDashType] = useState<
    'dot' | 'dash' | null
  >(null);
  const [isFlashing, setIsFlashing] = useState(false);
  const [flashingEnabled, setFlashingEnabled] = useLocalStorage<boolean>(
    'morse-flashing-enabled',
    true,
  );
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);
  const [notice, setNotice] = useState<StatusNoticeType | null>(null);
  const [micError, setMicError] = useState<string | null>(null);
  const [storedProfile, setStoredProfile] = useLocalStorage<unknown>(
    'morse-station-profile',
    DEFAULT_STATION_PROFILE,
  );
  const profile = useMemo(
    () => normalizeStationProfile(storedProfile),
    [storedProfile],
  );
  const [storedFrequency, setStoredFrequency] = useLocalStorage<number[]>(
    'morse-frequency',
    [600],
  );
  const frequency = useMemo(
    () =>
      normalizeNumberArray(
        storedFrequency,
        600,
        AUDIO_SLIDER_CONFIG.frequency.min,
        AUDIO_SLIDER_CONFIG.frequency.max,
      ),
    [storedFrequency],
  );
  const setFrequency = setStoredFrequency;
  const [storedVolume, setStoredVolume] = useLocalStorage<number[]>(
    'morse-volume',
    [20],
  );
  const volume = useMemo(
    () =>
      normalizeNumberArray(
        storedVolume,
        20,
        AUDIO_SLIDER_CONFIG.volume.min,
        AUDIO_SLIDER_CONFIG.volume.max,
      ),
    [storedVolume],
  );
  const setVolume = setStoredVolume;
  const [waveform, setWaveform] = useState<
    'sine' | 'square' | 'sawtooth' | 'triangle'
  >('sine');
  const [showControls, setShowControls] = useState(true);
  const [showSettingsSheet, setShowSettingsSheet] = useState(false);
  const [showReferenceSheet, setShowReferenceSheet] = useState(false);

  // Conversion mode state
  const [conversionMode, setConversionMode] = useState<
    'text-to-morse' | 'morse-to-text' | 'practice'
  >('text-to-morse');
  const [audioInputMode, setAudioInputMode] =
    useState<AudioInputMode>('microphone');
  const [isListening, setIsListening] = useState(false);
  const [morseInput, setMorseInput] = useState('');

  // Microphone device selection
  const [audioDevices, setAudioDevices] = useState<MediaDeviceInfo[]>([]);
  const [selectedDeviceId, setSelectedDeviceId] = useLocalStorage<string>('morse-selected-device', '');

  // Test Microphone state
  const [isTestingMic, setIsTestingMic] = useState(false);
  const [testMicError, setTestMicError] = useState<string | null>(null);
  const [audioLevel, setAudioLevel] = useState(0);

  // Custom presets state (persisted to localStorage)
  const [storedCustomPresets, setCustomPresets] = useLocalStorage<unknown>(
    'morse-custom-presets',
    [],
  );
  const customPresets = useMemo(
    () => sanitizeCustomPresets(storedCustomPresets),
    [storedCustomPresets],
  );
  const [showPresetInput, setShowPresetInput] = useState(false);
  const [newPresetName, setNewPresetName] = useState('');
  const [newPresetText, setNewPresetText] = useState('');

  // Session statistics state
  const [sessionStats, setSessionStats] = useState({
    totalCharactersPlayed: 0,
    totalTimeSpent: 0, // in seconds
  });

  // Farnsworth timing state
  const [useFarnsworthTiming, setUseFarnsworthTiming] = useState(false);

  // History state for recent conversions
  const { history, addToHistory, removeFromHistory, clearHistory } =
    useConversionHistory();

  // Track session time
  useEffect(() => {
    let interval: NodeJS.Timeout | null = null;

    if (isPlaying) {
      interval = setInterval(() => {
        setSessionStats(prev => ({
          ...prev,
          totalTimeSpent: prev.totalTimeSpent + 1,
        }));
      }, 1000);
    }

    return () => {
      if (interval) {
        clearInterval(interval);
      }
    };
  }, [isPlaying]);

  // Save custom preset. Reject duplicate names (ignoring case).
  const saveCustomPreset = useCallback(
    (name: string, text: string) => {
      const trimmedName = name.trim();
      const trimmedText = text.trim();
      if (trimmedName && trimmedText) {
        setCustomPresets((prev: unknown) => {
          const current = sanitizeCustomPresets(prev);
          const existingNames = [
            ...BUILT_IN_PRESETS.map(preset => preset.name),
            ...current.map(preset => preset.name),
          ];
          if (isDuplicatePresetName(trimmedName, existingNames)) {
            return current;
          }
          return [
            ...current,
            createPreset(trimmedName, trimmedText, `custom-${Date.now()}`),
          ];
        });
      }
      setNewPresetName('');
      setNewPresetText('');
      setShowPresetInput(false);
    },
    [setCustomPresets],
  );

  // Delete custom preset
  const deleteCustomPreset = useCallback(
    (id: string) => {
      setCustomPresets((prev: unknown) =>
        sanitizeCustomPresets(prev).filter(preset => preset.id !== id),
      );
    },
    [setCustomPresets],
  );

  // Rename a custom preset. Reject duplicate names (ignoring case).
  const renameCustomPreset = useCallback(
    (id: string, name: string) => {
      const trimmedName = name.trim();
      if (!trimmedName) return;
      setCustomPresets((prev: unknown) => {
        const current = sanitizeCustomPresets(prev);
        const otherNames = [
          ...BUILT_IN_PRESETS.map(preset => preset.name),
          ...current
            .filter(preset => preset.id !== id)
            .map(preset => preset.name),
        ];
        if (isDuplicatePresetName(trimmedName, otherNames)) return current;
        return renamePreset(current, id, trimmedName);
      });
    },
    [setCustomPresets],
  );

  // Move a custom preset left (-1) or right (1)
  const moveCustomPreset = useCallback(
    (id: string, direction: -1 | 1) => {
      setCustomPresets((prev: unknown) =>
        movePreset(sanitizeCustomPresets(prev), id, direction),
      );
    },
    [setCustomPresets],
  );

  // Update one field of the saved station profile
  const updateProfileField = useCallback(
    (field: keyof StationProfile, value: string) => {
      setStoredProfile((prev: unknown) => ({
        ...normalizeStationProfile(prev),
        [field]: value,
      }));
    },
    [setStoredProfile],
  );

  // Apply preset message and fill in station profile placeholders
  const applyPreset = useCallback(
    (text: string) => {
      setInputText(applyStationProfile(text, profile));
    },
    [profile],
  );

  // Audio recognition state
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const audioInputRef = useRef<AudioContext | null>(null);
  const analyserDecodeRef = useRef<AnalyserNode | null>(null);
  const recognitionRef = useRef<number | null>(null);
  const audioBufferRef = useRef<number[]>([]);
  const lastSignalTimeRef = useRef<number>(0);
  const currentDotDashRef = useRef<string>('');
  const selectedDeviceIdRef = useRef<string>('');
  const isListeningRef = useRef(false);

  // Test Microphone refs
  const testMicStreamRef = useRef<MediaStream | null>(null);
  const testMicAnalyserRef = useRef<AnalyserNode | null>(null);
  const testMicAudioContextRef = useRef<AudioContext | null>(null);
  const testMicAnimationRef = useRef<number | null>(null);
  const isTestingMicRef = useRef(false);

  // --- Audio Context (shared hook) ---
  const { initAudioContext, analyserRef } = useAudioContext({ createAnalyser: true });

  // --- Refs ---
  const noticeIdRef = useRef(0);
  const inputTextRef = useRef('');
  const isPlayingRef = useRef(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const charactersPlayedThisRunRef = useRef(0);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const highlightRef = useRef<HTMLSpanElement>(null);
  const textContainerRef = useRef<HTMLDivElement>(null);
  const textHighlightRef = useRef<HTMLSpanElement>(null);
  const playbackAbortControllerRef = useRef<AbortController | null>(null);

  // --- Debounced Input Handler ---
  const debouncedSetInputText = useMemo(
    () => debounce((text: string) => setInputText(text), 300),
    [],
  );

  // Cleanup on unmount (hook handles AudioContext cleanup)
  useEffect(() => {
    return () => {
      playbackAbortControllerRef.current?.abort();
    };
  }, []);

  // Keep the latest input text for reset/undo handlers
  useEffect(() => {
    inputTextRef.current = inputText;
  }, [inputText]);

  // Detect the system reduced-motion setting
  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => setPrefersReducedMotion(mediaQuery.matches);
    update();
    mediaQuery.addEventListener?.('change', update);
    return () => mediaQuery.removeEventListener?.('change', update);
  }, []);

  // Visible status and error messages
  const showNotice = useCallback(
    (data: Omit<StatusNoticeType, 'id'>) => {
      noticeIdRef.current += 1;
      setNotice({ ...data, id: noticeIdRef.current });
    },
    [],
  );

  const notifyError = useCallback(
    (message: string) => {
      showNotice({ type: 'error', message });
    },
    [showNotice],
  );

  const handleDismissNotice = useCallback(() => setNotice(null), []);

  // --- Morse Code Conversion ---
  // Uses imported pure functions from lib/morse-conversion.ts
  const decodedText = useMemo(() => convertToText(morseInput), [morseInput]);

  // --- Enumerate Audio Devices ---
  // Never asks for microphone access unless requirePermission is true.
  // Permission is requested only after a user action (for example Refresh).
  const enumerateAudioDevices = useCallback(
    async (requirePermission = false) => {
      if (typeof navigator === 'undefined' || !navigator.mediaDevices) {
        notifyError('Audio devices are not available in this browser.');
        return;
      }

      let stream: MediaStream | null = null;
      try {
        if (requirePermission) {
          stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        }

        const devices = await navigator.mediaDevices.enumerateDevices();
        const audioInputs = devices.filter(
          device => device.kind === 'audioinput',
        );
        setAudioDevices(audioInputs);

        // Keep the saved device if it is still available, otherwise use the first.
        if (audioInputs.length > 0) {
          setSelectedDeviceId(prevId => {
            if (prevId && audioInputs.some(d => d.deviceId === prevId)) {
              return prevId;
            }
            return prevId || audioInputs[0].deviceId;
          });
        }
      } catch (error) {
        console.error('Failed to enumerate audio devices:', error);
        if (requirePermission) {
          notifyError(getMicrophoneErrorMessage(error));
        }
        setAudioDevices([]);
        setSelectedDeviceId('');
      } finally {
        // Release the microphone as soon as the device list is known.
        if (stream) {
          stream.getTracks().forEach(track => track.stop());
        }
      }
    },
    [setSelectedDeviceId, notifyError],
  );

  // List devices on mount and when devices change. No permission prompt here.
  useEffect(() => {
    // Device listing is an external system sync, so it is safe to run on mount.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    enumerateAudioDevices(false);

    const mediaDevices = navigator.mediaDevices;
    if (!mediaDevices) return;

    const handleDeviceChange = () => {
      enumerateAudioDevices(false);
    };
    mediaDevices.addEventListener('devicechange', handleDeviceChange);

    return () => {
      mediaDevices.removeEventListener('devicechange', handleDeviceChange);
    };
  }, [enumerateAudioDevices]);

  // --- Real-time Audio Recognition for Morse Decoding ---
  const startAudioRecognition = useCallback(async () => {
    setMicError(null);
    try {
      if (!navigator.mediaDevices) {
        throw new Error('Microphone access is not available in this browser.');
      }
      // Get audio stream from selected device using ref
      const deviceId = selectedDeviceIdRef.current;

      // Professional microphone constraints for accurate Morse code detection
      const audioConstraints: MediaStreamConstraints = {
        audio: deviceId
          ? {
              deviceId,
              echoCancellation: false,
              noiseSuppression: false,
              autoGainControl: false,
              sampleRate: 44100,
              channelCount: 1,
            }
          : {
              echoCancellation: false,
              noiseSuppression: false,
              autoGainControl: false,
              sampleRate: 44100,
              channelCount: 1,
            },
      };
      const stream = await navigator.mediaDevices.getUserMedia(
        audioConstraints,
      );
      mediaStreamRef.current = stream;

      // Create audio context for analysis with professional settings
      const audioContext = new (window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext)();
      audioInputRef.current = audioContext;

      // Resume the audio context (required in modern browsers)
      if (audioContext.state === 'suspended') {
        await audioContext.resume();
      }

      // Verify audio context is running
      if (audioContext.state !== 'running') {
        throw new Error(
          `AudioContext is not running. State: ${audioContext.state}`,
        );
      }

      // Create analyser node with professional settings
      const analyser = audioContext.createAnalyser();
      analyser.fftSize = 512;
      analyser.smoothingTimeConstant = 0.8;
      analyser.minDecibels = -90;
      analyser.maxDecibels = -10;
      analyserDecodeRef.current = analyser;

      // Connect microphone to analyser
      const source = audioContext.createMediaStreamSource(stream);
      // Add a gain node for better control
      const gainNode = audioContext.createGain();
      gainNode.gain.value = 1.0; // No gain adjustment
      source.connect(gainNode);
      gainNode.connect(analyser);

      // Calibrate ambient noise floor
      const calibrateNoiseFloor = () => {
        if (!analyserDecodeRef.current) return 0.02; // default fallback

        // Use fftSize (not frequencyBinCount) for getByteTimeDomainData
        const fftSize = analyserDecodeRef.current.fftSize;
        const dataArray = new Uint8Array(fftSize);
        // Take 10 samples and average for noise floor
        let noiseFloor = 0;
        for (let s = 0; s < 10; s++) {
          analyserDecodeRef.current.getByteTimeDomainData(dataArray);
          let rms = 0;
          for (let i = 0; i < dataArray.length; i++) {
            const v = (dataArray[i] - 128) / 128;
            rms += v * v;
          }
          rms = Math.sqrt(rms / dataArray.length);
          noiseFloor += rms;
        }
        noiseFloor /= 10;
        // Return a threshold 3x the noise floor, minimum 0.02
        return Math.max(0.02, noiseFloor * 3);
      };

      // Calibrate on start
      const signalThreshold = calibrateNoiseFloor();

      // Initialize buffers
      audioBufferRef.current = [];
      currentDotDashRef.current = '';
      lastSignalTimeRef.current = Date.now();

      const detectMorse = () => {
        if (!analyserDecodeRef.current || !isListeningRef.current) return;

        // --- Use time-domain (RMS) energy detection ---
        // This works for ANY audio input (voice, tapping, tones) unlike frequency-domain
        const timeData = new Uint8Array(
          analyserDecodeRef.current.fftSize,
        );
        analyserDecodeRef.current.getByteTimeDomainData(timeData);

        let sumSquares = 0;
        for (let i = 0; i < timeData.length; i++) {
          const v = (timeData[i] - 128) / 128;
          sumSquares += v * v;
        }
        const rms = Math.sqrt(sumSquares / timeData.length);

        // Also check frequency data for low-frequency noise filtering
        // This helps distinguish voice/tapping from constant background hum
        const freqData = new Uint8Array(
          analyserDecodeRef.current.frequencyBinCount,
        );
        analyserDecodeRef.current.getByteFrequencyData(freqData);

        // Sum energy across all frequencies (broadband detection)
        let freqSum = 0;
        for (let i = 0; i < freqData.length; i++) {
          freqSum += freqData[i];
        }
        const freqAvg = freqSum / freqData.length;

        // Combined detection: use RMS primarily, with frequency confirmation
        // A signal is present when RMS exceeds threshold AND there's frequency energy
        const hasSignal = rms > signalThreshold && freqAvg > 15;

        const now = Date.now();
        const timeSinceLastSignal = now - lastSignalTimeRef.current;

        // Timing thresholds (in ms) - derived from standard Morse timing
        // At 20 WPM: dot=60ms, dash=180ms, element gap=60ms, letter gap=180ms, word gap=420ms
        // We use slightly relaxed thresholds for better user experience
        const dotMinThreshold = 30; // Minimum duration to qualify as intentional signal
        const dashThreshold = 150; // Duration above which is a dash (vs dot)
        const elementGapThreshold = 120; // Gap between dots/dashes within a letter
        const letterGapThreshold = 280; // Gap between letters
        const wordGapThreshold = 600; // Gap between words

        if (hasSignal) {
          // Signal detected - record start time
          if (audioBufferRef.current.length === 0) {
            audioBufferRef.current.push(now);
          }
        } else {
          // No signal detected
          if (audioBufferRef.current.length === 1) {
            // A signal just ended - classify it
            const signalDuration = now - audioBufferRef.current[0];

            if (signalDuration >= dotMinThreshold) {
              if (signalDuration < dashThreshold) {
                currentDotDashRef.current += '.';
              } else {
                currentDotDashRef.current += '-';
              }
            }

            audioBufferRef.current = [];
            lastSignalTimeRef.current = now;
          } else if (
            audioBufferRef.current.length === 0 &&
            currentDotDashRef.current.length > 0
          ) {
            // --- Gap detection: classify silence between signals ---
            // IMPORTANT: Always commit the accumulated characters FIRST,
            // then add the appropriate separator.
            // This fixes the bug where the last character of a letter was lost.
            
            if (timeSinceLastSignal > wordGapThreshold) {
              // Word gap: commit current letter + word separator
              setMorseInput(prev => prev + currentDotDashRef.current + ' / ');
              currentDotDashRef.current = '';
            } else if (timeSinceLastSignal > letterGapThreshold) {
              // Letter gap: commit current letter + space
              setMorseInput(prev => prev + currentDotDashRef.current + ' ');
              currentDotDashRef.current = '';
            } else if (timeSinceLastSignal > elementGapThreshold) {
              // Element gap (within a letter): commit current element only
              setMorseInput(prev => prev + currentDotDashRef.current);
              currentDotDashRef.current = '';
            }
          }
        }

        if (isListeningRef.current) {
          recognitionRef.current = requestAnimationFrame(detectMorse);
        }
      };

      setIsListening(true);
      isListeningRef.current = true;
      detectMorse();

      // Device labels are available now that permission is granted.
      enumerateAudioDevices(false);
    } catch (error) {
      console.error('Failed to start audio recognition:', error);
      // Release any microphone or audio context opened before the failure.
      if (mediaStreamRef.current) {
        mediaStreamRef.current.getTracks().forEach(track => track.stop());
        mediaStreamRef.current = null;
      }
      if (audioInputRef.current && audioInputRef.current.state !== 'closed') {
        audioInputRef.current.close();
        audioInputRef.current = null;
      }
      analyserDecodeRef.current = null;
      isListeningRef.current = false;
      setIsListening(false);
      const message = getMicrophoneErrorMessage(error);
      setMicError(message);
      notifyError(message);
    }
  }, [enumerateAudioDevices, notifyError]);

  // Sync selectedDeviceId and isListening with refs
  useEffect(() => {
    selectedDeviceIdRef.current = selectedDeviceId;
  }, [selectedDeviceId]);



  useEffect(() => {
    isListeningRef.current = isListening;
  }, [isListening]);

  useEffect(() => {
    isTestingMicRef.current = isTestingMic;
  }, [isTestingMic]);

  // --- Test Microphone Functions ---
  const startTestMicrophone = useCallback(async () => {
    try {
      setTestMicError(null);
      setAudioLevel(0);

      const deviceId = selectedDeviceIdRef.current;
      console.log('Starting test microphone with deviceId:', deviceId);

      // Get microphone stream - use selected device
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: deviceId ? { deviceId: { exact: deviceId } } : true,
      });
      testMicStreamRef.current = stream;

      // Verify stream tracks are active
      const tracks = stream.getTracks();
      console.log('Stream tracks:', tracks.length);
      for (const track of tracks) {
        console.log('Track:', {
          kind: track.kind,
          label: track.label,
          enabled: track.enabled,
          muted: track.muted,
          readyState: track.readyState,
        });
      }

      // Create audio context
      const audioContext = new (window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext)();
      testMicAudioContextRef.current = audioContext;

      // Resume audio context
      if (audioContext.state === 'suspended') {
        await audioContext.resume();
      }
      console.log('AudioContext state:', audioContext.state);

      // Create analyser
      const analyser = audioContext.createAnalyser();
      analyser.fftSize = 2048;
      analyser.smoothingTimeConstant = 0.5;
      testMicAnalyserRef.current = analyser;

      // Connect stream to analyser
      const source = audioContext.createMediaStreamSource(stream);
      source.connect(analyser);

      // Wait a bit for stream to initialize before reading
      await new Promise(resolve => setTimeout(resolve, 100));

      let frameCount = 0;
      const updateAudioLevel = () => {
        if (!testMicAnalyserRef.current || !isTestingMicRef.current) return;

        frameCount++;

        const dataArray = new Uint8Array(testMicAnalyserRef.current.fftSize);
        testMicAnalyserRef.current.getByteTimeDomainData(dataArray);

        // Check if we're getting actual data (not all 128)
        let sumSquares = 0;
        let nonSilentSamples = 0;
        for (let i = 0; i < dataArray.length; i++) {
          const v = (dataArray[i] - 128) / 128;
          sumSquares += v * v;
          if (dataArray[i] !== 128) nonSilentSamples++;
        }
        const rms = Math.sqrt(sumSquares / dataArray.length);

        if (frameCount <= 10) {
          console.log(
            `Frame ${frameCount}: RMS=${rms.toFixed(
              4,
            )}, nonSilent=${nonSilentSamples}/${dataArray.length}`,
          );
        }

        // Convert RMS to 0-100 with low sensitivity
        // RMS values around 0.005-0.02 for normal speech
        const level = Math.min(100, Math.round(rms * 400));
        setAudioLevel(level);

        if (isTestingMicRef.current) {
          testMicAnimationRef.current = requestAnimationFrame(updateAudioLevel);
        }
      };

      setIsTestingMic(true);
      isTestingMicRef.current = true;
      updateAudioLevel();
    } catch (error) {
      console.error('Failed to start test microphone:', error);
      setTestMicError(getMicrophoneErrorMessage(error));
      setIsTestingMic(false);
    }
  }, []);

  const stopTestMicrophone = useCallback(() => {
    isTestingMicRef.current = false;
    setIsTestingMic(false);
    setAudioLevel(0);

    if (testMicAnimationRef.current) {
      cancelAnimationFrame(testMicAnimationRef.current);
      testMicAnimationRef.current = null;
    }

    if (testMicStreamRef.current) {
      testMicStreamRef.current.getTracks().forEach(track => track.stop());
      testMicStreamRef.current = null;
    }

    if (
      testMicAudioContextRef.current &&
      testMicAudioContextRef.current.state !== 'closed'
    ) {
      testMicAudioContextRef.current.close();
      testMicAudioContextRef.current = null;
    }

    testMicAnalyserRef.current = null;
  }, []);

  // Cleanup test microphone on unmount
  useEffect(() => {
    return () => {
      stopTestMicrophone();
    };
  }, [stopTestMicrophone]);

  const stopAudioRecognition = useCallback(() => {
    isListeningRef.current = false;
    setIsListening(false);

    if (recognitionRef.current) {
      cancelAnimationFrame(recognitionRef.current);
      recognitionRef.current = null;
    }

    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach(track => track.stop());
      mediaStreamRef.current = null;
    }

    if (audioInputRef.current && audioInputRef.current.state !== 'closed') {
      audioInputRef.current.close();
      audioInputRef.current = null;
    }

    analyserDecodeRef.current = null;
  }, []);

  // Cleanup audio recognition on unmount
  useEffect(() => {
    return () => {
      stopAudioRecognition();
    };
  }, [stopAudioRecognition]);

  // Change mode and release the microphone when leaving Morse-to-text mode.
  const handleModeChange = useCallback(
    (mode: 'text-to-morse' | 'morse-to-text' | 'practice') => {
      if (mode !== 'morse-to-text') {
        stopAudioRecognition();
        stopTestMicrophone();
        setMicError(null);
      }
      setConversionMode(mode);
    },
    [stopAudioRecognition, stopTestMicrophone],
  );

  // Handle history item selection
  const handleHistorySelect = useCallback(
    (item: {
      input: string;
      output: string;
      mode: 'text-to-morse' | 'morse-to-text';
    }) => {
      if (item.mode === 'text-to-morse') {
        handleModeChange('text-to-morse');
        setInputText(item.input);
      } else {
        handleModeChange('morse-to-text');
        setMorseInput(item.output);
      }
    },
    [handleModeChange],
  );

  // Build Morse code and the Morse-index to text-index map.
  // Prosign tags such as <SK> become one Morse group.
  const { morse: morseCode, mapping: morseToTextMapping } = useMemo(
    () => buildMorse(inputText),
    [inputText],
  );

  const unsupportedChars = useMemo(
    () => getUnsupportedCharacters(inputText),
    [inputText],
  );

  // Save to history when input changes (debounced)
  const saveToHistoryDebounced = useMemo(
    () =>
      debounce(
        (
          text: string,
          output: string,
          mode: 'text-to-morse' | 'morse-to-text',
        ) => {
          if (text.trim()) {
            addToHistory(text, output, mode);
          }
        },
        2000,
      ),
    [addToHistory],
  );

  // Effect to save text-to-morse conversions to history
  useEffect(() => {
    if (inputText && morseCode) {
      saveToHistoryDebounced(inputText, morseCode, 'text-to-morse');
    }
  }, [inputText, morseCode, saveToHistoryDebounced]);

  // Effect to save morse-to-text conversions to history
  useEffect(() => {
    if (morseInput && decodedText) {
      saveToHistoryDebounced(morseInput, decodedText, 'morse-to-text');
    }
  }, [morseInput, decodedText, saveToHistoryDebounced]);

  // --- Scroll Management (Combined effects to prevent duplicate) ---
  const scrollToHighlight = useCallback(() => {
    if (
      highlightIndex === null ||
      !highlightRef.current ||
      !containerRef.current
    ) {
      return;
    }

    const container = containerRef.current;
    const highlight = highlightRef.current;
    const containerRect = container.getBoundingClientRect();
    const highlightRect = highlight.getBoundingClientRect();

    // Use getBoundingClientRect for more accurate positioning
    const isAbove = highlightRect.top < containerRect.top;
    const isBelow = highlightRect.bottom > containerRect.bottom;

    if (isAbove || isBelow) {
      highlight.scrollIntoView({
        behavior: 'smooth',
        block: 'center',
        inline: 'nearest',
      });
    }
  }, [highlightIndex]);

  useLayoutEffect(() => {
    scrollToHighlight();
  }, [scrollToHighlight]);

  // --- Enhanced Playback Logic ---
  // Pre-schedule all audio events for smooth, precise playback
  const playAllTonesScheduled = useCallback(
    async (
      morseString: string,
      timing: {
        dotDuration: number;
        dashDuration: number;
        letterGap: number;
        wordGap: number;
        elementGap: number;
      },
      abortSignal: AbortSignal,
    ): Promise<number> => {
      const context = initAudioContext();
      if (!context) throw new Error('AudioContext not available');

      if (context.state === 'suspended') {
        await context.resume();
      }

      if (abortSignal.aborted) return 0;

      const { dotDuration, dashDuration, letterGap, wordGap, elementGap } =
        timing;
      const gainValue = getGain(volume[0] / 100);
      const fadeTime = AUDIO_CONFIG.FADE_TIME;
      // Flash only when allowed and when the element rate is at or below 3 per second.
      const allowFlash =
        flashingEnabled &&
        !prefersReducedMotion &&
        isFlashRateSafe(dotDuration);

      // Build a schedule of events for UI updates
      interface ScheduleEvent {
        time: number;
        type: 'start' | 'end';
        morseIndex: number;
        textIndex: number | null;
        dotDashType: 'dot' | 'dash' | null;
      }

      const schedule: ScheduleEvent[] = [];
      let currentTime = context.currentTime + 0.05; // Small initial delay

      // Calculate total duration first
      let totalDurationSeconds = 0;
      for (let i = 0; i < morseString.length; i++) {
        const char = morseString[i];
        if (char === '.') {
          totalDurationSeconds += dotDuration + elementGap;
        } else if (char === '-') {
          totalDurationSeconds += dashDuration + elementGap;
        } else if (char === ' ') {
          totalDurationSeconds += letterGap - elementGap;
        } else if (char === '/') {
          totalDurationSeconds += wordGap - elementGap;
        }
      }

      // Build the schedule while calculating start times
      for (let i = 0; i < morseString.length; i++) {
        const char = morseString[i];
        const currentTextIdx = morseToTextMapping[i] ?? null;

        if (char === '.') {
          schedule.push({
            time: currentTime,
            type: 'start',
            morseIndex: i,
            textIndex: currentTextIdx,
            dotDashType: 'dot',
          });
          currentTime += dotDuration;
          schedule.push({
            time: currentTime,
            type: 'end',
            morseIndex: i,
            textIndex: currentTextIdx,
            dotDashType: 'dot',
          });
          currentTime += elementGap;
        } else if (char === '-') {
          schedule.push({
            time: currentTime,
            type: 'start',
            morseIndex: i,
            textIndex: currentTextIdx,
            dotDashType: 'dash',
          });
          currentTime += dashDuration;
          schedule.push({
            time: currentTime,
            type: 'end',
            morseIndex: i,
            textIndex: currentTextIdx,
            dotDashType: 'dash',
          });
          currentTime += elementGap;
        } else if (char === ' ') {
          currentTime += letterGap - elementGap;
        } else if (char === '/') {
          currentTime += wordGap - elementGap;
        }
      }

      // Now schedule all audio events upfront for precise timing
      const oscillators: OscillatorNode[] = [];
      const gainNodes: GainNode[] = [];

      // Master gain gives a soft start and limits all tones to one output path.
      const masterGain = context.createGain();
      const masterStart = context.currentTime;
      masterGain.gain.setValueAtTime(0, masterStart);
      masterGain.gain.linearRampToValueAtTime(
        1,
        masterStart + AUDIO_CONFIG.SOFT_START_TIME,
      );
      if (analyserRef.current) {
        masterGain.connect(analyserRef.current);
        analyserRef.current.connect(context.destination);
      } else {
        masterGain.connect(context.destination);
      }
      gainNodes.push(masterGain);

      // Calculate tone start times
      const toneStartTimes: number[] = [];
      let toneTime = context.currentTime + 0.05;
      for (let i = 0; i < morseString.length; i++) {
        const char = morseString[i];
        if (char === '.') {
          toneStartTimes.push(toneTime);
          toneTime += dotDuration + elementGap;
        } else if (char === '-') {
          toneStartTimes.push(toneTime);
          toneTime += dashDuration + elementGap;
        } else if (char === ' ') {
          toneTime += letterGap - elementGap;
        } else if (char === '/') {
          toneTime += wordGap - elementGap;
        }
      }

      // Create and schedule oscillators
      let toneIndex = 0;
      for (let i = 0; i < morseString.length; i++) {
        const char = morseString[i];
        if (char === '.' || char === '-') {
          const duration = char === '.' ? dotDuration : dashDuration;
          const toneStartTime = toneStartTimes[toneIndex];
          toneIndex++;

          const oscillator = context.createOscillator();
          const gainNode = context.createGain();

          oscillator.type = waveform;
          oscillator.frequency.setValueAtTime(frequency[0], toneStartTime);

          oscillator.connect(gainNode);
          gainNode.connect(masterGain);

          // Fade in/out
          gainNode.gain.setValueAtTime(0, toneStartTime);
          gainNode.gain.linearRampToValueAtTime(
            gainValue,
            toneStartTime + fadeTime,
          );
          gainNode.gain.linearRampToValueAtTime(
            gainValue,
            toneStartTime + duration - fadeTime,
          );
          gainNode.gain.linearRampToValueAtTime(0, toneStartTime + duration);

          oscillator.start(toneStartTime);
          oscillator.stop(toneStartTime + duration);

          oscillators.push(oscillator);
          gainNodes.push(gainNode);
        }
      }

      // Handle abort - stop all oscillators
      const cleanup = () => {
        oscillators.forEach(osc => {
          try {
            osc.stop();
            osc.disconnect();
          } catch (e) {
            // Ignore
          }
        });
        gainNodes.forEach(gain => {
          try {
            gain.disconnect();
          } catch (e) {
            // Ignore
          }
        });
        try {
          masterGain.disconnect();
        } catch (e) {
          // Ignore
        }
      };

      abortSignal.addEventListener('abort', cleanup);

      // Use requestAnimationFrame to sync UI with scheduled audio
      const startTime = context.currentTime;
      let eventIndex = 0;
      const isPlayingScheduled = true;

      const updateUI = () => {
        if (abortSignal.aborted || !isPlayingScheduled) {
          setCurrentDotDashType(null);
          setIsFlashing(false);
          setHighlightIndex(null);
          setCurrentTextIndex(null);
          return;
        }

        const currentAudioTime = context.currentTime;

        // Process all events that should have happened by now
        while (eventIndex < schedule.length) {
          const event = schedule[eventIndex];

          if (currentAudioTime >= event.time) {
            if (event.type === 'start') {
              setHighlightIndex(event.morseIndex);
              setCurrentTextIndex(event.textIndex);
              if (event.dotDashType) {
                setCurrentDotDashType(event.dotDashType);
                setIsFlashing(allowFlash);
              }
            } else if (event.type === 'end') {
              setCurrentDotDashType(null);
              setIsFlashing(false);
            }
            eventIndex++;
          } else {
            break;
          }
        }

        // Check if playback is complete
        if (schedule.length > 0) {
          const lastEvent = schedule[schedule.length - 1];
          if (currentAudioTime >= lastEvent.time) {
            setCurrentDotDashType(null);
            setIsFlashing(false);
            setHighlightIndex(null);
            setCurrentTextIndex(null);
            return;
          }
        }

        // Schedule next update
        if (isPlayingScheduled) {
          requestAnimationFrame(updateUI);
        }
      };

      requestAnimationFrame(updateUI);

      // Return a promise that resolves when playback is complete
      return new Promise<number>(resolve => {
        // Listen for abort
        const abortHandler = () => {
          resolve(0);
        };
        abortSignal.addEventListener('abort', abortHandler);

        // Resolve after total duration
        setTimeout(() => {
          abortSignal.removeEventListener('abort', abortHandler);
          resolve(totalDurationSeconds * 1000);
        }, totalDurationSeconds * 1000);
      });
    },
    [
      frequency,
      volume,
      waveform,
      flashingEnabled,
      prefersReducedMotion,
      initAudioContext,
      morseToTextMapping,
      analyserRef,
    ],
  );

  // Keep the playTone for simple single-tone playback (like in reference table)
  const playTone = useCallback(
    async (
      type: 'dot' | 'dash',
      duration: number,
      abortSignal?: AbortSignal,
    ): Promise<void> => {
      setCurrentDotDashType(type);
      setIsFlashing(flashingEnabled && !prefersReducedMotion);

      const context = initAudioContext();
      if (!context) throw new Error('AudioContext not available');

      if (context.state === 'suspended') {
        await context.resume();
      }

      if (abortSignal?.aborted) {
        setCurrentDotDashType(null);
        setIsFlashing(false);
        return;
      }

      await playToneAudio(context, type, {
        frequency: frequency[0],
        volume: volume[0],
        waveform,
        analyser: analyserRef.current,
        duration,
      });

      setIsFlashing(false);
      setCurrentDotDashType(null);
    },
    [
      frequency,
      volume,
      waveform,
      flashingEnabled,
      prefersReducedMotion,
      initAudioContext,
      analyserRef,
    ],
  );

  const playMorseCode = useCallback(async () => {
    if (isPlayingRef.current) {
      // Stop current playback
      playbackAbortControllerRef.current?.abort();
      setIsPlaying(false);
      isPlayingRef.current = false;
      setHighlightIndex(null);
      setCurrentTextIndex(null);
      setCurrentDotDashType(null);
      setIsFlashing(false);
      return;
    }

    if (!morseCode.trim()) return;

    // Start new playback
    setIsPlaying(true);
    isPlayingRef.current = true;
    playbackAbortControllerRef.current = new AbortController();

    const abortSignal = playbackAbortControllerRef.current.signal;
    const context = initAudioContext();

    if (!context) {
      setIsPlaying(false);
      isPlayingRef.current = false;
      notifyError('Audio is not available in this browser.');
      return;
    }

    try {
      await context.resume();

      const wpm = speed[0];

      // Calculate timing based on whether Farnsworth timing is enabled
      const timing = calculateTiming(wpm, useFarnsworthTiming);

      // Track unique text characters played in this playback session
      charactersPlayedThisRunRef.current = 0;
      const uniqueCharsPlayed = new Set<number>();

      // Count unique characters for stats
      for (let i = 0; i < morseCode.length; i++) {
        const textIdx = morseToTextMapping[i];
        if (textIdx !== undefined && !uniqueCharsPlayed.has(textIdx)) {
          uniqueCharsPlayed.add(textIdx);
          charactersPlayedThisRunRef.current++;
        }
      }

      // Use scheduled playback for smooth, precise audio.
      // Repeat plays again after a short delay until stopped or aborted.
      let keepPlaying = true;
      while (keepPlaying && !abortSignal.aborted && isPlayingRef.current) {
        await playAllTonesScheduled(morseCode, timing, abortSignal);
        if (repeat && !abortSignal.aborted && isPlayingRef.current) {
          await sleep(TIMING_CONFIG.REPEAT_DELAY);
        } else {
          keepPlaying = false;
        }
      }
    } catch (error) {
      if (
        typeof error === 'object' &&
        error !== null &&
        'name' in error &&
        (error as { name: string }).name !== 'AbortError'
      ) {
        console.error('Playback error:', error);
        notifyError('Playback failed. Please try again.');
      }
    } finally {
      // Update session stats with characters played
      setSessionStats(prev => ({
        ...prev,
        totalCharactersPlayed:
          prev.totalCharactersPlayed +
          (charactersPlayedThisRunRef.current || 0),
      }));

      // Reset the ref for next run
      charactersPlayedThisRunRef.current = 0;

      setIsPlaying(false);
      isPlayingRef.current = false;
      setHighlightIndex(null);
      setCurrentTextIndex(null);
      setCurrentDotDashType(null);
      setIsFlashing(false);
    }
  }, [
    morseCode,
    speed,
    repeat,
    useFarnsworthTiming,
    morseToTextMapping,
    playAllTonesScheduled,
    initAudioContext,
    notifyError,
  ]);

  // --- File Operations (Enhanced error handling) ---
  const handleUpload = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Basic file validation
    if (file.size > 1024 * 1024) {
      // 1MB limit
      notifyError('File is too large. The maximum size is 1 MB.');
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
      return;
    }

    const reader = new FileReader();

    reader.onload = () => {
      const arrayBuffer = reader.result as ArrayBuffer;
      let text = '';

      try {
        // Try UTF-8 first
        text = new TextDecoder('utf-8', { fatal: true }).decode(arrayBuffer);
      } catch {
        try {
          // Fallback to ISO-8859-1
          text = new TextDecoder('iso-8859-1').decode(arrayBuffer);
        } catch (error) {
          console.error('Failed to decode file:', error);
          notifyError('Could not read this file. Save it as UTF-8 text and try again.');
          return;
        }
      }

      setInputText(text);
    };

    reader.onerror = () => {
      console.error('Failed to read file');
      notifyError('Failed to read the file. Please try again.');
    };

    reader.readAsArrayBuffer(file);
  }, [notifyError]);

  // --- WAV Export Function ---
  const exportAsWav = useCallback(async () => {
    if (!morseCode.trim()) return;

    try {
      const sampleRate = 44100;
      const wpm = speed[0];
      const freq = frequency[0];

      // Calculate timing based on whether Farnsworth timing is enabled
      const timing = calculateTiming(wpm, useFarnsworthTiming);
      const { dotDuration, dashDuration, letterGap, wordGap, elementGap } =
        timing;
      const fadeTime = AUDIO_CONFIG.FADE_TIME;

      // Calculate total duration
      let totalDuration = 0;
      for (let i = 0; i < morseCode.length; i++) {
        const char = morseCode[i];
        const nextChar = morseCode[i + 1];

        switch (char) {
          case '.':
            totalDuration += dotDuration;
            // Add element gap only if next char is a dot or dash
            if (nextChar && (nextChar === '.' || nextChar === '-')) {
              totalDuration += elementGap;
            }
            break;
          case '-':
            totalDuration += dashDuration;
            // Add element gap only if next char is a dot or dash
            if (nextChar && (nextChar === '.' || nextChar === '-')) {
              totalDuration += elementGap;
            }
            break;
          case ' ':
            totalDuration += letterGap;
            break;
          case '/':
            totalDuration += wordGap;
            break;
        }
      }

      // Add some padding at the end
      totalDuration += 0.5;

      const numSamples = Math.ceil(totalDuration * sampleRate);
      const offlineContext = new OfflineAudioContext(1, numSamples, sampleRate);

      // Generate the morse code audio
      let currentTime = 0;
      for (let i = 0; i < morseCode.length; i++) {
        const char = morseCode[i];
        const nextChar = morseCode[i + 1];
        let duration = 0;
        let gapDuration = 0;

        switch (char) {
          case '.':
            duration = dotDuration;
            // Add element gap only if next char is a dot or dash
            if (nextChar && (nextChar === '.' || nextChar === '-')) {
              gapDuration = elementGap;
            }
            break;
          case '-':
            duration = dashDuration;
            // Add element gap only if next char is a dot or dash
            if (nextChar && (nextChar === '.' || nextChar === '-')) {
              gapDuration = elementGap;
            }
            break;
          case ' ':
            duration = letterGap;
            break;
          case '/':
            duration = wordGap;
            break;
        }

        // Create oscillator for tones
        if (char === '.' || char === '-') {
          const oscillator = offlineContext.createOscillator();
          const gainNode = offlineContext.createGain();

          oscillator.type = waveform;
          oscillator.frequency.setValueAtTime(freq, currentTime);

          // Apply fade in/out
          const fadeEnd = Math.min(fadeTime, duration / 2);
          gainNode.gain.setValueAtTime(0, currentTime);
          const gainValue = getGain(volume[0] / 100);
          gainNode.gain.linearRampToValueAtTime(
            gainValue,
            currentTime + fadeEnd,
          );
          gainNode.gain.linearRampToValueAtTime(
            gainValue,
            currentTime + duration - fadeEnd,
          );
          gainNode.gain.linearRampToValueAtTime(0, currentTime + duration);

          oscillator.connect(gainNode);
          gainNode.connect(offlineContext.destination);

          oscillator.start(currentTime);
          oscillator.stop(currentTime + duration);
        }

        currentTime += duration + gapDuration;
      }

      // Render audio
      const audioBuffer = await offlineContext.startRendering();

      // Convert to WAV
      const wavBlob = audioBufferToWav(audioBuffer);

      // Trigger download
      const url = URL.createObjectURL(wavBlob);
      const link = document.createElement('a');
      link.download = `morse_code_${new Date()
        .toISOString()
        .replace(/[:.]/g, '-')}.wav`;
      link.href = url;
      link.style.display = 'none';

      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);

      setTimeout(() => URL.revokeObjectURL(url), 100);
    } catch (error) {
      console.error('WAV export failed:', error);
      notifyError('WAV export failed. Please try again.');
    }
  }, [
    morseCode,
    speed,
    frequency,
    volume,
    waveform,
    useFarnsworthTiming,
    notifyError,
  ]);

  const handleDownload = useCallback(() => {
    try {
      const content = `Original Text:\n${inputText}\n\nMorse Code:\n${morseCode}`;
      const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');

      link.download = `morse_code_${new Date()
        .toISOString()
        .replace(/[:.]/g, '-')}.txt`;
      link.href = url;
      link.style.display = 'none';

      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);

      // Cleanup
      setTimeout(() => URL.revokeObjectURL(url), 100);
    } catch (error) {
      console.error('Download failed:', error);
      notifyError('Download failed. Please try again.');
    }
  }, [inputText, morseCode, notifyError]);

  // Clear the input from the Reset button. Keep a snapshot so the user can undo.
  const handleResetInput = useCallback(
    (value: string) => {
      if (value === '' && inputTextRef.current.trim()) {
        const snapshot = {
          text: inputTextRef.current,
          speed: [...speed],
          repeat,
          frequency: [...frequency],
        };
        showNotice({
          type: 'info',
          message: 'Input cleared.',
          actionLabel: 'Undo',
          onAction: () => {
            setInputText(snapshot.text);
            setSpeed(snapshot.speed);
            setRepeat(snapshot.repeat);
            setFrequency(snapshot.frequency);
          },
        });
      }
      setInputText(value);
    },
    [speed, repeat, frequency, showNotice, setSpeed, setFrequency],
  );

  // --- Keyboard Shortcuts (Enhanced) ---
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Only handle if not typing in an input field
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement
      ) {
        return;
      }

      switch (e.key) {
        case 'Escape':
          // Stop playback only. Text and settings stay unchanged.
          e.preventDefault();
          playbackAbortControllerRef.current?.abort();
          setIsPlaying(false);
          isPlayingRef.current = false;
          setHighlightIndex(null);
          setCurrentTextIndex(null);
          setCurrentDotDashType(null);
          setIsFlashing(false);
          break;
        case ' ':
          if (e.ctrlKey) {
            e.preventDefault();
            playMorseCode();
          }
          break;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [playMorseCode]);

  // --- Render ---
  return (
    <div className='min-h-screen w-full radio-static-bg'>
      <ConverterHeader
        conversionMode={conversionMode}
        setConversionMode={handleModeChange}
        isListening={isListening}
        isPlaying={isPlaying}
        playMorseCode={playMorseCode}
        stopPlayback={() => {
          playbackAbortControllerRef.current?.abort();
        }}
      />

      {/* Main Content */}
      <main className='container mx-auto px-4 py-6'>
        <div className='mx-auto max-w-3xl space-y-6'>
          {/* Character Reference - Always visible */}
          <CharacterReferenceTable startExpanded={true} />
          <QCodeTable startExpanded={false} />
          {conversionMode === 'practice' ? (
            <div className='animate-fade-in-up'>
              <PracticeQuiz />
            </div>
          ) : conversionMode === 'text-to-morse' ? (
            <>
              {/* Text to Morse Mode */}
              {/* Input Section */}
              <div className='animate-fade-in-up stagger-1'>
                <Card className='overflow-hidden'>
                  <CardHeader className='pb-4'>
                    <div className='flex items-center gap-2'>
                      <Volume2 className='h-4 w-4 text-primary' />
                      <span className='text-sm font-medium'>Input</span>
                    </div>
                  </CardHeader>
                  <CardContent className='space-y-4'>
                    <StationProfileForm
                      profile={profile}
                      onChange={updateProfileField}
                    />
                    <p className='text-xs text-muted-foreground'>
                      Type prosigns as tags, for example &lt;AR&gt;,
                      &lt;SK&gt;, &lt;KN&gt;.
                    </p>
                    <div className='flex items-center justify-between gap-4'>
                      <PresetButtons
                        customPresets={customPresets}
                        showPresetInput={showPresetInput}
                        newPresetName={newPresetName}
                        newPresetText={newPresetText}
                        onApplyPreset={applyPreset}
                        onDeletePreset={deleteCustomPreset}
                        onRenamePreset={renameCustomPreset}
                        onMovePreset={moveCustomPreset}
                        onShowPresetInput={setShowPresetInput}
                        onNewPresetNameChange={setNewPresetName}
                        onNewPresetTextChange={setNewPresetText}
                        onSavePreset={saveCustomPreset}
                      />
                      <HistoryDropdown
                        history={history}
                        onSelectItem={handleHistorySelect}
                        onRemoveItem={removeFromHistory}
                        onClearHistory={clearHistory}
                      />
                    </div>
                    <MorseTextDisplay
                      inputText={inputText}
                      currentTextIndex={currentTextIndex}
                      textContainerRef={textContainerRef}
                      textHighlightRef={textHighlightRef}
                      setInputText={debouncedSetInputText}
                    />
                    {unsupportedChars.length > 0 && (
                      <p
                        role='status'
                        className='rounded-md bg-destructive/10 px-3 py-2 text-xs text-destructive'
                      >
                        These characters have no Morse code and are not sent:{' '}
                        <span className='font-mono'>
                          {unsupportedChars.join(' ')}
                        </span>
                      </p>
                    )}
                  </CardContent>
                </Card>
              </div>

              {/* Output Section */}
              <div className='animate-fade-in-up stagger-2'>
                <Card
                  className={`overflow-hidden transition-all duration-75 ${
                    isFlashing &&
                    flashingEnabled &&
                    !prefersReducedMotion
                      ? currentDotDashType === 'dot'
                        ? 'ring-4 ring-blue-500/50 shadow-lg shadow-blue-500/30'
                        : 'ring-4 ring-orange-500/50 shadow-lg shadow-orange-500/30'
                      : ''
                  }`}
                >
                  <CardHeader className='pb-4'>
                    <div className='flex items-center gap-2'>
                      <span className='text-primary'>· –</span>
                      <span className='text-sm font-medium'>Morse Output</span>
                    </div>
                  </CardHeader>
                  <CardContent className='space-y-4'>
                    <MorseOutputDisplay
                      morseCode={morseCode}
                      highlightIndex={highlightIndex}
                      containerRef={containerRef}
                      highlightRef={highlightRef}
                      currentDotDashType={currentDotDashType}
                    />
                  </CardContent>
                </Card>
              </div>
            </>
          ) : (
            <MorseToTextConverter
              audioInputMode={audioInputMode}
              setAudioInputMode={setAudioInputMode}
              isListening={isListening}
              morseInput={morseInput}
              setMorseInput={setMorseInput}
              decodedText={decodedText}
              audioDevices={audioDevices}
              selectedDeviceId={selectedDeviceId}
              setSelectedDeviceId={setSelectedDeviceId}
              startAudioRecognition={startAudioRecognition}
              stopAudioRecognition={stopAudioRecognition}
              enumerateAudioDevices={enumerateAudioDevices}
              isTestingMic={isTestingMic}
              startTestMicrophone={startTestMicrophone}
              stopTestMicrophone={stopTestMicrophone}
              audioLevel={audioLevel}
              testMicError={testMicError}
              micError={micError}
            />
          )}

          {/* Waveform Section - Only for Text to Morse mode */}
          {conversionMode === 'text-to-morse' && (
            <div className='animate-fade-in-up stagger-3'>
              <WaveformCanvas
                canvasRef={canvasRef}
                isPlaying={isPlaying}
                analyserRef={analyserRef}
              />
            </div>
          )}

          {/* Playback Progress & Statistics - Only for Text to Morse mode */}
          {conversionMode === 'text-to-morse' && (
            <div className='animate-fade-in-up stagger-3'>
              <PlaybackProgress
                currentIndex={highlightIndex}
                totalLength={morseCode.length}
                speed={speed}
                sessionStats={sessionStats}
              />
            </div>
          )}

          {/* Controls Toggle - Only for Text to Morse mode */}
          {conversionMode === 'text-to-morse' && (
            <div className='animate-fade-in-up stagger-4'>
              <button
                onClick={() => setShowControls(!showControls)}
                className='flex w-full items-center justify-between rounded-lg border bg-card px-4 py-3 text-sm font-medium transition-colors hover:bg-accent md:hidden'
              >
                <div className='flex items-center gap-2'>
                  <Smartphone className='h-4 w-4' />
                  <span>Settings</span>
                </div>
                <span
                  className={`transition-transform duration-200 ${
                    showControls ? 'rotate-180' : ''
                  }`}
                >
                  ▼
                </span>
              </button>
              {/* Desktop toggle - always visible on desktop */}
              <button
                onClick={() => setShowControls(!showControls)}
                className='hidden w-full items-center justify-between rounded-lg border bg-card px-4 py-3 text-sm font-medium transition-colors hover:bg-accent md:flex'
              >
                <div className='flex items-center gap-2'>
                  <Settings2 className='h-4 w-4' />
                  <span>Playback Settings</span>
                </div>
                <span
                  className={`transition-transform duration-200 ${
                    showControls ? 'rotate-180' : ''
                  }`}
                >
                  ▼
                </span>
              </button>
              {/* Mobile settings button - opens bottom sheet */}
              <button
                onClick={() => setShowSettingsSheet(true)}
                className='flex w-full items-center justify-between rounded-lg border bg-card px-4 py-3 text-sm font-medium transition-colors hover:bg-accent md:hidden'
              >
                <div className='flex items-center gap-2'>
                  <Settings2 className='h-4 w-4' />
                  <span>Playback Settings</span>
                </div>
                <span className='text-muted-foreground'>▼</span>
              </button>
            </div>
          )}

          {/* Control Panel - Desktop version - Only visible on md+ screens */}
          {(conversionMode === 'text-to-morse' ||
            conversionMode === 'morse-to-text') &&
            showControls && (
              <div className='animate-fade-in-up stagger-5 hidden md:block'>
                <Card className='overflow-hidden'>
                  <CardContent className='pt-6'>
                    <ControlPanel
                      speed={speed}
                      setSpeed={setSpeed}
                      frequency={frequency}
                      setFrequency={setFrequency}
                      volume={volume}
                      setVolume={setVolume}
                      waveform={waveform}
                      setWaveform={setWaveform}
                      repeat={repeat}
                      setRepeat={setRepeat}
                      playMorseCode={playMorseCode}
                      isPlaying={isPlaying}
                      morseCode={morseCode}
                      stopPlayback={() => {
                        playbackAbortControllerRef.current?.abort();
                        setIsPlaying(false);
                        isPlayingRef.current = false;
                        setHighlightIndex(null);
                        setCurrentTextIndex(null);
                        setCurrentDotDashType(null);
                        setIsFlashing(false);
                      }}
                      setInputText={handleResetInput}
                      fileInputRef={fileInputRef}
                      handleUpload={handleUpload}
                      handleDownload={handleDownload}
                      exportAsWav={exportAsWav}
                      currentDotDashType={currentDotDashType}
                      isBottomSheet={false}
                      useFarnsworthTiming={useFarnsworthTiming}
                      setUseFarnsworthTiming={setUseFarnsworthTiming}
                      flashingEnabled={flashingEnabled}
                      setFlashingEnabled={setFlashingEnabled}
                      reducedMotion={prefersReducedMotion}
                    />
                  </CardContent>
                </Card>
              </div>
            )}

          {/* Bottom Sheet for Mobile Settings */}
          <Sheet open={showSettingsSheet} onOpenChange={setShowSettingsSheet}>
            <SheetContent className='w-full'>
              <SheetHeader>
                <SheetTitle>Playback Settings</SheetTitle>
                <SheetDescription>
                  Adjust speed, frequency, volume and more
                </SheetDescription>
              </SheetHeader>
              <div className='mt-4'>
                <ControlPanel
                  speed={speed}
                  setSpeed={setSpeed}
                  frequency={frequency}
                  setFrequency={setFrequency}
                  volume={volume}
                  setVolume={setVolume}
                  waveform={waveform}
                  setWaveform={setWaveform}
                  repeat={repeat}
                  setRepeat={setRepeat}
                  playMorseCode={playMorseCode}
                  isPlaying={isPlaying}
                  morseCode={morseCode}
                  stopPlayback={() => {
                    playbackAbortControllerRef.current?.abort();
                    setIsPlaying(false);
                    isPlayingRef.current = false;
                    setHighlightIndex(null);
                    setCurrentTextIndex(null);
                    setCurrentDotDashType(null);
                    setIsFlashing(false);
                    setShowSettingsSheet(false);
                  }}
                  setInputText={handleResetInput}
                  fileInputRef={fileInputRef}
                  handleUpload={handleUpload}
                  handleDownload={handleDownload}
                  exportAsWav={exportAsWav}
                  currentDotDashType={currentDotDashType}
                  isBottomSheet={true}
                  useFarnsworthTiming={useFarnsworthTiming}
                  setUseFarnsworthTiming={setUseFarnsworthTiming}
                  flashingEnabled={flashingEnabled}
                  setFlashingEnabled={setFlashingEnabled}
                  reducedMotion={prefersReducedMotion}
                />
              </div>
            </SheetContent>
          </Sheet>

          {/* Character Reference Sheet */}
          <Sheet open={showReferenceSheet} onOpenChange={setShowReferenceSheet}>
            <SheetContent className='w-full overflow-y-auto'>
              <SheetHeader>
                <SheetTitle>Character Reference</SheetTitle>
                <SheetDescription>
                  Browse the morse code alphabet, numbers, and punctuation.
                  Hover or tap any character to hear its morse code.
                </SheetDescription>
              </SheetHeader>
              <div className='mt-4'>
                <CharacterReferenceTable startExpanded={true} />
              </div>
            </SheetContent>
          </Sheet>

          <ConverterFooter />
        </div>
      </main>

      <StatusNotice notice={notice} onDismiss={handleDismissNotice} />
    </div>
  );
}
