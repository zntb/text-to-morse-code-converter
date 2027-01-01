'use client';

import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import AudioSlider from './AudioSlider';
import { AUDIO_SLIDER_CONFIG, QUICK_SPEED_WPM } from '@/lib/constants';
import {
  WAV_DEFAULT_OPTIONS,
  WAV_LEAD_IN_MODES,
  WAV_MAX_REPEAT,
  WAV_MIN_REPEAT,
  WAV_SAMPLE_RATES,
  type WavLeadInMode,
  type WavSampleRate,
} from '@/lib/wav-export';
import {
  Play,
  Square,
  UploadCloud,
  Download,
  RotateCcw,
  Repeat,
  Volume2,
  Trash2,
} from 'lucide-react';
import ResetDialog from './reset-dialog';
import SwitchToggle from './SwitchToggle';
import ShareSettingsSection from './ShareSettingsSection';
import {
  formatPlaybackDuration,
  isLongPlayback,
} from '@/lib/playback';
import React, { useRef, useCallback } from 'react';

type WaveformType = 'sine' | 'square' | 'sawtooth' | 'triangle';

interface ControlPanelProps {
  speed: number[];
  setSpeed: (val: number[]) => void;
  frequency: number[];
  setFrequency: (val: number[]) => void;
  volume: number[];
  setVolume: (val: number[]) => void;
  waveform: WaveformType;
  setWaveform: (val: WaveformType) => void;
  repeat: boolean;
  setRepeat: (flag: boolean) => void;
  playMorseCode: () => void;
  isPlaying: boolean;
  morseCode: string;
  stopPlayback: () => void;
  setInputText: (v: string) => void;
  fileInputRef: React.RefObject<HTMLInputElement | null>;
  handleUpload: (e: React.ChangeEvent<HTMLInputElement>) => void;
  handleDownload: () => void;
  exportAsWav: () => void;
  currentDotDashType: 'dot' | 'dash' | null;
  isBottomSheet?: boolean;
  useFarnsworthTiming?: boolean;
  setUseFarnsworthTiming?: (val: boolean) => void;
  flashingEnabled?: boolean;
  setFlashingEnabled?: (val: boolean) => void;
  reducedMotion?: boolean;
  /** Export presets, station profile, and settings as a JSON file. */
  onExportShare?: () => void;
  /** Import a JSON file with presets, station profile, and settings. */
  onImportShare?: (file: File) => void | Promise<void>;
  /** WAV export repeat count (1-10). */
  wavRepeatCount?: number;
  setWavRepeatCount?: (value: number) => void;
  /** WAV lead-in before the message for VOX. */
  wavLeadIn?: WavLeadInMode;
  setWavLeadIn?: (value: WavLeadInMode) => void;
  /** WAV export sample rate in Hz. */
  wavSampleRate?: WavSampleRate;
  setWavSampleRate?: (value: WavSampleRate) => void;
  /** Estimated playback time for one pass in seconds. */
  estimatedPlaybackSeconds?: number;
  /** WAV export progress from 0 to 1, or null when no export is running. */
  wavExportProgress?: number | null;
  /** Cancel a running WAV export. */
  onCancelWavExport?: () => void;
  /** Clear saved settings, presets, profile, history, and practice progress. */
  onClearSavedData?: () => void;
}

