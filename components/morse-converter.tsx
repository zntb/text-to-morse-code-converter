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
import { Button } from '@/components/ui/button';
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
  getInvalidMorseTokens,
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
import QsoSimulator from './QsoSimulator';
import KeyerPractice from './KeyerPractice';
import ContestDrills from './ContestDrills';
import PlaybackProgress from './PlaybackProgress';
import CharacterReferenceTable from './CharacterReferenceTable';
import QCodeTable from './QCodeTable';
import BandPlanCard from './BandPlanCard';
import StatusNotice from './StatusNotice';
import StationProfileForm from './StationProfileForm';
import {
  debounce,
  sleep,
  getMicrophoneErrorMessage,
  normalizeNumberArray,
} from '@/lib/utils';
import type {
  PresetMessage,
  StatusNotice as StatusNoticeType,
} from '@/lib/types';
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
import { useLocalStorage } from '@/lib/useLocalStorage';
import {
  clearSavedData,
  notifySavedDataCleared,
  normalizeStoredString,
  STORAGE_ERROR_EVENT,
  STORAGE_KEYS,
  type StorageErrorReason,
} from '@/lib/safe-storage';
import {
  closeAudioContext,
  createTemporaryAudioContext,
} from '@/lib/audio-context';
import {
  TEXT_INPUT_MAX_LENGTH,
  clampMorseInput,
  clampTextInput,
} from '@/lib/input-limits';
import {
  createPreset,
  isDuplicatePresetName,
  movePreset,
  PRESET_MAX_COUNT,
  renamePreset,
  sanitizeCustomPresets,
} from '@/lib/presets';
import {
  classifyGap,
  classifySignalDuration,
  computeSignalConfidence,
  computeSignalThreshold,
  DECODER_CONFIG,
  getDecoderThresholds,
  smoothConfidence,
  updateNoiseFloor,
} from '@/lib/morse-decoder';
import {
  buildShareFile,
  parseShareFile,
  SHARE_FILE_MAX_BYTES,
  summarizeShareImport,
  type WaveformType,
} from '@/lib/share-settings';
import {
  DEFAULT_SAVED_SETTINGS,
  SAVED_SETTINGS_KEYS,
  normalizeSavedBoolean,
  normalizeSavedWaveform,
} from '@/lib/saved-settings';
import {
  PLAYBACK_SCHEDULE_CONFIG,
  buildPlaybackToneSchedule,
  estimatePlaybackSeconds,
  findMorseStartIndex,
  type PlaybackToneEvent,
} from '@/lib/playback';
import {
  WAV_DEFAULT_OPTIONS,
  buildWavSchedule,
  getWavDurationError,
  sanitizeWavExportOptions,
  type WavLeadInMode,
  type WavSampleRate,
} from '@/lib/wav-export';
import { isAbortError, renderMorseWav } from '@/lib/wav-render';

function readShareFileText(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ''));
    reader.onerror = () =>
      reject(reader.error ?? new Error('Could not read file'));
    reader.readAsText(file);
  });
}

// Validators keep stored values inside the allowed ranges and shapes.
const validateSpeed = (value: unknown) =>
  normalizeNumberArray(
    value,
    DEFAULT_SAVED_SETTINGS.speed,
    AUDIO_SLIDER_CONFIG.speed.min,
    AUDIO_SLIDER_CONFIG.speed.max,
  );

const validateFrequency = (value: unknown) =>
  normalizeNumberArray(
    value,
    DEFAULT_SAVED_SETTINGS.frequency,
    AUDIO_SLIDER_CONFIG.frequency.min,
    AUDIO_SLIDER_CONFIG.frequency.max,
  );

const validateVolume = (value: unknown) =>
  normalizeNumberArray(
    value,
    DEFAULT_SAVED_SETTINGS.volume,
    AUDIO_SLIDER_CONFIG.volume.min,
    AUDIO_SLIDER_CONFIG.volume.max,
  );

const validateReceiveWpm = (value: unknown) =>
  normalizeNumberArray(
    value,
    DECODER_CONFIG.DEFAULT_WPM,
    DECODER_CONFIG.MIN_WPM,
    DECODER_CONFIG.MAX_WPM,
  );

const validateRepeat = (value: unknown) =>
  normalizeSavedBoolean(value, DEFAULT_SAVED_SETTINGS.repeat);

const validateFlashing = (value: unknown) =>
  normalizeSavedBoolean(value, DEFAULT_SAVED_SETTINGS.flashingEnabled);

const validateFarnsworth = (value: unknown) =>
  normalizeSavedBoolean(value, DEFAULT_SAVED_SETTINGS.useFarnsworthTiming);

const validateSelectedDevice = (value: unknown) =>
  normalizeStoredString(value, '', 200);

