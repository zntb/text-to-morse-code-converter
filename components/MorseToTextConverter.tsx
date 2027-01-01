'use client';

import React, { useRef, useState } from 'react';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { AudioInputModeToggle, AudioInputMode } from './conversion-mode-toggle';
import { Volume2, Mic, MicOff, X } from 'lucide-react';
import {
  DECODER_CONFIG,
  getSignalQuality,
  getSignalQualityLabel,
} from '@/lib/morse-decoder';
import {
  AUDIO_FILE_CONFIG,
  decodeAudioSamples,
  isSupportedAudioFile,
} from '@/lib/audio-file-decoder';
import { AUDIO_SLIDER_CONFIG } from '@/lib/constants';
import {
  INVALID_MORSE_MARKER,
  normalizeMorseInput,
  type InvalidMorseToken,
} from '@/lib/morse-conversion';
import {
  MORSE_INPUT_MAX_LENGTH,
  clampMorseInput,
  getInputLimitMessage,
} from '@/lib/input-limits';
import {
  closeAudioContext,
  createTemporaryAudioContext,
} from '@/lib/audio-context';

interface MorseToTextConverterProps {
  audioInputMode: AudioInputMode;
  setAudioInputMode: (mode: AudioInputMode) => void;
  isListening: boolean;
  morseInput: string;
  setMorseInput: (morse: string) => void;
  decodedText: string;
  audioDevices: MediaDeviceInfo[];
  selectedDeviceId: string;
  setSelectedDeviceId: (id: string) => void;
  startAudioRecognition: () => Promise<void>;
  stopAudioRecognition: () => void;
  enumerateAudioDevices: (requirePermission?: boolean) => Promise<void>;
  isTestingMic: boolean;
  startTestMicrophone: () => Promise<void>;
  stopTestMicrophone: () => void;
  audioLevel: number;
  testMicError: string | null;
  /** Error message when microphone recognition cannot start. */
  micError?: string | null;
  /** Receive speed used by the decoder timing thresholds. */
  receiveWpm?: number;
  /** Called when the receive speed changes. */
  onReceiveWpmChange?: (wpm: number) => void;
  /** Current signal quality from 0 to 100. */
  signalConfidence?: number;
  /** Tone frequency in Hz used by the decoder band-pass filter. */
  decodeFrequency?: number;
  /** Called when the tone frequency used for file decoding changes. */
  onDecodeFrequencyChange?: (hz: number) => void;
  /** Invalid Morse codes in the input, to help the user fix them. */
  invalidMorseTokens?: InvalidMorseToken[];
}

