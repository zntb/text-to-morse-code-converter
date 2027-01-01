'use client';

import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Keyboard, RotateCcw } from 'lucide-react';
import { getGain } from '@/lib/constants';
import { sleep } from '@/lib/utils';
import { useAudioContext } from '@/lib/useAudioContext';
import {
  chooseNextPaddleElement,
  decodeKeyerCode,
  evaluateKeyerElement,
  evaluateKeyerGap,
  getKeyerScore,
  getKeyerTiming,
  getPaddleForKey,
  KEYER_DEFAULT_WPM,
  KEYER_LETTER_GAP_THRESHOLD_FACTOR,
  KEYER_WORD_GAP_THRESHOLD_FACTOR,
  KEYER_WPM_MAX,
  KEYER_WPM_MIN,
  type IambicMode,
  type KeyerElement,
  type KeyerElementScore,
  type KeyerGapScore,
  type KeyerInputMode,
} from '@/lib/keyer';

const TONE_HZ = 700;
const VOLUME = 20;

interface DecodedCharacter {
  code: string;
  character: string;
  hasError: boolean;
  wordBreak: boolean;
}

function nowMs(): number {
  return typeof performance !== 'undefined' ? performance.now() : Date.now();
}

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return (
    tag === 'INPUT' ||
    tag === 'TEXTAREA' ||
    tag === 'SELECT' ||
    target.isContentEditable
  );
}

function formatTimingError(
  error: KeyerElementScore | KeyerGapScore,
): string {
  if ('element' in error) {
    return `${error.element === 'dit' ? 'Dit' : 'Dah'}: ${Math.round(
      error.durationMs,
    )} ms (ideal ${Math.round(error.idealMs)} ms, ${
      error.errorPercent
    }% off)`;
  }
  const kindLabel =
    error.kind === 'element'
      ? 'Element gap'
      : error.kind === 'letter'
      ? 'Letter gap'
      : 'Word gap';
  return `${kindLabel}: ${Math.round(error.durationMs)} ms (ideal ${Math.round(
    error.idealMs,
  )} ms, ${error.errorPercent}% off)`;
}