export default function Converter() {
  // --- State Management ---
  const [inputText, setInputText] = useState('');
  const [isPlaying, setIsPlaying] = useState(false);
  // All playback settings are saved on this device and restored on reload.
  const [speed, setSpeed] = useLocalStorage<number[]>(
    SAVED_SETTINGS_KEYS.speed,
    [DEFAULT_SAVED_SETTINGS.speed],
    validateSpeed,
  );
  const [repeat, setRepeat] = useLocalStorage<boolean>(
    SAVED_SETTINGS_KEYS.repeat,
    DEFAULT_SAVED_SETTINGS.repeat,
    validateRepeat,
  );
  const [highlightIndex, setHighlightIndex] = useState<number | null>(null);
  const [currentTextIndex, setCurrentTextIndex] = useState<number | null>(null);
  const [currentDotDashType, setCurrentDotDashType] = useState<
    'dot' | 'dash' | null
  >(null);
  const [isFlashing, setIsFlashing] = useState(false);
  const [flashingEnabled, setFlashingEnabled] = useLocalStorage<boolean>(
    SAVED_SETTINGS_KEYS.flashingEnabled,
    DEFAULT_SAVED_SETTINGS.flashingEnabled,
    validateFlashing,
  );
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);
  const [notice, setNotice] = useState<StatusNoticeType | null>(null);
  const [micError, setMicError] = useState<string | null>(null);
  const [profile, setStoredProfile] = useLocalStorage<StationProfile>(
    STORAGE_KEYS.stationProfile,
    DEFAULT_STATION_PROFILE,
    normalizeStationProfile,
  );
  const [frequency, setFrequency] = useLocalStorage<number[]>(
    SAVED_SETTINGS_KEYS.frequency,
    [DEFAULT_SAVED_SETTINGS.frequency],
    validateFrequency,
  );
  const [volume, setVolume] = useLocalStorage<number[]>(
    SAVED_SETTINGS_KEYS.volume,
    [DEFAULT_SAVED_SETTINGS.volume],
    validateVolume,
  );
  const [waveform, setWaveform] = useLocalStorage<WaveformType>(
    SAVED_SETTINGS_KEYS.waveform,
    DEFAULT_SAVED_SETTINGS.waveform,
    normalizeSavedWaveform,
  );
  const [wavRepeatCount, setWavRepeatCount] = useState(
    WAV_DEFAULT_OPTIONS.repeatCount,
  );
  const [wavLeadIn, setWavLeadIn] = useState<WavLeadInMode>(
    WAV_DEFAULT_OPTIONS.leadIn,
  );
  const [wavSampleRate, setWavSampleRate] = useState<WavSampleRate>(
    WAV_DEFAULT_OPTIONS.sampleRate,
  );
  const [showControls, setShowControls] = useState(true);
  const [showSettingsSheet, setShowSettingsSheet] = useState(false);
  const [showReferenceSheet, setShowReferenceSheet] = useState(false);
  const [wavExportProgress, setWavExportProgress] = useState<number | null>(
    null,
  );

  // Conversion mode state
  const [conversionMode, setConversionMode] = useState<
    'text-to-morse' | 'morse-to-text' | 'practice'
  >('text-to-morse');
  const [practiceView, setPracticeView] = useState<
    'quiz' | 'qso' | 'keyer' | 'drills'
  >('quiz');
  const [audioInputMode, setAudioInputMode] =
    useState<AudioInputMode>('microphone');
  const [isListening, setIsListening] = useState(false);
  const [morseInput, setMorseInput] = useState('');
  const [decodeConfidence, setDecodeConfidence] = useState(0);
  const [receiveWpmValue, setReceiveWpm] = useLocalStorage<number[]>(
    SAVED_SETTINGS_KEYS.receiveWpm,
    [DECODER_CONFIG.DEFAULT_WPM],
    validateReceiveWpm,
  );
  const receiveWpm = receiveWpmValue[0];

  // Microphone device selection
  const [audioDevices, setAudioDevices] = useState<MediaDeviceInfo[]>([]);
  const [selectedDeviceId, setSelectedDeviceId] = useLocalStorage<string>(
    STORAGE_KEYS.selectedDevice,
    '',
    validateSelectedDevice,
  );

  // Test Microphone state
  const [isTestingMic, setIsTestingMic] = useState(false);
  const [testMicError, setTestMicError] = useState<string | null>(null);
  const [audioLevel, setAudioLevel] = useState(0);

  // Custom presets state (persisted to localStorage)
  const [customPresets, setCustomPresets] = useLocalStorage<PresetMessage[]>(
    STORAGE_KEYS.customPresets,
    [],
    sanitizeCustomPresets,
  );
  const [showPresetInput, setShowPresetInput] = useState(false);
  const [newPresetName, setNewPresetName] = useState('');
  const [newPresetText, setNewPresetText] = useState('');

  // Session statistics state
  const [sessionStats, setSessionStats] = useState({
    totalCharactersPlayed: 0,
    totalTimeSpent: 0, // in seconds
  });

  // Farnsworth timing is saved on this device.
  const [useFarnsworthTiming, setUseFarnsworthTiming] = useLocalStorage<boolean>(
    SAVED_SETTINGS_KEYS.useFarnsworthTiming,
    DEFAULT_SAVED_SETTINGS.useFarnsworthTiming,
    validateFarnsworth,
  );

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

  // Save custom preset. Reject duplicate names (ignoring case) and the count limit.
  const saveCustomPreset = useCallback(
    (name: string, text: string) => {
      const trimmedName = name.trim();
      const trimmedText = text.trim();
      if (trimmedName && trimmedText) {
        setCustomPresets(prev => {
          if (prev.length >= PRESET_MAX_COUNT) return prev;
          const existingNames = [
            ...BUILT_IN_PRESETS.map(preset => preset.name),
            ...prev.map(preset => preset.name),
          ];
          if (isDuplicatePresetName(trimmedName, existingNames)) {
            return prev;
          }
          return [
            ...prev,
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
      setCustomPresets(prev => prev.filter(preset => preset.id !== id));
    },
    [setCustomPresets],
  );

  // Rename a custom preset. Reject duplicate names (ignoring case).
  const renameCustomPreset = useCallback(
    (id: string, name: string) => {
      const trimmedName = name.trim();
      if (!trimmedName) return;
      setCustomPresets(prev => {
        const current = prev;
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
      setCustomPresets(prev => movePreset(prev, id, direction));
    },
    [setCustomPresets],
  );

  // Update one field of the saved station profile
  const updateProfileField = useCallback(
    (field: keyof StationProfile, value: string) => {
      setStoredProfile(prev => ({
        ...prev,
        [field]: value,
      }));
    },
    [setStoredProfile],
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
  const receiveWpmRef = useRef<number>(DECODER_CONFIG.DEFAULT_WPM);
  const decodeFilterRef = useRef<BiquadFilterNode | null>(null);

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
  const wavExportAbortRef = useRef<AbortController | null>(null);

  // --- Debounced Input Handler ---
  const debouncedSetInputText = useMemo(
    () => debounce((text: string) => setInputText(clampTextInput(text).text), 300),
    [],
  );

  // Cleanup on unmount (hook handles AudioContext cleanup)
  useEffect(() => {
    return () => {
      playbackAbortControllerRef.current?.abort();
      wavExportAbortRef.current?.abort();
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

  // Reset all saved data to defaults. Used by the Clear saved data button.
  const handleClearSavedData = useCallback(() => {
    if (typeof window !== 'undefined') {
      clearSavedData(window.localStorage);
    }
    setSpeed([DEFAULT_SAVED_SETTINGS.speed]);
    setRepeat(DEFAULT_SAVED_SETTINGS.repeat);
    setFlashingEnabled(DEFAULT_SAVED_SETTINGS.flashingEnabled);
    setStoredProfile(DEFAULT_STATION_PROFILE);
    setFrequency([DEFAULT_SAVED_SETTINGS.frequency]);
    setVolume([DEFAULT_SAVED_SETTINGS.volume]);
    setWaveform(DEFAULT_SAVED_SETTINGS.waveform);
    setReceiveWpm([DECODER_CONFIG.DEFAULT_WPM]);
    setUseFarnsworthTiming(DEFAULT_SAVED_SETTINGS.useFarnsworthTiming);
    setSelectedDeviceId('');
    setCustomPresets([]);
    clearHistory();
    setShowPresetInput(false);
    setNewPresetName('');
    setNewPresetText('');
    notifySavedDataCleared();
    showNotice({
      type: 'info',
      message:
        'Saved data cleared. Settings, presets, profile, and history are back to defaults.',
    });
  }, [
    clearHistory,
    setCustomPresets,
    setFlashingEnabled,
    setFrequency,
    setReceiveWpm,
    setRepeat,
    setSelectedDeviceId,
    setSpeed,
    setStoredProfile,
    setUseFarnsworthTiming,
    setVolume,
    setWaveform,
    showNotice,
  ]);

  // Show a clear message when the browser cannot save data.
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handleStorageError = (event: Event) => {
      const reason = (event as CustomEvent<StorageErrorReason>).detail;
      if (reason === 'quota') {
        showNotice({
          type: 'error',
          message:
            'Could not save data because browser storage is full. Click Clear saved data in Playback Settings to free space.',
        });
      } else {
        showNotice({
          type: 'error',
          message:
            'Could not save data on this device. The browser blocked local storage.',
        });
      }
    };
    window.addEventListener(STORAGE_ERROR_EVENT, handleStorageError);
    return () =>
      window.removeEventListener(STORAGE_ERROR_EVENT, handleStorageError);
  }, [showNotice]);

  // Apply a text change with the input length limit and a clear message.
  const applyTextInput = useCallback(
    (raw: string) => {
      const result = clampTextInput(raw);
      if (result.truncated) {
        showNotice({
          type: 'error',
          message: `Text is limited to ${TEXT_INPUT_MAX_LENGTH} characters. ${result.removed} extra ${
            result.removed === 1 ? 'character was' : 'characters were'
          } removed.`,
        });
      }
      setInputText(result.text);
    },
    [showNotice],
  );

  // Apply preset message and fill in station profile placeholders
  const applyPreset = useCallback(
    (text: string) => {
      applyTextInput(applyStationProfile(text, profile));
    },
    [applyTextInput, profile],
  );

  const handleDismissNotice = useCallback(() => setNotice(null), []);

  // --- Morse Code Conversion ---
  // Uses imported pure functions from lib/morse-conversion.ts
  const decodedText = useMemo(() => convertToText(morseInput), [morseInput]);
  const invalidMorseTokens = useMemo(
    () => getInvalidMorseTokens(morseInput),
    [morseInput],
  );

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

      // Create a temporary audio context for analysis.
      const audioContext = createTemporaryAudioContext();
      if (!audioContext) {
        throw new Error('AudioContext is not available in this browser.');
      }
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

      // Band-pass filter around the selected tone to reject hum and speech.
      const bandPass = audioContext.createBiquadFilter();
      bandPass.type = 'bandpass';
      bandPass.frequency.value = frequency[0];
      bandPass.Q.value = 8;
      decodeFilterRef.current = bandPass;

      // Connect microphone to analyser through gain and band-pass filter.
      const source = audioContext.createMediaStreamSource(stream);
      const gainNode = audioContext.createGain();
      gainNode.gain.value = 1.0;
      source.connect(gainNode);
      gainNode.connect(bandPass);
      bandPass.connect(analyser);

      const measureRms = () => {
        if (!analyserDecodeRef.current) return 0;
        const dataArray = new Uint8Array(analyserDecodeRef.current.fftSize);
        analyserDecodeRef.current.getByteTimeDomainData(dataArray);
        let sumSquares = 0;
        for (let i = 0; i < dataArray.length; i++) {
          const v = (dataArray[i] - 128) / 128;
          sumSquares += v * v;
        }
        return Math.sqrt(sumSquares / dataArray.length);
      };

      // Calibrate the ambient noise floor from 10 frames.
      let noiseFloor = 0;
      for (let s = 0; s < 10; s++) {
        noiseFloor += measureRms();
      }
      noiseFloor /= 10;
      let signalThreshold = computeSignalThreshold(noiseFloor);

      // Initialize buffers
      audioBufferRef.current = [];
      currentDotDashRef.current = '';
      lastSignalTimeRef.current = Date.now();
      setDecodeConfidence(0);
      let displayedConfidence = 0;
      let lastConfidenceUpdate = 0;

      const detectMorse = () => {
        if (!analyserDecodeRef.current || !isListeningRef.current) return;

        const rms = measureRms();
        const now = Date.now();
        const thresholds = getDecoderThresholds(receiveWpmRef.current);
        const hasSignal = rms > signalThreshold;
        const timeSinceLastSignal = now - lastSignalTimeRef.current;

        // Adaptive threshold: follow the room noise while no signal is present.
        if (!hasSignal) {
          noiseFloor = updateNoiseFloor(noiseFloor, rms);
          signalThreshold = computeSignalThreshold(noiseFloor);
        }

        // Update the signal-quality display about every 150 ms.
        if (now - lastConfidenceUpdate >= 150) {
          lastConfidenceUpdate = now;
          const instant = hasSignal
            ? computeSignalConfidence(rms, signalThreshold)
            : 0;
          displayedConfidence = smoothConfidence(displayedConfidence, instant);
          setDecodeConfidence(displayedConfidence);
        }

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
            const symbol = classifySignalDuration(signalDuration, thresholds);
            if (symbol) {
              currentDotDashRef.current += symbol;
            }

            audioBufferRef.current = [];
            lastSignalTimeRef.current = now;
          } else if (
            audioBufferRef.current.length === 0 &&
            currentDotDashRef.current.length > 0
          ) {
            // Gap detection: commit the accumulated code, then the separator.
            const gap = classifyGap(timeSinceLastSignal, thresholds);

            if (gap === 'word') {
              setMorseInput(
                prev => clampMorseInput(prev + currentDotDashRef.current + ' / ').text,
              );
              currentDotDashRef.current = '';
            } else if (gap === 'letter') {
              setMorseInput(
                prev => clampMorseInput(prev + currentDotDashRef.current + ' ').text,
              );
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
      closeAudioContext(audioInputRef.current);
      audioInputRef.current = null;
      analyserDecodeRef.current = null;
      isListeningRef.current = false;
      setIsListening(false);
      const message = getMicrophoneErrorMessage(error);
      setMicError(message);
      notifyError(message);
    }
  }, [enumerateAudioDevices, notifyError, frequency]);

  // Sync selectedDeviceId and isListening with refs
  useEffect(() => {
    selectedDeviceIdRef.current = selectedDeviceId;
  }, [selectedDeviceId]);

  useEffect(() => {
    receiveWpmRef.current = receiveWpm;
  }, [receiveWpm]);

  useEffect(() => {
    if (decodeFilterRef.current) {
      decodeFilterRef.current.frequency.value = frequency[0];
    }
  }, [frequency]);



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

      // Create a temporary audio context for the microphone test.
      const audioContext = createTemporaryAudioContext();
      if (!audioContext) {
        throw new Error('AudioContext is not available in this browser.');
      }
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
      isTestingMicRef.current = false;
      if (testMicAnimationRef.current) {
        cancelAnimationFrame(testMicAnimationRef.current);
        testMicAnimationRef.current = null;
      }
      if (testMicStreamRef.current) {
        testMicStreamRef.current.getTracks().forEach(track => track.stop());
        testMicStreamRef.current = null;
      }
      closeAudioContext(testMicAudioContextRef.current);
      testMicAudioContextRef.current = null;
      testMicAnalyserRef.current = null;
      setTestMicError(getMicrophoneErrorMessage(error));
      setIsTestingMic(false);
      setAudioLevel(0);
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

    closeAudioContext(testMicAudioContextRef.current);
    testMicAudioContextRef.current = null;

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

    closeAudioContext(audioInputRef.current);
    audioInputRef.current = null;

    analyserDecodeRef.current = null;
    decodeFilterRef.current = null;
    setDecodeConfidence(0);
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
        applyTextInput(item.input);
      } else {
        handleModeChange('morse-to-text');
        setMorseInput(clampMorseInput(item.output).text);
      }
    },
    [handleModeChange, applyTextInput],
  );

  // Build Morse code and the Morse-index to text-index map.
  // Prosign tags such as <SK> become one Morse group.
  const { morse: morseCode, mapping: morseToTextMapping } = useMemo(
    () => buildMorse(inputText),
    [inputText],
  );

  const playbackEstimateSeconds = useMemo(() => {
    const timing = calculateTiming(speed[0], useFarnsworthTiming);
    return estimatePlaybackSeconds(morseCode, timing);
  }, [morseCode, speed, useFarnsworthTiming]);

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
      startIndex = 0,
    ): Promise<number> => {
      const context = initAudioContext();
      if (!context) throw new Error('AudioContext not available');

      if (context.state === 'suspended') {
        await context.resume();
      }

      if (abortSignal.aborted) return 0;

      const { dotDuration } = timing;
      const gainValue = getGain(volume[0] / 100);
      const fadeTime = AUDIO_CONFIG.FADE_TIME;
      // Flash only when allowed and when the element rate is at or below 3 per second.
      const allowFlash =
        flashingEnabled &&
        !prefersReducedMotion &&
        isFlashRateSafe(dotDuration);

      // Build tone offsets once. Audio nodes are created only for the next
      // few seconds of audio, so long messages do not freeze the tab.
      const firstIndex = Math.max(
        0,
        Math.min(Math.floor(startIndex), morseString.length),
      );
      const { tones, totalDurationSeconds } = buildPlaybackToneSchedule(
        morseString,
        timing,
        morseToTextMapping,
        firstIndex,
      );
      const audioStartTime = context.currentTime + 0.05; // Small initial delay

      // Build a schedule of events for UI updates
      interface ScheduleEvent {
        time: number;
        type: 'start' | 'end';
        morseIndex: number;
        textIndex: number | null;
        dotDashType: 'dot' | 'dash' | null;
      }

      const schedule: ScheduleEvent[] = [];
      for (const tone of tones) {
        schedule.push({
          time: audioStartTime + tone.startOffset,
          type: 'start',
          morseIndex: tone.morseIndex,
          textIndex: tone.textIndex,
          dotDashType: tone.dotDashType,
        });
        schedule.push({
          time: audioStartTime + tone.startOffset + tone.duration,
          type: 'end',
          morseIndex: tone.morseIndex,
          textIndex: tone.textIndex,
          dotDashType: null,
        });
      }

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

      const activeOscillators = new Set<OscillatorNode>();
      const activeGainNodes = new Set<GainNode>();
      let nextToneIndex = 0;
      let pumpTimer: ReturnType<typeof setInterval> | null = null;
      let finishTimer: ReturnType<typeof setTimeout> | null = null;
      let cleanedUp = false;

      // Create and schedule one tone.
      const scheduleTone = (tone: PlaybackToneEvent) => {
        const toneStartTime = audioStartTime + tone.startOffset;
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
          toneStartTime + tone.duration - fadeTime,
        );
        gainNode.gain.linearRampToValueAtTime(
          0,
          toneStartTime + tone.duration,
        );

        activeOscillators.add(oscillator);
        activeGainNodes.add(gainNode);
        oscillator.onended = () => {
          activeOscillators.delete(oscillator);
          activeGainNodes.delete(gainNode);
          try {
            oscillator.disconnect();
          } catch {
            // Ignore
          }
          try {
            gainNode.disconnect();
          } catch {
            // Ignore
          }
        };

        oscillator.start(toneStartTime);
        oscillator.stop(toneStartTime + tone.duration);
      };

      // Schedule only the tones that start in the next few seconds.
      const pumpAudio = () => {
        if (abortSignal.aborted || cleanedUp) return;
        const horizon =
          context.currentTime + PLAYBACK_SCHEDULE_CONFIG.LOOKAHEAD_SECONDS;
        while (
          nextToneIndex < tones.length &&
          audioStartTime + tones[nextToneIndex].startOffset <= horizon
        ) {
          scheduleTone(tones[nextToneIndex]);
          nextToneIndex += 1;
        }
        if (nextToneIndex >= tones.length && pumpTimer !== null) {
          clearInterval(pumpTimer);
          pumpTimer = null;
        }
      };

      const clearTimers = () => {
        if (pumpTimer !== null) {
          clearInterval(pumpTimer);
          pumpTimer = null;
        }
        if (finishTimer !== null) {
          clearTimeout(finishTimer);
          finishTimer = null;
        }
      };

      const cleanup = () => {
        if (cleanedUp) return;
        cleanedUp = true;
        clearTimers();
        activeOscillators.forEach(osc => {
          try {
            osc.onended = null;
            osc.stop();
            osc.disconnect();
          } catch {
            // Ignore
          }
        });
        activeGainNodes.forEach(gain => {
          try {
            gain.disconnect();
          } catch {
            // Ignore
          }
        });
        activeOscillators.clear();
        activeGainNodes.clear();
        try {
          masterGain.disconnect();
        } catch {
          // Ignore
        }
      };

      pumpAudio();
      if (nextToneIndex < tones.length) {
        pumpTimer = setInterval(
          pumpAudio,
          PLAYBACK_SCHEDULE_CONFIG.PUMP_INTERVAL_MS,
        );
      }

      // Use requestAnimationFrame to sync UI with scheduled audio
      const startTime = context.currentTime;
      let eventIndex = 0;
      const isPlayingScheduled = true;

      const updateUI = () => {
        if (abortSignal.aborted || !isPlayingScheduled) {
          // Do not clear the UI if a newer playback run already started.
          if (playbackAbortControllerRef.current?.signal === abortSignal) {
            setCurrentDotDashType(null);
            setIsFlashing(false);
            setHighlightIndex(null);
            setCurrentTextIndex(null);
          }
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
        const abortHandler = () => {
          cleanup();
          resolve(0);
        };
        abortSignal.addEventListener('abort', abortHandler);

        finishTimer = setTimeout(() => {
          abortSignal.removeEventListener('abort', abortHandler);
          cleanup();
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

  const startPlayback = useCallback(
    async (startIndex = 0) => {
      if (!morseCode.trim()) return;

      // Stop any current run before this run starts.
      playbackAbortControllerRef.current?.abort();
      const controller = new AbortController();
      playbackAbortControllerRef.current = controller;
      const abortSignal = controller.signal;

      setIsPlaying(true);
      isPlayingRef.current = true;

      const context = initAudioContext();

      if (!context) {
        playbackAbortControllerRef.current = null;
        setIsPlaying(false);
        isPlayingRef.current = false;
        notifyError('Audio is not available in this browser.');
        return;
      }

      try {
        await context.resume();
        if (
          abortSignal.aborted ||
          playbackAbortControllerRef.current !== controller
        ) {
          return;
        }

        const wpm = speed[0];

        // Calculate timing based on whether Farnsworth timing is enabled
        const timing = calculateTiming(wpm, useFarnsworthTiming);

        // Track unique text characters played in this playback session
        charactersPlayedThisRunRef.current = 0;
        const uniqueCharsPlayed = new Set<number>();

        // Count unique characters for stats
        for (let i = startIndex; i < morseCode.length; i++) {
          const textIdx = morseToTextMapping[i];
          if (textIdx !== undefined && !uniqueCharsPlayed.has(textIdx)) {
            uniqueCharsPlayed.add(textIdx);
            charactersPlayedThisRunRef.current++;
          }
        }

        // Use scheduled playback for smooth, precise audio.
        // Repeat plays again after a short delay until stopped or aborted.
        let keepPlaying = true;
        let passStart = startIndex;
        while (keepPlaying && !abortSignal.aborted && isPlayingRef.current) {
          await playAllTonesScheduled(
            morseCode,
            timing,
            abortSignal,
            passStart,
          );
          passStart = 0;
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
        // Only the latest run may clean up shared playback state.
        if (playbackAbortControllerRef.current === controller) {
          playbackAbortControllerRef.current = null;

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
      }
    },
    [
      morseCode,
      speed,
      repeat,
      useFarnsworthTiming,
      morseToTextMapping,
      playAllTonesScheduled,
      initAudioContext,
      notifyError,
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

    await startPlayback(0);
  }, [startPlayback]);

  // Seek to a Morse position. During playback, continue from the new spot.
  const handleSeek = useCallback(
    (position: number) => {
      const startIndex = findMorseStartIndex(morseCode, position);
      if (startIndex < 0) return;

      if (isPlayingRef.current) {
        void startPlayback(startIndex);
        return;
      }

      // Show the chosen position in the output when not playing.
      setHighlightIndex(startIndex);
      setCurrentTextIndex(morseToTextMapping[startIndex] ?? null);
      setCurrentDotDashType(null);
      setIsFlashing(false);
    },
    [morseCode, morseToTextMapping, startPlayback],
  );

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

      applyTextInput(text);
    };

    reader.onerror = () => {
      console.error('Failed to read file');
      notifyError('Failed to read the file. Please try again.');
    };

    reader.readAsArrayBuffer(file);
  }, [notifyError, applyTextInput]);

  // --- WAV Export Function ---
  const cancelWavExport = useCallback(() => {
    wavExportAbortRef.current?.abort();
  }, []);

  const exportAsWav = useCallback(async () => {
    if (!morseCode.trim() || wavExportProgress !== null) return;

    const options = sanitizeWavExportOptions({
      repeatCount: wavRepeatCount,
      leadIn: wavLeadIn,
      sampleRate: wavSampleRate,
    });
    const sampleRate = options.sampleRate;
    const wpm = speed[0];
    const freq = frequency[0];

    // Calculate timing based on whether Farnsworth timing is enabled
    const timing = calculateTiming(wpm, useFarnsworthTiming);

    // Build the tone list (lead-in, repeats, gaps) and total duration.
    const schedule = buildWavSchedule(morseCode, timing, options);
    const durationError = getWavDurationError(schedule.durationSeconds);
    if (durationError) {
      notifyError(durationError);
      return;
    }

    const controller = new AbortController();
    wavExportAbortRef.current = controller;
    setWavExportProgress(0);

    try {
      const wavBlob = await renderMorseWav({
        schedule,
        sampleRate,
        frequency: freq,
        waveform,
        volume: volume[0],
        signal: controller.signal,
        onProgress: progress => {
          if (!controller.signal.aborted) {
            setWavExportProgress(progress);
          }
        },
      });

      if (controller.signal.aborted) return;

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
      if (isAbortError(error) || controller.signal.aborted) {
        showNotice({ type: 'info', message: 'WAV export cancelled.' });
      } else {
        console.error('WAV export failed:', error);
        notifyError('WAV export failed. Please try again.');
      }
    } finally {
      if (wavExportAbortRef.current === controller) {
        wavExportAbortRef.current = null;
      }
      setWavExportProgress(null);
    }
  }, [
    morseCode,
    speed,
    frequency,
    volume,
    waveform,
    useFarnsworthTiming,
    wavRepeatCount,
    wavLeadIn,
    wavSampleRate,
    wavExportProgress,
    showNotice,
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

  // Export custom presets, station profile, and settings as one JSON file.
  const handleExportShare = useCallback(() => {
    try {
      const shareFile = buildShareFile({
        stationProfile: profile,
        customPresets,
        settings: {
          speed: speed[0],
          frequency: frequency[0],
          volume: volume[0],
          receiveWpm,
          waveform,
          repeat,
          useFarnsworthTiming,
          flashingEnabled,
        },
      });
      const blob = new Blob([`${JSON.stringify(shareFile, null, 2)}\n`], {
        type: 'application/json;charset=utf-8',
      });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');

      link.download = `morse_settings_${new Date()
        .toISOString()
        .replace(/[:.]/g, '-')}.json`;
      link.href = url;
      link.style.display = 'none';

      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);

      setTimeout(() => URL.revokeObjectURL(url), 100);
      showNotice({
        type: 'success',
        message: 'Presets and settings exported as a JSON file.',
      });
    } catch (error) {
      console.error('Settings export failed:', error);
      notifyError('Could not export presets and settings. Please try again.');
    }
  }, [
    profile,
    customPresets,
    speed,
    frequency,
    volume,
    receiveWpm,
    waveform,
    repeat,
    useFarnsworthTiming,
    flashingEnabled,
    showNotice,
    notifyError,
  ]);

  // Import custom presets, station profile, and settings from a JSON file.
  const handleImportShare = useCallback(
    async (file: File) => {
      if (file.size > SHARE_FILE_MAX_BYTES) {
        notifyError(
          'That file is too large. Choose a settings JSON file from this app.',
        );
        return;
      }

      try {
        const text = await readShareFileText(file);
        const result = parseShareFile(text);
        if (!result.ok) {
          notifyError(result.error);
          return;
        }

        const data = result.data;
        if (data.customPresets !== undefined) {
          setCustomPresets(data.customPresets);
        }
        if (data.stationProfile !== undefined) {
          setStoredProfile(data.stationProfile);
        }
        if (data.settings) {
          const imported = data.settings;
          if (imported.speed !== undefined) setSpeed([imported.speed]);
          if (imported.frequency !== undefined) {
            setFrequency([imported.frequency]);
          }
          if (imported.volume !== undefined) setVolume([imported.volume]);
          if (imported.receiveWpm !== undefined) {
            setReceiveWpm([imported.receiveWpm]);
          }
          if (imported.waveform !== undefined) {
            setWaveform(imported.waveform);
          }
          if (imported.repeat !== undefined) setRepeat(imported.repeat);
          if (imported.useFarnsworthTiming !== undefined) {
            setUseFarnsworthTiming(imported.useFarnsworthTiming);
          }
          if (imported.flashingEnabled !== undefined) {
            setFlashingEnabled(imported.flashingEnabled);
          }
        }

        showNotice({
          type: 'success',
          message: summarizeShareImport(data),
        });
      } catch (error) {
        console.error('Settings import failed:', error);
        notifyError(
          'Could not read this file. Choose a settings JSON file exported from this app.',
        );
      }
    },
    [
      notifyError,
      setCustomPresets,
      setStoredProfile,
      setSpeed,
      setFrequency,
      setVolume,
      setReceiveWpm,
      setWaveform,
      setRepeat,
      setUseFarnsworthTiming,
      setFlashingEnabled,
      showNotice,
    ],
  );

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
    [
      speed,
      repeat,
      frequency,
      showNotice,
      setSpeed,
      setRepeat,
      setFrequency,
    ],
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
          <BandPlanCard
            startExpanded={false}
            speed={speed[0]}
            useFarnsworthTiming={useFarnsworthTiming}
          />
          <QCodeTable startExpanded={false} />
          {conversionMode === 'practice' ? (
            <div className='animate-fade-in-up space-y-4'>
              <div className='flex justify-center gap-2'>
                <Button
                  variant={practiceView === 'quiz' ? 'default' : 'outline'}
                  size='sm'
                  onClick={() => setPracticeView('quiz')}
                >
                  Practice Quiz
                </Button>
                <Button
                  variant={practiceView === 'qso' ? 'default' : 'outline'}
                  size='sm'
                  onClick={() => setPracticeView('qso')}
                >
                  On-Air QSO Simulator
                </Button>
                <Button
                  variant={practiceView === 'keyer' ? 'default' : 'outline'}
                  size='sm'
                  onClick={() => setPracticeView('keyer')}
                >
                  Keyer Practice
                </Button>
                <Button
                  variant={practiceView === 'drills' ? 'default' : 'outline'}
                  size='sm'
                  onClick={() => setPracticeView('drills')}
                >
                  Callsign Drills
                </Button>
              </div>
              {practiceView === 'quiz' ? (
                <PracticeQuiz />
              ) : practiceView === 'qso' ? (
                <QsoSimulator profile={profile} />
              ) : practiceView === 'keyer' ? (
                <KeyerPractice />
              ) : (
                <ContestDrills />
              )}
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
                        ? 'ring-4 ring-blue-700 shadow-lg shadow-blue-700/30 dark:ring-blue-400'
                        : 'ring-4 ring-orange-700 shadow-lg shadow-orange-700/30 dark:ring-orange-400'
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
              invalidMorseTokens={invalidMorseTokens}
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
              receiveWpm={receiveWpm}
              onReceiveWpmChange={value => setReceiveWpm([value])}
              signalConfidence={decodeConfidence}
              decodeFrequency={frequency[0]}
              onDecodeFrequencyChange={value =>
                setFrequency([value])
              }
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
                onSeek={handleSeek}
              />
            </div>
          )}

          {/* Controls Toggle - Only for Text to Morse mode */}
          {conversionMode === 'text-to-morse' && (
            <div className='animate-fade-in-up stagger-4'>
              <button
                type='button'
                onClick={() => setShowControls(!showControls)}
                aria-expanded={showControls}
                aria-controls='desktop-control-panel'
                className='flex w-full items-center justify-between rounded-lg border bg-card px-4 py-3 text-sm font-medium transition-colors hover:bg-accent md:hidden'
              >
                <div className='flex items-center gap-2'>
                  <Smartphone className='h-4 w-4' aria-hidden='true' />
                  <span>Settings</span>
                </div>
                <span
                  aria-hidden='true'
                  className={`transition-transform duration-200 ${
                    showControls ? 'rotate-180' : ''
                  }`}
                >
                  ▼
                </span>
              </button>
              {/* Desktop toggle - always visible on desktop */}
              <button
                type='button'
                onClick={() => setShowControls(!showControls)}
                aria-expanded={showControls}
                aria-controls='desktop-control-panel'
                className='hidden w-full items-center justify-between rounded-lg border bg-card px-4 py-3 text-sm font-medium transition-colors hover:bg-accent md:flex'
              >
                <div className='flex items-center gap-2'>
                  <Settings2 className='h-4 w-4' aria-hidden='true' />
                  <span>Playback Settings</span>
                </div>
                <span
                  aria-hidden='true'
                  className={`transition-transform duration-200 ${
                    showControls ? 'rotate-180' : ''
                  }`}
                >
                  ▼
                </span>
              </button>
              {/* Mobile settings button - opens bottom sheet */}
              <button
                type='button'
                onClick={() => setShowSettingsSheet(true)}
                aria-haspopup='dialog'
                className='flex w-full items-center justify-between rounded-lg border bg-card px-4 py-3 text-sm font-medium transition-colors hover:bg-accent md:hidden'
              >
                <div className='flex items-center gap-2'>
                  <Settings2 className='h-4 w-4' aria-hidden='true' />
                  <span>Playback Settings</span>
                </div>
                <span aria-hidden='true' className='text-muted-foreground'>
                  ▼
                </span>
              </button>
            </div>
          )}

          {/* Control Panel - Desktop version - Only visible on md+ screens */}
          {(conversionMode === 'text-to-morse' ||
            conversionMode === 'morse-to-text') &&
            showControls && (
              <div
                id='desktop-control-panel'
                className='animate-fade-in-up stagger-5 hidden md:block'
              >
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
                      estimatedPlaybackSeconds={playbackEstimateSeconds}
                      wavExportProgress={wavExportProgress}
                      onCancelWavExport={cancelWavExport}
                      currentDotDashType={currentDotDashType}
                      isBottomSheet={false}
                      useFarnsworthTiming={useFarnsworthTiming}
                      setUseFarnsworthTiming={setUseFarnsworthTiming}
                      flashingEnabled={flashingEnabled}
                      setFlashingEnabled={setFlashingEnabled}
                      reducedMotion={prefersReducedMotion}
                      onExportShare={handleExportShare}
                      onImportShare={handleImportShare}
                      onClearSavedData={handleClearSavedData}
                      wavRepeatCount={wavRepeatCount}
                      setWavRepeatCount={setWavRepeatCount}
                      wavLeadIn={wavLeadIn}
                      setWavLeadIn={setWavLeadIn}
                      wavSampleRate={wavSampleRate}
                      setWavSampleRate={setWavSampleRate}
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
                  estimatedPlaybackSeconds={playbackEstimateSeconds}
                  wavExportProgress={wavExportProgress}
                  onCancelWavExport={cancelWavExport}
                  currentDotDashType={currentDotDashType}
                  isBottomSheet={true}
                  useFarnsworthTiming={useFarnsworthTiming}
                  setUseFarnsworthTiming={setUseFarnsworthTiming}
                  flashingEnabled={flashingEnabled}
                  setFlashingEnabled={setFlashingEnabled}
                  reducedMotion={prefersReducedMotion}
                  onExportShare={handleExportShare}
                  onImportShare={handleImportShare}
                  onClearSavedData={handleClearSavedData}
                  wavRepeatCount={wavRepeatCount}
                  setWavRepeatCount={setWavRepeatCount}
                  wavLeadIn={wavLeadIn}
                  setWavLeadIn={setWavLeadIn}
                  wavSampleRate={wavSampleRate}
                  setWavSampleRate={setWavSampleRate}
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