export default function MorseToTextConverter({
  audioInputMode,
  setAudioInputMode,
  isListening,
  morseInput,
  setMorseInput,
  decodedText,
  audioDevices,
  selectedDeviceId,
  setSelectedDeviceId,
  startAudioRecognition,
  stopAudioRecognition,
  enumerateAudioDevices,
  isTestingMic,
  startTestMicrophone,
  stopTestMicrophone,
  audioLevel,
  testMicError,
  micError = null,
  receiveWpm = DECODER_CONFIG.DEFAULT_WPM,
  onReceiveWpmChange,
  signalConfidence = 0,
  decodeFrequency = 700,
  onDecodeFrequencyChange,
  invalidMorseTokens = [],
}: MorseToTextConverterProps) {
  const confidence = Math.min(100, Math.max(0, signalConfidence));
  const quality = getSignalQuality(confidence);
  const confidenceBarClass =
    quality === 'good'
      ? 'bg-green-500'
      : quality === 'fair'
      ? 'bg-yellow-500'
      : 'bg-destructive';

  const [fileError, setFileError] = useState<string | null>(null);
  const [isDecoding, setIsDecoding] = useState(false);
  const [detectedWpm, setDetectedWpm] = useState<number | null>(null);
  const [loadedFileName, setLoadedFileName] = useState<string | null>(null);
  const loadedAudioRef = useRef<{
    samples: Float32Array;
    sampleRate: number;
  } | null>(null);

  const decodeSamples = (
    samples: Float32Array,
    sampleRate: number,
    wpm: number | null,
  ) => {
    const result = decodeAudioSamples(samples, sampleRate, decodeFrequency, wpm);
    const clamped = clampMorseInput(result.morse);
    setMorseInput(clamped.text);
    if (wpm === null) {
      setDetectedWpm(result.detectedWpm);
      if (result.morse) {
        onReceiveWpmChange?.(result.detectedWpm);
      }
    }
    if (result.morse) {
      setFileError(null);
    } else {
      setFileError(
        'No Morse code found in this audio file. Try a different tone frequency or speed.',
      );
    }
  };

  const handleAudioFileChange = async (
    e: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const input = e.target;
    const file = input.files?.[0];
    if (!file) return;

    setFileError(null);
    setDetectedWpm(null);
    setLoadedFileName(null);
    loadedAudioRef.current = null;

    if (!isSupportedAudioFile(file.name)) {
      setFileError('Unsupported file type. Use a WAV, MP3, OGG, or M4A file.');
      input.value = '';
      return;
    }
    if (file.size > AUDIO_FILE_CONFIG.MAX_FILE_BYTES) {
      setFileError('Audio file is too large. The maximum size is 10 MB.');
      input.value = '';
      return;
    }

    setIsDecoding(true);
    try {
      const arrayBuffer = await file.arrayBuffer();
      const audioContext = createTemporaryAudioContext();
      if (!audioContext) {
        throw new Error('Audio decoding is not available in this browser.');
      }

      try {
        const audioBuffer = await audioContext.decodeAudioData(
          arrayBuffer.slice(0),
        );
        const samples = new Float32Array(audioBuffer.getChannelData(0));
        const data = { samples, sampleRate: audioBuffer.sampleRate };
        loadedAudioRef.current = data;
        setLoadedFileName(file.name);
        decodeSamples(data.samples, data.sampleRate, null);
      } finally {
        closeAudioContext(audioContext);
      }
    } catch (error) {
      console.error('Failed to decode audio file:', error);
      setFileError(
        'Could not decode this audio file. Use a WAV, MP3, OGG, or M4A file.',
      );
    } finally {
      setIsDecoding(false);
    }
  };

  const handleDecodeAgain = () => {
    const data = loadedAudioRef.current;
    if (!data) return;
    decodeSamples(data.samples, data.sampleRate, receiveWpm);
  };
  return (
    <>
      {/* Audio Input Mode Toggle */}
      <div className='animate-fade-in-up stagger-1'>
        <Card className='overflow-hidden'>
          <CardHeader className='pb-4'>
            <div className='flex items-center gap-2'>
              <Mic className='h-4 w-4 text-primary' />
              <span className='text-sm font-medium'>Audio Input</span>
            </div>
          </CardHeader>
          <CardContent className='space-y-4'>
            <AudioInputModeToggle
              audioInputMode={audioInputMode}
              setAudioInputMode={setAudioInputMode}
              isListening={isListening}
            />

            {/* Microphone Input Section */}
            {audioInputMode === 'microphone' && (
              <div className='flex flex-col items-center gap-4 py-4'>
                {/* Receive speed and tone filter */}
                <div className='w-full max-w-xs space-y-2'>
                  <div className='flex items-center justify-between gap-2'>
                    <label
                      htmlFor='receive-wpm'
                      className='text-sm font-medium'
                    >
                      Receive speed
                    </label>
                    <span className='rounded-md bg-primary/10 px-2 py-0.5 text-xs font-mono text-primary'>
                      {receiveWpm} WPM
                    </span>
                  </div>
                  {onReceiveWpmChange && (
                    <input
                      id='receive-wpm'
                      type='range'
                      min={DECODER_CONFIG.MIN_WPM}
                      max={DECODER_CONFIG.MAX_WPM}
                      step={1}
                      aria-valuetext={`${receiveWpm} WPM`}
                      value={receiveWpm}
                      onChange={e =>
                        onReceiveWpmChange(Number(e.target.value))
                      }
                      className='w-full'
                    />
                  )}
                  <p className='text-xs text-muted-foreground'>
                    Listening for a {decodeFrequency} Hz tone. Match the tone
                    and speed of the sending station.
                  </p>
                </div>

                {/* Device Selection */}
                <div className='w-full max-w-xs'>
                  <label
                    htmlFor='microphone-select'
                    className='text-sm font-medium mb-2 block'
                  >
                    Select Microphone
                  </label>
                  <div className='flex gap-2'>
                    <select
                      id='microphone-select'
                      value={selectedDeviceId}
                      onChange={e => {
                        console.log(
                          'Device selection changed:',
                          e.target.value,
                        );
                        setSelectedDeviceId(e.target.value);
                      }}
                      className='w-full rounded-md border border-input bg-background px-3 py-2 text-sm'
                      disabled={isListening}
                    >
                      {audioDevices.length === 0 ? (
                        <option value=''>No microphone listed - click Refresh</option>
                      ) : (
                        audioDevices.map(device => (
                          <option key={device.deviceId} value={device.deviceId}>
                            {device.label ||
                              `Microphone ${device.deviceId.slice(0, 8)}`}
                          </option>
                        ))
                      )}
                    </select>
                    <Button
                      variant='outline'
                      size='sm'
                      onClick={() => enumerateAudioDevices(true)}
                      disabled={isListening}
                      title='Refresh microphone list'
                    >
                      Refresh
                    </Button>
                  </div>
                </div>

                <Button
                  onClick={
                    isListening ? stopAudioRecognition : startAudioRecognition
                  }
                  size='lg'
                  className={`gap-2 ${
                    isListening
                      ? 'bg-destructive hover:bg-destructive/90 animate-pulse-glow'
                      : ''
                  }`}
                  disabled={!selectedDeviceId && audioDevices.length > 0}
                >
                  {isListening ? (
                    <>
                      <MicOff className='h-4 w-4' />
                      Stop Listening
                    </>
                  ) : (
                    <>
                      <Mic className='h-4 w-4' />
                      Start Listening
                    </>
                  )}
                </Button>
                <p className='text-xs text-muted-foreground text-center'>
                  {isListening
                    ? 'Listening for Morse code... Speak or play Morse audio'
                    : 'Select a microphone and click start to begin'}
                </p>

                {/* Signal quality display */}
                {isListening && (
                  <div className='w-full max-w-xs space-y-1'>
                    <div className='flex items-center justify-between text-xs text-muted-foreground'>
                      <span>Signal quality</span>
                      <span className='font-medium'>
                        {getSignalQualityLabel(confidence)}
                      </span>
                    </div>
                    <div className='h-2 w-full overflow-hidden rounded-full bg-secondary'>
                      <div
                        className={`h-full transition-all duration-150 ${confidenceBarClass}`}
                        style={{ width: `${confidence}%` }}
                      />
                    </div>
                  </div>
                )}
                {!isListening && (
                  <p className='text-xs text-muted-foreground text-center'>
                    Your browser asks for microphone permission only when you
                    click Start Listening. The microphone is released when you
                    stop or leave this mode.
                  </p>
                )}

                {/* Recognition error display */}
                {micError && (
                  <div
                    role='alert'
                    className='w-full max-w-xs rounded-md bg-destructive/10 p-3 text-sm text-destructive'
                  >
                    {micError}
                  </div>
                )}

                {/* Test Microphone Section */}
                <div className='flex flex-col items-center gap-4 py-4 border-t mt-4'>
                  <Button
                    onClick={
                      isTestingMic ? stopTestMicrophone : startTestMicrophone
                    }
                    variant={isTestingMic ? 'secondary' : 'outline'}
                    size='lg'
                    className='gap-2'
                    disabled={!selectedDeviceId && audioDevices.length > 0}
                  >
                    {isTestingMic ? (
                      <>
                        <MicOff className='h-4 w-4' />
                        Stop Test
                      </>
                    ) : (
                      <>
                        <Volume2 className='h-4 w-4' />
                        Test Microphone
                      </>
                    )}
                  </Button>

                  {/* Audio Level Visualization */}
                  {isTestingMic && (
                    <div className='w-full max-w-xs space-y-2'>
                      <div className='flex items-center justify-between text-xs text-muted-foreground'>
                        <span>Volume Level</span>
                        <span
                          className={`font-medium ${
                            audioLevel > 2
                              ? 'text-green-700 dark:text-green-400'
                              : 'text-yellow-700 dark:text-yellow-400'
                          }`}
                        >
                          {audioLevel > 2
                            ? 'Microphone Active'
                            : 'No Input Detected'}
                        </span>
                      </div>
                      <div className='h-3 w-full overflow-hidden rounded-full bg-secondary'>
                        <div
                          className={`h-full transition-all duration-75 ${
                            audioLevel > 2 ? 'bg-green-500' : 'bg-yellow-500'
                          }`}
                          style={{ width: `${audioLevel}%` }}
                        />
                      </div>
                    </div>
                  )}

                  {/* Error Display */}
                  {testMicError && (
                    <div className='w-full max-w-xs rounded-md bg-destructive/10 p-3 text-sm text-destructive'>
                      {testMicError}
                    </div>
                  )}

                  <p className='text-xs text-muted-foreground text-center'>
                    {isTestingMic
                      ? 'Testing microphone... Make some noise to see the level'
                      : 'Test your microphone before starting recognition'}
                  </p>
                </div>
              </div>
            )}

            {/* File Input Section */}
            {audioInputMode === 'file' && (
              <div className='flex flex-col items-center gap-4 py-4'>
                {/* File decode settings */}
                <div className='w-full max-w-xs space-y-4'>
                  <div className='space-y-2'>
                    <div className='flex items-center justify-between gap-2'>
                      <label
                        htmlFor='decode-tone-file'
                        className='text-sm font-medium'
                      >
                        Tone frequency
                      </label>
                      <span className='rounded-md bg-primary/10 px-2 py-0.5 text-xs font-mono text-primary'>
                        {decodeFrequency} Hz
                      </span>
                    </div>
                    {onDecodeFrequencyChange && (
                      <input
                        id='decode-tone-file'
                        type='range'
                        min={AUDIO_SLIDER_CONFIG.frequency.min}
                        max={AUDIO_SLIDER_CONFIG.frequency.max}
                        step={AUDIO_SLIDER_CONFIG.frequency.step}
                        aria-valuetext={`${decodeFrequency} Hz`}
                        value={decodeFrequency}
                        onChange={e =>
                          onDecodeFrequencyChange(Number(e.target.value))
                        }
                        className='w-full'
                      />
                    )}
                  </div>

                  <div className='space-y-2'>
                    <div className='flex items-center justify-between gap-2'>
                      <label
                        htmlFor='receive-wpm-file'
                        className='text-sm font-medium'
                      >
                        Receive speed
                      </label>
                      <span className='rounded-md bg-primary/10 px-2 py-0.5 text-xs font-mono text-primary'>
                        {receiveWpm} WPM
                      </span>
                    </div>
                    {onReceiveWpmChange && (
                      <input
                        id='receive-wpm-file'
                        type='range'
                        min={DECODER_CONFIG.MIN_WPM}
                        max={DECODER_CONFIG.MAX_WPM}
                        step={1}
                        aria-valuetext={`${receiveWpm} WPM`}
                        value={receiveWpm}
                        onChange={e =>
                          onReceiveWpmChange(Number(e.target.value))
                        }
                        className='w-full'
                      />
                    )}
                    {detectedWpm !== null && (
                      <p className='text-xs text-muted-foreground'>
                        Detected speed: {detectedWpm} WPM
                      </p>
                    )}
                  </div>
                </div>

                <input
                  type='file'
                  accept='.wav,.mp3,.ogg,.m4a,audio/*'
                  onChange={handleAudioFileChange}
                  className='hidden'
                  id='audio-file-input'
                />
                <Button
                  variant='outline'
                  onClick={() =>
                    document.getElementById('audio-file-input')?.click()
                  }
                  size='lg'
                  className='gap-2'
                  disabled={isDecoding}
                >
                  <Volume2 className='h-4 w-4' />
                  {isDecoding ? 'Decoding...' : 'Load Audio File'}
                </Button>
                {(loadedFileName || detectedWpm !== null) && (
                  <div className='flex flex-col items-center gap-2'>
                    {loadedFileName && (
                      <p className='text-xs text-muted-foreground text-center'>
                        Loaded: {loadedFileName}
                      </p>
                    )}
                    <Button
                      variant='secondary'
                      size='sm'
                      onClick={handleDecodeAgain}
                      disabled={isDecoding || !loadedFileName}
                    >
                      Decode again
                    </Button>
                    <p className='text-xs text-muted-foreground text-center'>
                      Adjust the speed or tone, then click Decode again.
                    </p>
                  </div>
                )}
                {fileError && (
                  <div
                    role='alert'
                    className='w-full max-w-xs rounded-md bg-destructive/10 p-3 text-sm text-destructive'
                  >
                    {fileError}
                  </div>
                )}
                <p className='text-xs text-muted-foreground text-center'>
                  Load an audio file containing Morse code. Supported formats:
                  WAV, MP3, OGG, and M4A.
                </p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Morse Input Section */}
      <div className='animate-fade-in-up stagger-2'>
        <Card className='overflow-hidden'>
          <CardHeader className='pb-4'>
            <div className='flex items-center gap-2'>
              <span className='text-primary'>· –</span>
              <span className='text-sm font-medium'>Morse Input</span>
            </div>
          </CardHeader>
          <CardContent className='space-y-4'>
            <div className='relative'>
              <textarea
                aria-label='Morse code input'
                value={morseInput}
                onChange={e =>
                  setMorseInput(
                    clampMorseInput(normalizeMorseInput(e.target.value)).text,
                  )
                }
                placeholder='Enter Morse code here (e.g., ... --- ... or ··· ——— ··· for SOS)'
                className='min-h-[100px] w-full rounded-md border border-input bg-background px-3 py-2 pr-10 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50'
              />
              {morseInput.length > 0 && (
                <button
                  type='button'
                  aria-label='Clear Morse input'
                  title='Clear Morse input'
                  onClick={() => setMorseInput('')}
                  className='absolute right-2 top-2 rounded-sm p-1 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground'
                >
                  <X className='h-4 w-4' />
                </button>
              )}
            </div>
            <p className='text-xs text-muted-foreground'>
              Use dots (.) and dashes (-) separated by spaces. Use / for word
              gaps. You can also paste Unicode dots and dashes (··· ——— ···)
              or the copied audio symbols with | gaps.
            </p>
            {morseInput.length >= MORSE_INPUT_MAX_LENGTH && (
              <p
                role='status'
                className='rounded-md bg-destructive/10 px-3 py-2 text-xs text-destructive'
              >
                {getInputLimitMessage(MORSE_INPUT_MAX_LENGTH, 'Morse input')}
              </p>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Decoded Text Output */}
      <div className='animate-fade-in-up stagger-3'>
        <Card className='overflow-hidden'>
          <CardHeader className='pb-4'>
            <div className='flex items-center gap-2'>
              <Volume2 className='h-4 w-4 text-primary' />
              <span className='text-sm font-medium'>Decoded Text</span>
            </div>
          </CardHeader>
          <CardContent className='space-y-4'>
            <div className='min-h-[100px] rounded-md border border-input bg-background px-3 py-2 text-sm'>
              {decodedText || (
                <span className='text-muted-foreground'>
                  Decoded text will appear here...
                </span>
              )}
            </div>
            {invalidMorseTokens.length > 0 && (
              <p
                role='status'
                className='rounded-md bg-destructive/10 px-3 py-2 text-xs text-destructive'
              >
                Invalid Morse codes are shown as {INVALID_MORSE_MARKER}. Check
                these tokens:{' '}
                <span className='font-mono'>
                  {invalidMorseTokens
                    .map(token =>
                      token.reversedCharacter
                        ? `${token.code} (reversed: ${token.reversedCode} = ${token.reversedCharacter})`
                        : token.code,
                    )
                    .join(' ')}
                </span>
              </p>
            )}
          </CardContent>
        </Card>
      </div>
    </>
  );
}