export default function ControlPanel({
  speed,
  setSpeed,
  frequency,
  setFrequency,
  volume,
  setVolume,
  waveform,
  setWaveform,
  repeat,
  setRepeat,
  playMorseCode,
  isPlaying,
  morseCode,
  stopPlayback,
  setInputText,
  fileInputRef,
  handleUpload,
  handleDownload,
  exportAsWav,
  currentDotDashType,
  isBottomSheet = false,
  useFarnsworthTiming = false,
  setUseFarnsworthTiming,
  flashingEnabled = true,
  setFlashingEnabled,
  reducedMotion = false,
  onExportShare,
  onImportShare,
  wavRepeatCount = WAV_DEFAULT_OPTIONS.repeatCount,
  setWavRepeatCount,
  wavLeadIn = WAV_DEFAULT_OPTIONS.leadIn,
  setWavLeadIn,
  wavSampleRate = WAV_DEFAULT_OPTIONS.sampleRate,
  setWavSampleRate,
  estimatedPlaybackSeconds,
  wavExportProgress = null,
  onCancelWavExport,
  onClearSavedData,
}: ControlPanelProps) {
  const hasContent = morseCode.trim();
  const isExportingWav = typeof wavExportProgress === 'number';
  const wavProgressPercent = isExportingWav
    ? Math.round(Math.min(1, Math.max(0, wavExportProgress)) * 100)
    : 0;
  const showEstimate =
    typeof estimatedPlaybackSeconds === 'number' &&
    Number.isFinite(estimatedPlaybackSeconds) &&
    estimatedPlaybackSeconds > 0;
  const longPlayback = showEstimate
    ? isLongPlayback(estimatedPlaybackSeconds)
    : false;
  const touchStartX = useRef<number | null>(null);
  const touchStartY = useRef<number | null>(null);
  const SWIPE_THRESHOLD = 50;

  // Handle swipe gestures for play/pause
  const handleTouchStart = useCallback((e: React.TouchEvent) => {
    touchStartX.current = e.touches[0].clientX;
    touchStartY.current = e.touches[0].clientY;
  }, []);

  const handleTouchEnd = useCallback(
    (e: React.TouchEvent) => {
      if (touchStartX.current === null || touchStartY.current === null) return;

      const touchEndX = e.changedTouches[0].clientX;
      const touchEndY = e.changedTouches[0].clientY;
      const deltaX = touchEndX - touchStartX.current;
      const deltaY = touchEndY - touchStartY.current;

      // Only trigger if horizontal swipe is dominant
      if (
        Math.abs(deltaX) > Math.abs(deltaY) &&
        Math.abs(deltaX) > SWIPE_THRESHOLD
      ) {
        if (deltaX > 0) {
          // Swipe right - Play
          if (!isPlaying && hasContent) {
            playMorseCode();
          }
        } else {
          // Swipe left - Stop
          if (isPlaying) {
            stopPlayback();
          }
        }
      }

      touchStartX.current = null;
      touchStartY.current = null;
    },
    [isPlaying, hasContent, playMorseCode, stopPlayback],
  );

  // LED indicator color based on current dot/dash type
  const getLedColor = () => {
    if (currentDotDashType === 'dot')
      return 'bg-blue-700 shadow-lg shadow-blue-700/70 dark:bg-blue-400';
    if (currentDotDashType === 'dash')
      return 'bg-orange-700 shadow-lg shadow-orange-700/70 dark:bg-orange-400';
    return 'bg-muted-foreground';
  };
  const ledLabel =
    currentDotDashType === 'dot'
      ? 'LED indicator: dot'
      : currentDotDashType === 'dash'
        ? 'LED indicator: dash'
        : 'LED indicator: idle';

  // Button sizes based on mode
  const buttonSize = isBottomSheet ? 'lg' : 'default';
  const secondaryButtonSize = isBottomSheet ? 'default' : 'sm';
  const iconSize = isBottomSheet ? 'h-5 w-5' : 'h-3 w-3';
  const playButtonIconSize = isBottomSheet ? 'h-6 w-6' : 'h-4 w-4';

  return (
    <div className={isBottomSheet ? 'space-y-6 pb-8' : 'space-y-6'}>
      {/* Speed, Frequency, and Volume Sliders */}
      <div
        className={isBottomSheet ? 'grid gap-6' : 'grid gap-6 sm:grid-cols-3'}
      >
        <div className={isBottomSheet ? 'space-y-4' : 'space-y-3'}>
          <AudioSlider
            id='speed-slider'
            label={AUDIO_SLIDER_CONFIG.speed.label}
            value={speed}
            onValueChange={setSpeed}
            min={AUDIO_SLIDER_CONFIG.speed.min}
            max={AUDIO_SLIDER_CONFIG.speed.max}
            step={AUDIO_SLIDER_CONFIG.speed.step}
            unit={AUDIO_SLIDER_CONFIG.speed.unit}
            minLabel='Slow'
            maxLabel='Fast'
            isBottomSheet={isBottomSheet}
          />
          <div
            role='group'
            aria-label='Quick speed buttons'
            className='flex flex-wrap gap-1'
          >
            {QUICK_SPEED_WPM.map(wpm => (
              <Button
                key={wpm}
                type='button'
                variant={speed[0] === wpm ? 'default' : 'outline'}
                size={isBottomSheet ? 'default' : 'sm'}
                aria-label={`Set speed to ${wpm} WPM`}
                aria-pressed={speed[0] === wpm}
                onClick={() => setSpeed([wpm])}
                className={`flex-1 text-xs ${
                  isBottomSheet ? 'h-10' : 'h-8'
                }`}
              >
                {wpm}
              </Button>
            ))}
          </div>
        </div>

        <AudioSlider
          id='freq-slider'
          label={AUDIO_SLIDER_CONFIG.frequency.label}
          value={frequency}
          onValueChange={setFrequency}
          min={AUDIO_SLIDER_CONFIG.frequency.min}
          max={AUDIO_SLIDER_CONFIG.frequency.max}
          step={AUDIO_SLIDER_CONFIG.frequency.step}
          unit={AUDIO_SLIDER_CONFIG.frequency.unit}
          isBottomSheet={isBottomSheet}
        />

        <AudioSlider
          id='volume-slider'
          label={AUDIO_SLIDER_CONFIG.volume.label}
          value={volume}
          onValueChange={setVolume}
          min={AUDIO_SLIDER_CONFIG.volume.min}
          max={AUDIO_SLIDER_CONFIG.volume.max}
          step={AUDIO_SLIDER_CONFIG.volume.step}
          unit={AUDIO_SLIDER_CONFIG.volume.unit}
          isBottomSheet={isBottomSheet}
        />

        {/* Waveform Selection */}
        <div className={isBottomSheet ? 'space-y-4' : 'space-y-3'}>
          <div className='flex items-center justify-between'>
            <Label
              htmlFor='waveform-select'
              className={
                isBottomSheet ? 'text-base font-medium' : 'text-sm font-medium'
              }
            >
              Waveform
            </Label>
            <span className='rounded-md bg-primary/10 px-3 py-1 text-sm font-mono text-primary capitalize'>
              {waveform}
            </span>
          </div>
          <div className='flex gap-2'>
            {(['sine', 'square', 'sawtooth', 'triangle'] as const).map(type => (
              <Button
                key={type}
                variant={waveform === type ? 'default' : 'outline'}
                size={isBottomSheet ? 'lg' : 'sm'}
                aria-pressed={waveform === type}
                onClick={() => setWaveform(type)}
                className={`flex-1 capitalize text-xs sm:text-xs ${
                  isBottomSheet ? 'h-10' : 'h-8'
                }`}
              >
                {type}
              </Button>
            ))}
          </div>
        </div>
      </div>

      {/* Main Controls */}
      <div className={isBottomSheet ? 'space-y-5' : 'space-y-4'}>
        {/* LED Indicator and Play/Stop Button */}
        <div className='flex items-center gap-3'>
          {/* LED Indicator */}
          <div className='flex flex-col items-center gap-1'>
            <div
              role='img'
              aria-label={ledLabel}
              className={`h-5 w-5 rounded-full transition-all duration-75 ${getLedColor()} ${
                currentDotDashType ? 'scale-110' : ''
              }`}
            />
            <span
              className={
                isBottomSheet
                  ? 'text-xs text-muted-foreground uppercase tracking-wider'
                  : 'text-[10px] text-muted-foreground uppercase tracking-wider'
              }
            >
              {currentDotDashType === 'dot'
                ? 'DOT'
                : currentDotDashType === 'dash'
                ? 'DASH'
                : 'LED'}
            </span>
          </div>

          {/* Play/Stop Button with touch/swipe support */}
          <div
            className='flex-1 touch-pan-y'
            onTouchStart={handleTouchStart}
            onTouchEnd={handleTouchEnd}
          >
            <Button
              onClick={playMorseCode}
              disabled={!hasContent}
              size={buttonSize}
              className={`w-full gap-2 transition-all ${
                isPlaying
                  ? 'bg-destructive hover:bg-destructive/90 animate-pulse-glow'
                  : ''
              }`}
            >
              {isPlaying ? (
                <>
                  <Square className={playButtonIconSize} />
                  {isBottomSheet ? 'Stop Playback' : 'Stop'}
                </>
              ) : (
                <>
                  <Play className={playButtonIconSize} />
                  {isBottomSheet ? 'Play Morse Code' : 'Play Morse Code'}
                </>
              )}
            </Button>
            {/* Swipe hint for mobile */}
            {isBottomSheet && (
              <p className='mt-2 text-center text-xs text-muted-foreground'>
                Swipe right to play • Swipe left to stop
              </p>
            )}
          </div>
        </div>

        {showEstimate && (
          <p
            role='status'
            className={`rounded-md px-3 py-2 text-xs ${
              longPlayback
                ? 'bg-destructive/10 text-destructive'
                : 'bg-muted text-muted-foreground'
            }`}
          >
            Estimated playback time: about{' '}
            {formatPlaybackDuration(estimatedPlaybackSeconds)}.
            {longPlayback
              ? ' This is a long message. You can stop playback at any time.'
              : ''}
          </p>
        )}

        {/* Secondary Controls */}
        <div
          className={
            isBottomSheet
              ? 'grid grid-cols-2 gap-3'
              : 'grid grid-cols-2 sm:grid-cols-4 gap-2'
          }
        >
          <ResetDialog
            onConfirm={() => {
              stopPlayback();
              setInputText('');
              setSpeed([15]);
              setRepeat(false);
              setFrequency([700]);
              if (fileInputRef.current) fileInputRef.current.value = '';
            }}
            trigger={
              <Button
                variant='outline'
                size={secondaryButtonSize}
                className='w-full gap-1'
                disabled={!hasContent}
              >
                <RotateCcw className={iconSize} />
                Reset
              </Button>
            }
          />

          <input
            type='file'
            accept='.txt'
            onChange={handleUpload}
            ref={fileInputRef}
            className='hidden'
          />
          <Button
            variant='outline'
            size={secondaryButtonSize}
            className='w-full gap-1'
            onClick={() => fileInputRef.current?.click()}
          >
            <UploadCloud className={iconSize} />
            Upload
          </Button>

          <Button
            variant='outline'
            size={secondaryButtonSize}
            className='w-full gap-1'
            onClick={handleDownload}
            disabled={!hasContent}
          >
            <Download className={iconSize} />
            Export
          </Button>

          <Button
            variant='outline'
            size={secondaryButtonSize}
            className='w-full gap-1'
            onClick={exportAsWav}
            disabled={!hasContent || isExportingWav}
          >
            <Volume2 className={iconSize} />
            {isExportingWav ? 'Exporting...' : 'Audio'}
          </Button>

          <Button
            variant={repeat ? 'default' : 'outline'}
            size={secondaryButtonSize}
            aria-pressed={repeat}
            className='w-full gap-1'
            onClick={() => setRepeat(!repeat)}
          >
            <Repeat className={iconSize} />
            Repeat
          </Button>
        </div>

        {isExportingWav && (
          <div
            role='status'
            aria-live='polite'
            className='space-y-2 rounded-md border p-3'
          >
            <div className='flex items-center justify-between gap-3'>
              <span className='text-sm font-medium'>
                Rendering WAV... {wavProgressPercent}%
              </span>
              {onCancelWavExport && (
                <Button
                  type='button'
                  variant='outline'
                  size='sm'
                  onClick={onCancelWavExport}
                >
                  Cancel export
                </Button>
              )}
            </div>
            <div className='h-2 w-full overflow-hidden rounded-full bg-secondary'>
              <div
                className='h-full bg-primary transition-all'
                style={{ width: `${wavProgressPercent}%` }}
              />
            </div>
          </div>
        )}
      </div>

      {/* WAV Export Options */}
      <div className='space-y-3 rounded-lg border p-4'>
        <div className='space-y-1'>
          <h3 className='text-sm font-medium'>WAV Export Options</h3>
          <p className='text-xs text-muted-foreground'>
            Used by the Audio button. Choose how many times to repeat the
            message, a VOX lead-in, and the sample rate.
          </p>
        </div>
        <div
          className={
            isBottomSheet ? 'grid gap-4' : 'grid gap-3 sm:grid-cols-3'
          }
        >
          <div className='space-y-1'>
            <Label htmlFor='wav-repeat-count' className='text-xs'>
              Repeat count
            </Label>
            <select
              id='wav-repeat-count'
              aria-label='WAV repeat count'
              value={wavRepeatCount}
              onChange={e =>
                setWavRepeatCount?.(Number(e.target.value))
              }
              className='h-11 w-full rounded-md border border-input bg-background px-3 text-sm sm:h-9'
            >
              {Array.from(
                { length: WAV_MAX_REPEAT - WAV_MIN_REPEAT + 1 },
                (_, index) => WAV_MIN_REPEAT + index,
              ).map(count => (
                <option key={count} value={count}>
                  {count}
                </option>
              ))}
            </select>
          </div>

          <div className='space-y-1'>
            <Label htmlFor='wav-lead-in' className='text-xs'>
              Lead-in (VOX)
            </Label>
            <select
              id='wav-lead-in'
              aria-label='WAV lead-in (VOX)'
              value={wavLeadIn}
              onChange={e =>
                setWavLeadIn?.(e.target.value as WavLeadInMode)
              }
              className='h-11 w-full rounded-md border border-input bg-background px-3 text-sm sm:h-9'
            >
              {WAV_LEAD_IN_MODES.map(mode => (
                <option key={mode} value={mode}>
                  {mode === 'none'
                    ? 'None'
                    : mode === 'silence'
                      ? '0.3 s silence (VOX)'
                      : '0.3 s tone (VOX)'}
                </option>
              ))}
            </select>
          </div>

          <div className='space-y-1'>
            <Label htmlFor='wav-sample-rate' className='text-xs'>
              Sample rate
            </Label>
            <select
              id='wav-sample-rate'
              aria-label='WAV sample rate'
              value={wavSampleRate}
              onChange={e =>
                setWavSampleRate?.(Number(e.target.value) as WavSampleRate)
              }
              className='h-11 w-full rounded-md border border-input bg-background px-3 text-sm sm:h-9'
            >
              {WAV_SAMPLE_RATES.map(rate => (
                <option key={rate} value={rate}>
                  {rate === 44100 ? '44.1 kHz' : '8 kHz'}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Repeat Toggle */}
      <SwitchToggle
        id='repeat-toggle'
        checked={repeat}
        onCheckedChange={setRepeat}
        label='Repeat playback'
        isBottomSheet={isBottomSheet}
      />

      {/* Farnsworth Timing Toggle */}
      {setUseFarnsworthTiming && (
        <SwitchToggle
          id='farnsworth-toggle'
          checked={useFarnsworthTiming}
          onCheckedChange={setUseFarnsworthTiming}
          label='Farnsworth timing'
          isBottomSheet={isBottomSheet}
        />
      )}

      {/* Screen flash toggle */}
      {setFlashingEnabled && (
        <SwitchToggle
          id='flash-toggle'
          checked={flashingEnabled && !reducedMotion}
          onCheckedChange={setFlashingEnabled}
          label={
            reducedMotion
              ? 'Screen flash (off: reduced motion is on)'
              : 'Screen flash (slow speeds only)'
          }
          isBottomSheet={isBottomSheet}
        />
      )}

      {onExportShare && onImportShare && (
        <ShareSettingsSection
          onExport={onExportShare}
          onImport={onImportShare}
          isBottomSheet={isBottomSheet}
        />
      )}

      {onClearSavedData && (
        <div className='space-y-3 rounded-lg border p-4'>
          <div className='space-y-1'>
            <h3 className='text-sm font-medium'>Saved Data</h3>
            <p className='text-xs text-muted-foreground'>
              Settings, presets, station profile, history, and practice
              progress are saved on this device. Clear them to reset the app to
              defaults.
            </p>
          </div>
          <Button
            type='button'
            variant='outline'
            size={isBottomSheet ? 'lg' : 'sm'}
            className='gap-2'
            onClick={onClearSavedData}
          >
            <Trash2 className='h-4 w-4' />
            Clear saved data
          </Button>
        </div>
      )}

      <p className='text-xs text-muted-foreground'>
        Volume is capped for hearing safety. Loud tones can damage hearing,
        especially with headphones. Screen flash is limited to 3 per second.
      </p>
    </div>
  );
}