export default function KeyerPractice() {
  const [wpm, setWpm] = useState(KEYER_DEFAULT_WPM);
  const [inputMode, setInputMode] = useState<KeyerInputMode>('paddles');
  const [iambicMode, setIambicMode] = useState<IambicMode>('B');
  const [memory, setMemory] = useState(true);

  const [pressedPaddles, setPressedPaddles] = useState({
    dit: false,
    dah: false,
  });
  const [straightDown, setStraightDown] = useState(false);
  const [activeKey, setActiveKey] = useState<KeyerElement | null>(null);

  const [currentCode, setCurrentCode] = useState('');
  const [buildingError, setBuildingError] = useState(false);
  const [characters, setCharacters] = useState<DecodedCharacter[]>([]);
  const [elements, setElements] = useState<KeyerElementScore[]>([]);
  const [gaps, setGaps] = useState<KeyerGapScore[]>([]);

  const settingsRef = useRef({ wpm, inputMode, iambicMode, memory });
  const pressedRef = useRef({ dit: false, dah: false });
  const latchedRef = useRef({ dit: false, dah: false });
  const sendingRef = useRef(false);
  const stopRequestedRef = useRef(false);
  const currentElementRef = useRef<KeyerElement | null>(null);
  const lastElementRef = useRef<KeyerElement | null>(null);
  const lastElementEndRef = useRef<number | null>(null);
  const squeezeRef = useRef(false);
  const extraSentRef = useRef(false);
  const currentCodeRef = useRef('');
  const currentCharErrorRef = useRef(false);
  const straightStartRef = useRef<number | null>(null);
  const letterTimerRef = useRef<number | null>(null);
  const wordTimerRef = useRef<number | null>(null);
  const oscillatorRef = useRef<OscillatorNode | null>(null);
  const gainRef = useRef<GainNode | null>(null);

  const { initAudioContext } = useAudioContext({ createAnalyser: false });

  useEffect(() => {
    settingsRef.current = { wpm, inputMode, iambicMode, memory };
  }, [wpm, inputMode, iambicMode, memory]);

  const startTone = useCallback(() => {
    const context = initAudioContext();
    if (!context) return;
    if (context.state === 'suspended') {
      void context.resume();
    }
    if (oscillatorRef.current) return;

    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = 'sine';
    oscillator.frequency.setValueAtTime(TONE_HZ, context.currentTime);

    const gainValue = getGain(VOLUME / 100);
    gain.gain.setValueAtTime(0, context.currentTime);
    gain.gain.linearRampToValueAtTime(gainValue, context.currentTime + 0.01);

    oscillator.connect(gain);
    gain.connect(context.destination);
    oscillator.start();

    oscillatorRef.current = oscillator;
    gainRef.current = gain;
  }, [initAudioContext]);

  const stopTone = useCallback(() => {
    const oscillator = oscillatorRef.current;
    const gain = gainRef.current;
    oscillatorRef.current = null;
    gainRef.current = null;
    if (!oscillator || !gain) return;

    try {
      const now = oscillator.context.currentTime;
      gain.gain.cancelScheduledValues(now);
      gain.gain.setValueAtTime(gain.gain.value, now);
      gain.gain.linearRampToValueAtTime(0, now + 0.01);
      oscillator.stop(now + 0.02);
    } catch (error) {
      console.error('Error stopping keyer tone:', error);
    }
  }, []);

  const clearGapTimers = useCallback(() => {
    if (letterTimerRef.current !== null) {
      window.clearTimeout(letterTimerRef.current);
      letterTimerRef.current = null;
    }
    if (wordTimerRef.current !== null) {
      window.clearTimeout(wordTimerRef.current);
      wordTimerRef.current = null;
    }
  }, []);

  const flushCharacter = useCallback((wordBreak: boolean) => {
    const code = currentCodeRef.current;

    if (!code) {
      if (wordBreak) {
        setCharacters(prev => {
          if (prev.length === 0) return prev;
          const lastIndex = prev.length - 1;
          if (prev[lastIndex].wordBreak) return prev;
          return prev.map((item, index) =>
            index === lastIndex ? { ...item, wordBreak: true } : item,
          );
        });
      }
      return;
    }

    const character = decodeKeyerCode(code);
    const hasError = currentCharErrorRef.current;
    setCharacters(prev => [...prev, { code, character, hasError, wordBreak }]);
    currentCodeRef.current = '';
    currentCharErrorRef.current = false;
    setCurrentCode('');
    setBuildingError(false);
  }, []);

  const recordElement = useCallback(
    (
      expected: KeyerElement | undefined,
      startMs: number,
      endMs: number,
    ) => {
      const currentWpm = settingsRef.current.wpm;
      const timing = getKeyerTiming(currentWpm);

      if (lastElementEndRef.current !== null) {
        const gapMs = Math.max(0, startMs - lastElementEndRef.current);
        if (gapMs > 0) {
          const gapScore = evaluateKeyerGap(gapMs, currentWpm);
          if (gapScore.kind !== 'none') {
            setGaps(prev => [...prev, gapScore]);
            if (
              gapScore.kind === 'letter' ||
              gapScore.kind === 'word'
            ) {
              flushCharacter(gapScore.kind === 'word');
            } else if (!gapScore.ok) {
              currentCharErrorRef.current = true;
              setBuildingError(true);
            }
          }
        }
      }

      const elementScore = evaluateKeyerElement(
        endMs - startMs,
        currentWpm,
        expected,
      );
      if (!elementScore.ok) {
        currentCharErrorRef.current = true;
      }
      setElements(prev => [...prev, elementScore]);

      currentCodeRef.current += elementScore.element === 'dit' ? '.' : '-';
      setCurrentCode(currentCodeRef.current);
      setBuildingError(currentCharErrorRef.current);

      lastElementRef.current = elementScore.element;
      lastElementEndRef.current = endMs;

      clearGapTimers();
      letterTimerRef.current = window.setTimeout(() => {
        letterTimerRef.current = null;
        flushCharacter(false);
      }, timing.unitMs * KEYER_LETTER_GAP_THRESHOLD_FACTOR);
      wordTimerRef.current = window.setTimeout(() => {
        wordTimerRef.current = null;
        flushCharacter(true);
      }, timing.unitMs * KEYER_WORD_GAP_THRESHOLD_FACTOR);
    },
    [clearGapTimers, flushCharacter],
  );

  const runKeyer = useCallback(async () => {
    if (sendingRef.current) return;
    stopRequestedRef.current = false;
    sendingRef.current = true;

    try {
      while (!stopRequestedRef.current) {
        const decision = chooseNextPaddleElement({
          pressed: pressedRef.current,
          latched: latchedRef.current,
          last: lastElementRef.current,
          squeezedDuringElement: squeezeRef.current,
          extraSent: extraSentRef.current,
          mode: settingsRef.current.iambicMode,
        });
        latchedRef.current = decision.latched;
        extraSentRef.current = decision.extraSent;

        const next = decision.element;
        if (!next) break;

        const currentWpm = settingsRef.current.wpm;
        const timing = getKeyerTiming(currentWpm);
        squeezeRef.current =
          pressedRef.current.dit && pressedRef.current.dah;

        clearGapTimers();
        currentElementRef.current = next;
        setActiveKey(next);
        const startMs = nowMs();
        startTone();

        await sleep(next === 'dit' ? timing.ditMs : timing.dahMs);
        stopTone();

        if (stopRequestedRef.current) break;

        const endMs = nowMs();
        recordElement(next, startMs, endMs);
        setActiveKey(null);
        currentElementRef.current = null;

        await sleep(timing.elementGapMs);
      }
    } finally {
      currentElementRef.current = null;
      pressedRef.current = { dit: false, dah: false };
      latchedRef.current = { dit: false, dah: false };
      squeezeRef.current = false;
      extraSentRef.current = false;
      sendingRef.current = false;
      setActiveKey(null);
      setPressedPaddles({ dit: false, dah: false });
      stopTone();
    }
  }, [clearGapTimers, recordElement, startTone, stopTone]);

  const handleKeyDown = useCallback(
    (event: KeyboardEvent) => {
      if (
        isEditableTarget(event.target) ||
        event.ctrlKey ||
        event.metaKey ||
        event.altKey
      ) {
        return;
      }

      const settings = settingsRef.current;

      if (settings.inputMode === 'paddles') {
        const paddle = getPaddleForKey(event.key);
        if (!paddle) return;
        event.preventDefault();
        if (event.repeat || pressedRef.current[paddle]) return;

        const wasSending = sendingRef.current;
        pressedRef.current[paddle] = true;

        if (wasSending) {
          if (settings.memory) {
            latchedRef.current[paddle] = true;
          }
          if (pressedRef.current.dit && pressedRef.current.dah) {
            squeezeRef.current = true;
          }
        } else {
          latchedRef.current = { dit: false, dah: false };
          squeezeRef.current = false;
          extraSentRef.current = false;
          void runKeyer();
        }
        setPressedPaddles({ ...pressedRef.current });
        return;
      }

      if (event.code !== 'Space' && event.key !== ' ') return;
      event.preventDefault();
      if (event.repeat || straightStartRef.current !== null) return;
      straightStartRef.current = nowMs();
      setStraightDown(true);
      startTone();
    },
    [runKeyer, startTone],
  );

  const handleKeyUp = useCallback(
    (event: KeyboardEvent) => {
      if (isEditableTarget(event.target)) return;

      const settings = settingsRef.current;

      if (settings.inputMode === 'paddles') {
        const paddle = getPaddleForKey(event.key);
        if (!paddle) return;
        event.preventDefault();
        pressedRef.current[paddle] = false;
        setPressedPaddles({ ...pressedRef.current });
        return;
      }

      if (event.code !== 'Space' && event.key !== ' ') return;
      event.preventDefault();
      if (straightStartRef.current === null) return;

      const startMs = straightStartRef.current;
      straightStartRef.current = null;
      stopTone();
      setStraightDown(false);
      recordElement(undefined, startMs, nowMs());
    },
    [recordElement, stopTone],
  );

  useEffect(() => {
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, [handleKeyDown, handleKeyUp]);

  useEffect(() => {
    return () => {
      stopRequestedRef.current = true;
      if (letterTimerRef.current !== null) {
        window.clearTimeout(letterTimerRef.current);
      }
      if (wordTimerRef.current !== null) {
        window.clearTimeout(wordTimerRef.current);
      }
      stopTone();
    };
  }, [stopTone]);

  const resetSession = useCallback(() => {
    stopRequestedRef.current = true;
    clearGapTimers();
    stopTone();

    straightStartRef.current = null;
    pressedRef.current = { dit: false, dah: false };
    latchedRef.current = { dit: false, dah: false };
    squeezeRef.current = false;
    extraSentRef.current = false;
    currentCodeRef.current = '';
    currentCharErrorRef.current = false;
    lastElementRef.current = null;
    lastElementEndRef.current = null;

    setPressedPaddles({ dit: false, dah: false });
    setStraightDown(false);
    setActiveKey(null);
    setCurrentCode('');
    setBuildingError(false);
    setCharacters([]);
    setElements([]);
    setGaps([]);
  }, [clearGapTimers, stopTone]);

  const changeInputMode = useCallback(
    (mode: KeyerInputMode) => {
      if (mode === settingsRef.current.inputMode) return;
      flushCharacter(false);
      stopRequestedRef.current = true;
      clearGapTimers();
      stopTone();

      straightStartRef.current = null;
      pressedRef.current = { dit: false, dah: false };
      latchedRef.current = { dit: false, dah: false };
      squeezeRef.current = false;
      extraSentRef.current = false;

      setPressedPaddles({ dit: false, dah: false });
      setStraightDown(false);
      setActiveKey(null);
      setInputMode(mode);
    },
    [clearGapTimers, flushCharacter, stopTone],
  );

  const score = useMemo(
    () => getKeyerScore(elements, gaps),
    [elements, gaps],
  );

  const timingErrors = useMemo(
    () => [
      ...elements.filter(item => !item.ok).map(formatTimingError),
      ...gaps.filter(item => !item.ok).map(formatTimingError),
    ],
    [elements, gaps],
  );

  const elementOkCount = elements.filter(item => item.ok).length;
  const gapOkCount = gaps.filter(item => item.ok).length;

  return (
    <Card className='mx-auto w-full max-w-2xl'>
      <CardHeader className='text-center'>
        <CardTitle className='flex items-center justify-center gap-2 text-2xl'>
          <Keyboard className='h-6 w-6' />
          Paddle and Straight-Key Practice
        </CardTitle>
      </CardHeader>
      <CardContent className='space-y-5'>
        {/* Mode and speed controls */}
        <div className='space-y-3'>
          <div className='flex flex-wrap items-center justify-center gap-2'>
            <Button
              variant={inputMode === 'paddles' ? 'default' : 'outline'}
              size='sm'
              aria-pressed={inputMode === 'paddles'}
              onClick={() => changeInputMode('paddles')}
            >
              Paddles (Z / X)
            </Button>
            <Button
              variant={inputMode === 'straight' ? 'default' : 'outline'}
              size='sm'
              aria-pressed={inputMode === 'straight'}
              onClick={() => changeInputMode('straight')}
            >
              Straight key (Space)
            </Button>
          </div>

          <div className='space-y-1'>
            <div className='flex items-center justify-between text-sm'>
              <label htmlFor='keyer-wpm' className='font-medium'>
                Practice speed
              </label>
              <span className='font-mono'>{wpm} WPM</span>
            </div>
            <input
              id='keyer-wpm'
              type='range'
              min={KEYER_WPM_MIN}
              max={KEYER_WPM_MAX}
              step={1}
              value={wpm}
              aria-valuetext={`${wpm} WPM`}
              onChange={event => setWpm(Number(event.target.value))}
              className='w-full accent-primary'
            />
          </div>
        </div>

        {/* Paddle options and key indicators */}
        {inputMode === 'paddles' ? (
          <div className='space-y-3'>
            <div className='space-y-3 rounded-md border p-3'>
              <div className='flex flex-wrap items-center justify-between gap-2'>
                <span className='text-sm font-medium'>Iambic mode</span>
                <div className='flex gap-1'>
                  <Button
                    variant={iambicMode === 'A' ? 'default' : 'outline'}
                    size='sm'
                    aria-pressed={iambicMode === 'A'}
                    onClick={() => setIambicMode('A')}
                  >
                    Mode A
                  </Button>
                  <Button
                    variant={iambicMode === 'B' ? 'default' : 'outline'}
                    size='sm'
                    aria-pressed={iambicMode === 'B'}
                    onClick={() => setIambicMode('B')}
                  >
                    Mode B
                  </Button>
                </div>
              </div>
              <label className='flex items-center gap-2 text-sm'>
                <input
                  type='checkbox'
                  checked={memory}
                  onChange={event => setMemory(event.target.checked)}
                  className='h-4 w-4 accent-primary'
                />
                Dit/dah memory
              </label>
              <p className='text-xs text-muted-foreground'>
                Hold Z or ← for dit, X or → for dah. Press both for iambic
                sending. Mode A stops after the current element when both
                paddles are released. Mode B sends one more element. Memory
                remembers a quick tap made while the keyer is busy; with
                memory off, hold the paddle.
              </p>
            </div>

            <div className='flex gap-3 text-sm'>
              <div
                className={`min-w-0 flex-1 rounded-md border p-3 text-center ${
                  pressedPaddles.dit || activeKey === 'dit'
                    ? 'border-primary bg-primary/10 text-primary'
                    : ''
                }`}
              >
                <div className='font-medium'>DIT</div>
                <div className='text-xs text-muted-foreground'>Z or ←</div>
              </div>
              <div
                className={`min-w-0 flex-1 rounded-md border p-3 text-center ${
                  pressedPaddles.dah || activeKey === 'dah'
                    ? 'border-primary bg-primary/10 text-primary'
                    : ''
                }`}
              >
                <div className='font-medium'>DAH</div>
                <div className='text-xs text-muted-foreground'>X or →</div>
              </div>
            </div>
          </div>
        ) : (
          <div
            className={`rounded-md border p-4 text-center text-sm ${
              straightDown ? 'border-primary bg-primary/10 text-primary' : ''
            }`}
          >
            <div className='font-medium'>
              STRAIGHT KEY{straightDown ? ' · KEY DOWN' : ''}
            </div>
            <p className='mt-1 text-xs text-muted-foreground'>
              Hold Space to send. A short press is a dit and a longer press is
              a dah. Pause to separate letters, or wait longer to add a space.
            </p>
          </div>
        )}

        {/* Decoded characters */}
        <div className='space-y-2'>
          <span className='text-sm font-medium'>Decoded characters</span>
          <div
            className='min-h-[64px] rounded-lg bg-muted p-4'
            aria-live='polite'
          >
            <div className='flex flex-wrap items-center gap-1'>
              {characters.length === 0 && !currentCode && (
                <span className='text-sm text-muted-foreground'>
                  Send characters with the keys to see them here.
                </span>
              )}
              {characters.map((item, index) => (
                <Fragment key={`${index}-${item.code}`}>
                  <span
                    title={
                      item.hasError
                        ? 'Timing error in this character'
                        : `Morse: ${item.code}`
                    }
                    aria-label={`${item.character || '?'}${
                      item.hasError ? ' (timing error)' : ''
                    }`}
                    className={`inline-flex h-8 min-w-8 items-center justify-center rounded border px-2 font-mono text-lg ${
                      item.hasError
                        ? 'border-destructive bg-destructive/10 text-destructive'
                        : 'border-border bg-background text-foreground'
                    }`}
                  >
                    {item.character || '?'}
                    {item.hasError && (
                      <span aria-hidden='true' className='ml-1 text-xs'>
                        !
                      </span>
                    )}
                  </span>
                  {item.wordBreak && (
                    <span className='w-3' aria-hidden='true' />
                  )}
                </Fragment>
              ))}
              {currentCode && (
                <span
                  title={`Building character: ${currentCode}`}
                  className={`inline-flex h-8 min-w-8 items-center justify-center rounded border border-dashed px-2 font-mono text-sm ${
                    buildingError
                      ? 'border-destructive text-destructive'
                      : 'border-primary text-primary'
                  }`}
                >
                  {currentCode.replace(/\./g, '·').replace(/-/g, '—')}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Timing score */}
        <div className='grid gap-3 sm:grid-cols-3'>
          <div className='rounded-md border p-3 text-center'>
            <div className='text-xs uppercase tracking-wide text-muted-foreground'>
              Timing score
            </div>
            <div className='font-mono text-2xl font-semibold'>
              {score.totalCount === 0 ? '—' : `${score.score}%`}
            </div>
          </div>
          <div className='rounded-md border p-3 text-center'>
            <div className='text-xs uppercase tracking-wide text-muted-foreground'>
              Elements
            </div>
            <div className='font-mono text-lg'>
              {elements.length === 0 ? '—' : `${score.elementAccuracy}%`}
            </div>
            <div className='text-xs text-muted-foreground'>
              {elementOkCount}/{elements.length} in time
            </div>
          </div>
          <div className='rounded-md border p-3 text-center'>
            <div className='text-xs uppercase tracking-wide text-muted-foreground'>
              Gaps
            </div>
            <div className='font-mono text-lg'>
              {gaps.length === 0 ? '—' : `${score.gapAccuracy}%`}
            </div>
            <div className='text-xs text-muted-foreground'>
              {gapOkCount}/{gaps.length} in time
            </div>
          </div>
        </div>

        {timingErrors.length > 0 && (
          <div
            role='status'
            className='rounded-md bg-destructive/10 p-3 text-xs text-destructive'
          >
            <p className='font-medium'>
              Timing errors ({timingErrors.length}):
            </p>
            <ul className='mt-1 list-disc pl-5'>
              {timingErrors.slice(-5).map((error, index) => (
                <li key={`${error}-${index}`}>{error}</li>
              ))}
            </ul>
          </div>
        )}

        <div className='flex justify-center'>
          <Button
            variant='outline'
            onClick={resetSession}
            className='gap-2'
          >
            <RotateCcw className='h-4 w-4' />
            Reset
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
