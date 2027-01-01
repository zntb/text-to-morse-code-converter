'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { RadioTower, RotateCcw, Trophy, Volume2, X } from 'lucide-react';
import AudioSlider from './AudioSlider';
import { AUDIO_SLIDER_CONFIG, calculateTiming } from '@/lib/constants';
import { sleep } from '@/lib/utils';
import { useAudioContext } from '@/lib/useAudioContext';
import { playTone as playToneAudio } from '@/lib/playTone';
import {
  checkDrillAnswer,
  DRILL_CATEGORIES,
  generateDrillItem,
  type DrillCategory,
  type DrillItem,
} from '@/lib/contest-drills';

interface DrillStats {
  total: number;
  correct: number;
}

interface ItemStat {
  attempts: number;
  correct: number;
}

const EMPTY_STATS: DrillStats = { total: 0, correct: 0 };
const MAX_WEAKEST_ITEMS = 6;

export default function ContestDrills() {
  const [category, setCategory] = useState<DrillCategory>('common-callsigns');
  const [currentItem, setCurrentItem] = useState<DrillItem | null>(null);
  const [answer, setAnswer] = useState('');
  const [showResult, setShowResult] = useState(false);
  const [isCorrect, setIsCorrect] = useState<boolean | null>(null);
  const [hints, setHints] = useState<string[]>([]);
  const [stats, setStats] = useState<DrillStats>(EMPTY_STATS);
  const [itemStats, setItemStats] = useState<Record<string, ItemStat>>({});
  const [isPlaying, setIsPlaying] = useState(false);
  const [speed, setSpeed] = useState(15);
  const [volume, setVolume] = useState(20);
  const [frequency, setFrequency] = useState(700);

  const isPlayingRef = useRef(false);
  const { initAudioContext } = useAudioContext({ createAnalyser: true });

  const categoryConfig = useMemo(
    () =>
      DRILL_CATEGORIES.find(config => config.id === category) ??
      DRILL_CATEGORIES[0],
    [category],
  );

  const playTone = useCallback(
    async (type: 'dot' | 'dash', wpm: number): Promise<void> => {
      const context = initAudioContext();
      if (!context) throw new Error('AudioContext not available');
      if (context.state === 'suspended') {
        await context.resume();
      }
      await playToneAudio(context, type, {
        frequency,
        volume,
        waveform: 'sine',
        speed: wpm,
      });
    },
    [frequency, volume, initAudioContext],
  );

  const playItem = useCallback(
    async (wpmOverride?: number): Promise<void> => {
      if (!currentItem || isPlayingRef.current) return;

      const wpm = wpmOverride ?? speed;
      const context = initAudioContext();
      if (!context) return;

      isPlayingRef.current = true;
      setIsPlaying(true);

      try {
        await context.resume();
        const { elementGap, letterGap, wordGap } = calculateTiming(
          wpm,
          false,
        );
        const words = currentItem.morse.split(' / ');

        for (let w = 0; w < words.length; w++) {
          if (w > 0) await sleep(wordGap * 1000);
          const letters = words[w].split(' ').filter(Boolean);

          for (let l = 0; l < letters.length; l++) {
            if (l > 0) await sleep(letterGap * 1000);
            const code = letters[l];

            for (let i = 0; i < code.length; i++) {
              const char = code[i];
              if (char === '.') {
                await playTone('dot', wpm);
              } else if (char === '-') {
                await playTone('dash', wpm);
              }
              if (i < code.length - 1) {
                await sleep(elementGap * 1000);
              }
            }
          }
        }

        await sleep(letterGap * 1000);
      } catch (error) {
        console.error('Error playing drill item:', error);
      } finally {
        isPlayingRef.current = false;
        setIsPlaying(false);
      }
    },
    [currentItem, speed, playTone, initAudioContext],
  );

  // Auto-play the item when it appears, before the user checks an answer.
  useEffect(() => {
    if (!currentItem || showResult) return;
    const timeout = setTimeout(() => {
      void playItem();
    }, 500);
    return () => clearTimeout(timeout);
  }, [currentItem, showResult, playItem]);

  const startDrill = useCallback(
    (nextCategory: DrillCategory = category) => {
      setCategory(nextCategory);
      setStats(EMPTY_STATS);
      setItemStats({});
      setCurrentItem(generateDrillItem(nextCategory));
      setAnswer('');
      setShowResult(false);
      setIsCorrect(null);
      setHints([]);
    },
    [category],
  );

  const changeCategory = (nextCategory: DrillCategory) => {
    if (nextCategory === category) return;
    setCategory(nextCategory);
    setStats(EMPTY_STATS);
    setItemStats({});
    setCurrentItem(null);
    setAnswer('');
    setShowResult(false);
    setIsCorrect(null);
    setHints([]);
  };

  const handleCheck = () => {
    if (!currentItem || showResult || !answer.trim()) return;

    const result = checkDrillAnswer(currentItem, answer);
    setShowResult(true);
    setIsCorrect(result.ok);
    setHints(result.hints);

    setStats(prev => ({
      total: prev.total + 1,
      correct: prev.correct + (result.ok ? 1 : 0),
    }));

    const item = currentItem.answer;
    setItemStats(prev => {
      const current = prev[item] ?? { attempts: 0, correct: 0 };
      return {
        ...prev,
        [item]: {
          attempts: current.attempts + 1,
          correct: current.correct + (result.ok ? 1 : 0),
        },
      };
    });
  };

  const handleNext = () => {
    if (!currentItem) return;
    setCurrentItem(generateDrillItem(currentItem.category));
    setAnswer('');
    setShowResult(false);
    setIsCorrect(null);
    setHints([]);
  };

  const accuracy =
    stats.total > 0 ? Math.round((stats.correct / stats.total) * 100) : 0;
  const slowWpm = Math.max(5, Math.round(speed * 0.6));

  const weakestItems = useMemo(
    () =>
      Object.entries(itemStats)
        .map(([item, value]) => ({
          item,
          attempts: value.attempts,
          correct: value.correct,
          accuracy:
            value.attempts > 0
              ? Math.round((value.correct / value.attempts) * 100)
              : 0,
        }))
        .sort(
          (a, b) =>
            a.accuracy - b.accuracy ||
            b.attempts - a.attempts ||
            a.item.localeCompare(b.item),
        )
        .slice(0, MAX_WEAKEST_ITEMS),
    [itemStats],
  );

  return (
    <Card className='mx-auto w-full max-w-2xl'>
      <CardHeader className='text-center'>
        <CardTitle className='flex items-center justify-center gap-2 text-2xl'>
          <RadioTower className='h-6 w-6' />
          Callsign and Contest Drills
        </CardTitle>
      </CardHeader>
      <CardContent className='space-y-6'>
        {/* Drill set selection */}
        <div className='space-y-2'>
          <label className='text-sm font-medium'>Drill Set</label>
          <div className='grid grid-cols-2 gap-2 sm:grid-cols-3'>
            {DRILL_CATEGORIES.map(config => (
              <Button
                key={config.id}
                variant={category === config.id ? 'default' : 'outline'}
                size='sm'
                onClick={() => changeCategory(config.id)}
                className='text-xs'
              >
                {config.name}
              </Button>
            ))}
          </div>
          <p className='text-xs text-muted-foreground'>
            {categoryConfig.description}
          </p>
        </div>

        {/* Stats */}
        {stats.total > 0 && (
          <>
            <div className='grid grid-cols-3 gap-3'>
              <div className='rounded-lg bg-muted p-3 text-center'>
                <div className='text-2xl font-bold'>{stats.total}</div>
                <div className='text-xs text-muted-foreground'>Attempts</div>
              </div>
              <div className='rounded-lg bg-muted p-3 text-center'>
                <div className='text-2xl font-bold'>{stats.correct}</div>
                <div className='text-xs text-muted-foreground'>Correct</div>
              </div>
              <div className='rounded-lg bg-muted p-3 text-center'>
                <div className='text-2xl font-bold text-blue-600'>
                  {accuracy}%
                </div>
                <div className='text-xs text-muted-foreground'>Accuracy</div>
              </div>
            </div>

            {weakestItems.length > 0 && (
              <div className='space-y-2'>
                <h3 className='flex items-center gap-2 text-sm font-medium'>
                  <Trophy className='h-4 w-4 text-yellow-500' />
                  Weakest items (lowest accuracy first)
                </h3>
                <div className='flex flex-wrap gap-2'>
                  {weakestItems.map(item => (
                    <span
                      key={item.item}
                      className='rounded-md border px-2 py-1 font-mono text-xs'
                    >
                      {`${item.item} · ${item.accuracy}% (${item.correct}/${item.attempts})`}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </>
        )}

        {/* Drill area */}
        <div className='space-y-4'>
          {currentItem ? (
            <>
              <div className='space-y-3 text-center'>
                <div className='rounded-lg bg-muted px-6 py-4'>
                  <p className='text-sm font-medium'>
                    Listen, then type what you hear.
                  </p>
                  <p className='mt-1 text-xs text-muted-foreground'>
                    {categoryConfig.name}: the answer is hidden until you check
                    it.
                  </p>
                </div>

                <div className='flex flex-wrap items-center justify-center gap-2'>
                  <Button
                    onClick={() => void playItem()}
                    disabled={isPlaying}
                    variant='outline'
                    className='gap-2'
                  >
                    <Volume2
                      className={`h-4 w-4 ${isPlaying ? 'animate-pulse' : ''}`}
                    />
                    {isPlaying ? 'Playing...' : 'Play Again'}
                  </Button>
                  <Button
                    onClick={() => void playItem(slowWpm)}
                    disabled={isPlaying}
                    variant='outline'
                    className='gap-2'
                  >
                    <Volume2 className='h-4 w-4' />
                    Slow Repeat ({slowWpm} WPM)
                  </Button>
                </div>
              </div>

              {/* Copy input */}
              <div className='space-y-2'>
                <label htmlFor='drill-answer' className='text-sm font-medium'>
                  Your copy
                </label>
                <div className='relative'>
                  <input
                    id='drill-answer'
                    type='text'
                    value={answer}
                    onChange={event => setAnswer(event.target.value)}
                    onKeyDown={event => {
                      if (event.key !== 'Enter') return;
                      event.preventDefault();
                      if (showResult) {
                        handleNext();
                      } else {
                        handleCheck();
                      }
                    }}
                    placeholder={categoryConfig.placeholder}
                    readOnly={showResult}
                    autoComplete='off'
                    autoCapitalize='characters'
                    spellCheck={false}
                    className='w-full rounded-md border border-input bg-background px-3 py-2 pr-10 font-mono text-base uppercase ring-offset-background placeholder:normal-case placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 read-only:opacity-70'
                  />
                  {answer.length > 0 && !showResult && (
                    <button
                      type='button'
                      aria-label='Clear copy'
                      title='Clear copy'
                      onClick={() => setAnswer('')}
                      className='absolute right-2 top-1/2 -translate-y-1/2 rounded-sm p-1 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground'
                    >
                      <X className='h-4 w-4' />
                    </button>
                  )}
                </div>

                {!showResult && (
                  <div className='flex justify-center'>
                    <Button
                      onClick={handleCheck}
                      disabled={!answer.trim()}
                      className='gap-2'
                    >
                      Check Answer
                    </Button>
                  </div>
                )}
              </div>

              {/* Result */}
              {showResult && (
                <div className='space-y-3 text-center'>
                  <div
                    className={`text-xl font-bold ${
                      isCorrect
                        ? 'text-green-700 dark:text-green-400'
                        : 'text-red-700 dark:text-red-400'
                    }`}
                  >
                    {isCorrect
                      ? '✓ Correct!'
                      : `✗ Not quite — the correct copy was "${currentItem.answer}"`}
                  </div>

                  {hints.length > 0 && (
                    <div
                      role='alert'
                      className='rounded-md bg-destructive/10 p-3 text-left text-sm text-destructive'
                    >
                      <ul className='list-disc pl-5 text-xs'>
                        {hints.map(hint => (
                          <li key={hint}>{hint}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  <p className='text-xs text-muted-foreground'>
                    Morse pattern: {currentItem.morse}
                  </p>

                  <Button onClick={handleNext} className='gap-2'>
                    Next Question
                    <RotateCcw className='h-4 w-4' />
                  </Button>
                </div>
              )}
            </>
          ) : (
            <div className='space-y-4 text-center'>
              <p className='text-sm text-muted-foreground'>
                Listen to callsigns, RST reports, and contest exchanges. Type
                what you copy, then check it. Use Play Again or Slow Repeat
                (about {slowWpm} WPM).
              </p>
              <Button
                onClick={() => startDrill()}
                size='lg'
                className='gap-2'
              >
                <RadioTower className='h-4 w-4' />
                Start Drills
              </Button>
            </div>
          )}

          {stats.total > 0 && (
            <div className='text-center'>
              <Button
                onClick={() => startDrill()}
                variant='ghost'
                size='sm'
                className='gap-2'
              >
                <RotateCcw className='h-4 w-4' />
                Start Over
              </Button>
            </div>
          )}
        </div>

        {/* Audio settings */}
        <div className='grid grid-cols-3 gap-4 border-t pt-4'>
          <AudioSlider
            id='drill-speed'
            label='Speed (WPM)'
            value={[speed]}
            onValueChange={([v]) => setSpeed(v)}
            min={AUDIO_SLIDER_CONFIG.speed.min}
            max={30}
            step={AUDIO_SLIDER_CONFIG.speed.step}
            unit={AUDIO_SLIDER_CONFIG.speed.unit}
            variant='native'
          />
          <AudioSlider
            id='drill-volume'
            label='Volume'
            value={[volume]}
            onValueChange={([v]) => setVolume(v)}
            min={AUDIO_SLIDER_CONFIG.volume.min}
            max={AUDIO_SLIDER_CONFIG.volume.max}
            step={AUDIO_SLIDER_CONFIG.volume.step}
            unit={AUDIO_SLIDER_CONFIG.volume.unit}
            variant='native'
          />
          <AudioSlider
            id='drill-frequency'
            label='Frequency (Hz)'
            value={[frequency]}
            onValueChange={([v]) => setFrequency(v)}
            min={AUDIO_SLIDER_CONFIG.frequency.min}
            max={AUDIO_SLIDER_CONFIG.frequency.max}
            step={AUDIO_SLIDER_CONFIG.frequency.step}
            unit={AUDIO_SLIDER_CONFIG.frequency.unit}
            variant='native'
          />
        </div>
      </CardContent>
    </Card>
  );
}
