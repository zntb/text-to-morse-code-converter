'use client';

import { useState, useCallback, useEffect, useMemo } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Volume2, RotateCcw, Trophy, Target, Zap } from 'lucide-react';
import { MORSE_CODE_MAP } from '@/morse-code-data';
import { AUDIO_SLIDER_CONFIG, calculateTiming } from '@/lib/constants';
import AudioSlider from './AudioSlider';
import SwitchToggle from './SwitchToggle';
import { sleep } from '@/lib/utils';
import {
  BAND_CONDITION_CONFIG,
  DEFAULT_BAND_CONDITIONS,
  clampSnrDb,
  createBandAudioBed,
  getBandGainMix,
  getInterferingFrequency,
  type BandAudioBed,
  type BandConditionSettings,
} from '@/lib/band-conditions';
import { buildPlaybackToneSchedule } from '@/lib/playback';
import { useAudioContext } from '@/lib/useAudioContext';
import { playTone as playToneAudio } from '@/lib/playTone';
import { useLocalStorage } from '@/lib/useLocalStorage';
import {
  SAVED_DATA_CLEARED_EVENT,
  STORAGE_KEYS,
} from '@/lib/safe-storage';
import {
  clampKochCount,
  getKochCharacters,
  getNextKochCharacter,
  isKochMasteryReached,
  KOCH_MASTERY_MIN_ANSWERS,
  KOCH_MASTERY_PERCENT,
  KOCH_START_COUNT,
} from '@/lib/koch';

// Difficulty levels with character sets
export type DifficultyLevel =
  | 'beginner'
  | 'intermediate'
  | 'advanced'
  | 'expert'
  | 'koch';

export type PracticeMode = 'visual' | 'listening';
export type QuizKind = 'character' | 'word';

interface DifficultyConfig {
  name: string;
  characters: string[];
  description: string;
}

const DIFFICULTY_CONFIGS: Record<DifficultyLevel, DifficultyConfig> = {
  beginner: {
    name: 'Beginner',
    characters: ['E', 'T', 'A', 'N', 'O', 'I', 'S', 'H', 'R', 'D'],
    description: '10 most common letters (E, T, A, N, O, I, S, H, R, D)',
  },
  intermediate: {
    name: 'Intermediate',
    characters: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split(''),
    description: 'All 26 letters of the alphabet',
  },
  advanced: {
    name: 'Advanced',
    characters: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'.split(''),
    description: 'Letters + Numbers (36 characters)',
  },
  expert: {
    name: 'Expert',
    characters: Object.keys(MORSE_CODE_MAP).filter(char => char !== ' '),
    description: 'All available characters',
  },
  koch: {
    name: 'Koch',
    characters: [],
    description: 'Koch-style drill set',
  },
};

/** Common CW words for word practice. */
export const PRACTICE_WORDS = [
  'CQ',
  'DE',
  '73',
  '88',
  'SOS',
  'TEST',
  'NAME',
  'QTH',
  'RST',
  'UR',
  'TU',
  'OK',
];

const MAX_WEAKEST_ITEMS = 5;

interface QuizQuestion {
  answer: string;
  morse: string;
}

interface QuizStats {
  total: number;
  correct: number;
  incorrect: number;
  streak: number;
  bestStreak: number;
}

interface ItemStat {
  attempts: number;
  correct: number;
}

const emptyStats = (): QuizStats => ({
  total: 0,
  correct: 0,
  incorrect: 0,
  streak: 0,
  bestStreak: 0,
});

export default function PracticeQuiz() {
  // Quiz state
  const [difficulty, setDifficulty] = useState<DifficultyLevel>('beginner');
  const [practiceMode, setPracticeMode] = useState<PracticeMode>('visual');
  const [quizKind, setQuizKind] = useState<QuizKind>('character');
  const [currentQuestion, setCurrentQuestion] = useState<QuizQuestion | null>(
    null,
  );
  const [selectedAnswer, setSelectedAnswer] = useState<string | null>(null);
  const [showResult, setShowResult] = useState(false);
  const [isCorrect, setIsCorrect] = useState<boolean | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [stats, setStats] = useState<QuizStats>(emptyStats);
  const [itemStats, setItemStats] = useState<Record<string, ItemStat>>({});
  const [options, setOptions] = useState<string[]>([]);
  const [speed, setSpeed] = useState(15);
  const [volume, setVolume] = useState(20);
  const [frequency, setFrequency] = useState(700);
  const [bandConditions, setBandConditions] = useState<BandConditionSettings>(
    DEFAULT_BAND_CONDITIONS,
  );
  const [kochUnlocked, setKochUnlocked] = useLocalStorage<number>(
    STORAGE_KEYS.kochUnlocked,
    KOCH_START_COUNT,
    clampKochCount,
  );
  const kochCharacters = useMemo(
    () => getKochCharacters(kochUnlocked),
    [kochUnlocked],
  );
  const nextKochCharacter = getNextKochCharacter(kochUnlocked);
  const kochMasteryReached = isKochMasteryReached(stats.correct, stats.total);

  // Audio context (shared hook)
  const { initAudioContext } = useAudioContext({ createAnalyser: true });

  // Reset Koch progress when saved data is cleared from settings.
  useEffect(() => {
    const handleSavedDataCleared = () => {
      setKochUnlocked(KOCH_START_COUNT);
      setStats(emptyStats());
      setItemStats({});
      setCurrentQuestion(null);
      setOptions([]);
      setShowResult(false);
    };
    window.addEventListener(SAVED_DATA_CLEARED_EVENT, handleSavedDataCleared);
    return () =>
      window.removeEventListener(
        SAVED_DATA_CLEARED_EVENT,
        handleSavedDataCleared,
      );
  }, [setKochUnlocked]);

  // Play a single tone (shared utility)
  const playTone = useCallback(
    async (
      type: 'dot' | 'dash',
      wpm: number,
      output?: { destination: AudioNode; volumePercent: number },
    ): Promise<void> => {
      const context = initAudioContext();
      if (!context) throw new Error('AudioContext not available');

      if (context.state === 'suspended') {
        await context.resume();
      }

      await playToneAudio(context, type, {
        frequency,
        volume: output?.volumePercent ?? volume,
        waveform: 'sine',
        speed: wpm,
        destination: output?.destination,
      });
    },
    [frequency, volume, initAudioContext],
  );

  // Play morse code for current question
  const playMorseCode = useCallback(
    async (wpmOverride?: number) => {
      if (!currentQuestion || isPlaying) return;

      const wpm = wpmOverride ?? speed;
      setIsPlaying(true);
      const context = initAudioContext();

      if (!context) {
        setIsPlaying(false);
        return;
      }

      let bandBed: BandAudioBed | null = null;

      try {
        await context.resume();
        const { elementGap, letterGap } = calculateTiming(wpm, false);
        const hasBandConditions =
          bandConditions.noiseEnabled ||
          bandConditions.fadingEnabled ||
          bandConditions.pileupEnabled;
        let toneOutput:
          | { destination: AudioNode; volumePercent: number }
          | undefined;
        if (hasBandConditions) {
          const mix = getBandGainMix(volume, bandConditions);
          const schedule = buildPlaybackToneSchedule(
            currentQuestion.morse,
            calculateTiming(wpm, false),
          );
          bandBed = createBandAudioBed(context, {
            noiseGain: mix.noiseGain,
            interfererGain: mix.interfererGain,
            interfererFrequency: getInterferingFrequency(frequency),
            fading: bandConditions.fadingEnabled,
            durationSeconds: schedule.totalDurationSeconds + letterGap,
            waveform: 'sine',
          });
          toneOutput = {
            destination: bandBed.output,
            volumePercent: mix.signalGain * 100,
          };
        }
        const letters = currentQuestion.morse.split(' ');

        for (let l = 0; l < letters.length; l++) {
          if (l > 0) await sleep(letterGap * 1000);
          const code = letters[l];

          for (let i = 0; i < code.length; i++) {
            const char = code[i];
            if (char === '.') {
              await playTone('dot', wpm, toneOutput);
            } else if (char === '-') {
              await playTone('dash', wpm, toneOutput);
            }

            if (i < code.length - 1) {
              await sleep(elementGap * 1000);
            }
          }
        }

        // Add letter gap after the character or word
        await sleep(letterGap * 1000);
      } catch (error) {
        console.error('Error playing morse code:', error);
      } finally {
        bandBed?.stop();
        setIsPlaying(false);
      }
    },
    [
      currentQuestion,
      isPlaying,
      speed,
      playTone,
      initAudioContext,
      volume,
      bandConditions,
      frequency,
    ],
  );

  // Generate a new question
  const generateQuestion = useCallback(() => {
    const isWord = quizKind === 'word';
    const pool = isWord
      ? PRACTICE_WORDS
      : difficulty === 'koch'
      ? kochCharacters
      : DIFFICULTY_CONFIGS[difficulty].characters;
    const answer = pool[Math.floor(Math.random() * pool.length)];
    const morse = isWord
      ? answer
          .split('')
          .map(char => MORSE_CODE_MAP[char] || '?')
          .join(' ')
      : MORSE_CODE_MAP[answer] || '?';

    setCurrentQuestion({ answer, morse });
    setSelectedAnswer(null);
    setShowResult(false);
    setIsCorrect(null);

    // Generate multiple choice options
    const optionsSet = new Set<string>();
    optionsSet.add(answer);

    const numOptions = isWord
      ? 4
      : difficulty === 'koch'
      ? Math.min(4, pool.length)
      : difficulty === 'beginner'
      ? 4
      : difficulty === 'intermediate'
      ? 5
      : 6;

    while (optionsSet.size < numOptions && optionsSet.size < pool.length) {
      const randomItem = pool[Math.floor(Math.random() * pool.length)];
      optionsSet.add(randomItem);
    }

    const shuffledOptions = Array.from(optionsSet).sort(
      () => Math.random() - 0.5,
    );
    setOptions(shuffledOptions);
  }, [difficulty, quizKind, kochCharacters]);

  // Start a new quiz
  const startQuiz = useCallback(() => {
    setStats(emptyStats());
    setItemStats({});
    generateQuestion();
  }, [generateQuestion]);

  // Handle answer selection
  const handleAnswer = useCallback(
    (answer: string) => {
      if (!currentQuestion || showResult) return;

      setSelectedAnswer(answer);
      setShowResult(true);

      const correct = answer === currentQuestion.answer;
      setIsCorrect(correct);

      setStats(prev => ({
        total: prev.total + 1,
        correct: prev.correct + (correct ? 1 : 0),
        incorrect: prev.incorrect + (correct ? 0 : 1),
        streak: correct ? prev.streak + 1 : 0,
        bestStreak: correct
          ? Math.max(prev.bestStreak, prev.streak + 1)
          : prev.bestStreak,
      }));

      const item = currentQuestion.answer;
      setItemStats(prev => {
        const current = prev[item] ?? { attempts: 0, correct: 0 };
        return {
          ...prev,
          [item]: {
            attempts: current.attempts + 1,
            correct: current.correct + (correct ? 1 : 0),
          },
        };
      });
    },
    [currentQuestion, showResult],
  );

  // Handle next question
  const handleNextQuestion = useCallback(() => {
    generateQuestion();
  }, [generateQuestion]);

  // Auto-play morse code when question changes
  useEffect(() => {
    if (currentQuestion && !showResult) {
      // Small delay to ensure audio context is ready
      const timeout = setTimeout(() => {
        playMorseCode();
      }, 500);
      return () => clearTimeout(timeout);
    }
  }, [currentQuestion, showResult, playMorseCode]);

  // Calculate accuracy percentage
  const accuracy =
    stats.total > 0 ? Math.round((stats.correct / stats.total) * 100) : 0;

  // Tracked accuracy per character or word, weakest first
  const weakestItems = Object.entries(itemStats)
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
    .slice(0, MAX_WEAKEST_ITEMS);

  const slowWpm = Math.max(5, Math.round(speed * 0.6));
  const isListening = practiceMode === 'listening';
  const showPattern = !isListening || showResult;
  const difficultyDescription =
    quizKind === 'word'
      ? 'Common CW words (CQ, DE, 73, SOS, TEST, NAME, QTH, RST, ...)'
      : difficulty === 'koch'
      ? `Koch order: ${kochCharacters.join(' ')} (${kochCharacters.length} characters unlocked)`
      : DIFFICULTY_CONFIGS[difficulty].description;

  const addNextKochCharacter = () => {
    if (!nextKochCharacter || !kochMasteryReached) return;
    setKochUnlocked(clampKochCount(kochUnlocked + 1));
    setStats(emptyStats());
    setItemStats({});
    setCurrentQuestion(null);
    setOptions([]);
    setShowResult(false);
  };

  const resetKochProgress = () => {
    setKochUnlocked(KOCH_START_COUNT);
    setStats(emptyStats());
    setItemStats({});
    setCurrentQuestion(null);
    setOptions([]);
    setShowResult(false);
  };

  return (
    <Card className='w-full max-w-2xl mx-auto'>
      <CardHeader className='text-center'>
        <CardTitle className='flex items-center justify-center gap-2 text-2xl'>
          <Target className='h-6 w-6' />
          Practice / Learn Mode
        </CardTitle>
      </CardHeader>
      <CardContent className='space-y-6'>
        {/* Practice Mode Selection */}
        <div className='space-y-2'>
          <label className='text-sm font-medium'>Practice Mode</label>
          <div className='grid grid-cols-2 gap-2'>
            <Button
              variant={practiceMode === 'visual' ? 'default' : 'outline'}
              size='sm'
              aria-pressed={practiceMode === 'visual'}
              onClick={() => setPracticeMode('visual')}
              className='text-xs'
            >
              Read Morse
            </Button>
            <Button
              variant={practiceMode === 'listening' ? 'default' : 'outline'}
              size='sm'
              aria-pressed={practiceMode === 'listening'}
              onClick={() => setPracticeMode('listening')}
              className='text-xs'
            >
              Listen (head copy)
            </Button>
          </div>
          {isListening && (
            <p className='text-xs text-muted-foreground'>
              Listen and choose the answer. The Morse pattern is shown only
              after you answer. Use Play Again or Slow Repeat (about {slowWpm}{' '}
              WPM).
            </p>
          )}
        </div>

        {/* Practice Items Selection */}
        <div className='space-y-2'>
          <label className='text-sm font-medium'>Practice Items</label>
          <div className='grid grid-cols-2 gap-2'>
            <Button
              variant={quizKind === 'character' ? 'default' : 'outline'}
              size='sm'
              aria-pressed={quizKind === 'character'}
              onClick={() => {
                if (quizKind === 'character') return;
                setQuizKind('character');
                setStats(emptyStats());
                setItemStats({});
                setCurrentQuestion(null);
                setOptions([]);
                setShowResult(false);
              }}
              className='text-xs'
            >
              Characters
            </Button>
            <Button
              variant={quizKind === 'word' ? 'default' : 'outline'}
              size='sm'
              aria-pressed={quizKind === 'word'}
              onClick={() => {
                if (quizKind === 'word') return;
                setQuizKind('word');
                setStats(emptyStats());
                setItemStats({});
                setCurrentQuestion(null);
                setOptions([]);
                setShowResult(false);
              }}
              className='text-xs'
            >
              Words
            </Button>
          </div>
        </div>

        {/* Optional band conditions for listening practice */}
        {isListening && (
          <div className='space-y-3 rounded-md border p-3'>
            <div className='space-y-1'>
              <h3 className='text-sm font-medium'>Band Conditions</h3>
              <p className='text-xs text-muted-foreground'>
                Add noise, fading, or a second station to train your copy
                under real band conditions.
              </p>
            </div>
            <SwitchToggle
              id='practice-noise-toggle'
              checked={bandConditions.noiseEnabled}
              onCheckedChange={checked =>
                setBandConditions(prev => ({
                  ...prev,
                  noiseEnabled: checked,
                }))
              }
              label='White noise (QRN)'
            />
            {bandConditions.noiseEnabled && (
              <AudioSlider
                id='practice-snr'
                label='Signal-to-noise (dB)'
                value={[bandConditions.snrDb]}
                onValueChange={([v]) =>
                  setBandConditions(prev => ({
                    ...prev,
                    snrDb: clampSnrDb(v),
                  }))
                }
                min={BAND_CONDITION_CONFIG.SNR_MIN_DB}
                max={BAND_CONDITION_CONFIG.SNR_MAX_DB}
                step={1}
                unit='dB'
                variant='native'
              />
            )}
            <SwitchToggle
              id='practice-fading-toggle'
              checked={bandConditions.fadingEnabled}
              onCheckedChange={checked =>
                setBandConditions(prev => ({
                  ...prev,
                  fadingEnabled: checked,
                }))
              }
              label='Fading (QSB)'
            />
            <SwitchToggle
              id='practice-pileup-toggle'
              checked={bandConditions.pileupEnabled}
              onCheckedChange={checked =>
                setBandConditions(prev => ({
                  ...prev,
                  pileupEnabled: checked,
                }))
              }
              label='Second station / pileup (QRM)'
            />
            {bandConditions.pileupEnabled && (
              <p className='text-xs text-muted-foreground'>
                Second station pitch: {getInterferingFrequency(frequency)} Hz.
                Wanted pitch: {frequency} Hz.
              </p>
            )}
          </div>
        )}

        {/* Difficulty Selection */}
        <div className='space-y-2'>
          <label className='text-sm font-medium'>Difficulty Level</label>
          <div className='grid grid-cols-2 sm:grid-cols-5 gap-2'>
            {(Object.keys(DIFFICULTY_CONFIGS) as DifficultyLevel[]).map(
              level => (
                <Button
                  key={level}
                  variant={difficulty === level ? 'default' : 'outline'}
                  size='sm'
                  aria-pressed={difficulty === level}
                  onClick={() => {
                    setDifficulty(level);
                    // Reset stats when difficulty changes
                    setStats(emptyStats());
                    setItemStats({});
                  }}
                  className='text-xs'
                >
                  {DIFFICULTY_CONFIGS[level].name}
                </Button>
              ),
            )}
          </div>
          <p className='text-xs text-muted-foreground'>
            {difficultyDescription}
          </p>

          {/* Koch drill set */}
          {difficulty === 'koch' && quizKind === 'character' && (
            <div className='space-y-3 rounded-md border p-3'>
              <div className='flex items-center justify-between gap-2'>
                <span className='text-sm font-medium'>Koch drill set</span>
                <span className='text-xs text-muted-foreground'>
                  {kochCharacters.length} characters unlocked
                </span>
              </div>
              <p className='font-mono text-sm tracking-widest'>
                {kochCharacters.join(' ')}
              </p>
              <p className='text-xs text-muted-foreground'>
                Score at least {KOCH_MASTERY_PERCENT}% on{
                  ' ' + KOCH_MASTERY_MIN_ANSWERS
                }{' '}
                answers to unlock the next character.
              </p>
              {nextKochCharacter ? (
                <div className='flex flex-wrap items-center gap-2'>
                  <Button
                    size='sm'
                    onClick={addNextKochCharacter}
                    disabled={!kochMasteryReached}
                  >
                    Add next character: {nextKochCharacter}
                  </Button>
                  <span className='text-xs text-muted-foreground'>
                    {kochMasteryReached
                      ? 'Good score! Ready to add the next character.'
                      : `This set: ${stats.correct}/${stats.total} correct (${accuracy}%)`}
                  </span>
                </div>
              ) : (
                <p className='text-xs text-muted-foreground'>
                  All Koch characters unlocked.
                </p>
              )}
              <Button
                size='sm'
                variant='ghost'
                onClick={resetKochProgress}
              >
                Reset Koch progress
              </Button>
            </div>
          )}
        </div>

        {/* Stats Display */}
        <div className='grid grid-cols-2 sm:grid-cols-4 gap-4'>
          <div className='text-center p-3 bg-muted rounded-lg'>
            <div className='text-2xl font-bold'>{stats.total}</div>
            <div className='text-xs text-muted-foreground'>Total</div>
          </div>
          <div className='text-center p-3 bg-muted rounded-lg'>
            <div className='text-2xl font-bold text-green-700 dark:text-green-400'>
              {stats.correct}
            </div>
            <div className='text-xs text-muted-foreground'>Correct</div>
          </div>
          <div className='text-center p-3 bg-muted rounded-lg'>
            <div className='text-2xl font-bold text-red-700 dark:text-red-400'>
              {stats.incorrect}
            </div>
            <div className='text-xs text-muted-foreground'>Incorrect</div>
          </div>
          <div className='text-center p-3 bg-muted rounded-lg'>
            <div className='text-2xl font-bold text-blue-600'>{accuracy}%</div>
            <div className='text-xs text-muted-foreground'>Accuracy</div>
          </div>
        </div>

        {/* Streak Display */}
        <div className='flex justify-center gap-6'>
          <div className='flex items-center gap-2'>
            <Zap className='h-5 w-5 text-orange-500' />
            <span className='text-sm'>
              Current Streak: <strong>{stats.streak}</strong>
            </span>
          </div>
          <div className='flex items-center gap-2'>
            <Trophy className='h-5 w-5 text-yellow-500' />
            <span className='text-sm'>
              Best Streak: <strong>{stats.bestStreak}</strong>
            </span>
          </div>
        </div>

        {/* Weakest items */}
        {weakestItems.length > 0 && (
          <div className='space-y-2'>
            <h3 className='text-sm font-medium'>
              Weakest {quizKind === 'word' ? 'words' : 'characters'} (lowest
              accuracy first)
            </h3>
            <div className='flex flex-wrap gap-2'>
              {weakestItems.map(item => (
                <span
                  key={item.item}
                  className='rounded-md border px-2 py-1 text-xs font-mono'
                >
                  {`${item.item} · ${item.accuracy}% (${item.correct}/${item.attempts})`}
                </span>
              ))}
            </div>
          </div>
        )}

        {/* Quiz Area */}
        <div className='space-y-4'>
          {currentQuestion ? (
            <>
              {/* Morse Code Display */}
              <div className='text-center space-y-4'>
                {showPattern ? (
                  <div className='text-4xl font-mono tracking-widest py-4 px-6 bg-muted rounded-lg'>
                    {currentQuestion.morse}
                  </div>
                ) : (
                  <div className='py-4 px-6 bg-muted rounded-lg'>
                    <p className='text-sm font-medium'>
                      Listen, then choose the{' '}
                      {quizKind === 'word' ? 'word' : 'character'} you hear.
                    </p>
                    <p className='mt-1 text-xs text-muted-foreground'>
                      The Morse pattern is hidden until you answer.
                    </p>
                  </div>
                )}

                {/* Play Buttons */}
                <div className='flex flex-wrap items-center justify-center gap-2'>
                  <Button
                    onClick={() => playMorseCode()}
                    disabled={isPlaying}
                    variant='outline'
                    className='gap-2'
                  >
                    <Volume2
                      className={`h-4 w-4 ${isPlaying ? 'animate-pulse' : ''}`}
                    />
                    {isPlaying ? 'Playing...' : 'Play Again'}
                  </Button>
                  {isListening && (
                    <Button
                      onClick={() => playMorseCode(slowWpm)}
                      disabled={isPlaying}
                      variant='outline'
                      className='gap-2'
                    >
                      <Volume2 className='h-4 w-4' />
                      Slow Repeat ({slowWpm} WPM)
                    </Button>
                  )}
                </div>
              </div>

              {/* Answer Options */}
              <div className='grid grid-cols-2 sm:grid-cols-3 gap-2'>
                {options.map(option => (
                  <Button
                    key={option}
                    onClick={() => handleAnswer(option)}
                    disabled={showResult}
                    variant={
                      showResult
                        ? option === currentQuestion.answer
                          ? 'default'
                          : option === selectedAnswer
                          ? 'destructive'
                          : 'outline'
                        : 'outline'
                    }
                    className='text-lg font-bold h-12'
                  >
                    {option}
                  </Button>
                ))}
              </div>

              {/* Result Feedback */}
              {showResult && (
                <div className='text-center space-y-4'>
                  <div
                    className={`text-xl font-bold ${
                      isCorrect
                        ? 'text-green-700 dark:text-green-400'
                        : 'text-red-700 dark:text-red-400'
                    }`}
                  >
                    {isCorrect
                      ? '✓ Correct!'
                      : `✗ Wrong! The answer was "${currentQuestion.answer}"`}
                  </div>
                  {isListening && (
                    <p className='text-xs text-muted-foreground'>
                      Morse pattern: {currentQuestion.morse}
                    </p>
                  )}
                  <Button onClick={handleNextQuestion} className='gap-2'>
                    Next Question
                    <RotateCcw className='h-4 w-4' />
                  </Button>
                </div>
              )}
            </>
          ) : (
            <div className='text-center space-y-4'>
              <p className='text-muted-foreground'>
                Click &quot;Start Quiz&quot; to begin practicing your morse code
                skills!
              </p>
              <Button onClick={startQuiz} size='lg' className='gap-2'>
                <Target className='h-4 w-4' />
                Start Quiz
              </Button>
            </div>
          )}

          {/* Start Over Button */}
          {stats.total > 0 && (
            <div className='text-center'>
              <Button
                onClick={startQuiz}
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

        {/* Audio Settings */}
        <div className='grid grid-cols-3 gap-4 pt-4 border-t'>
          <AudioSlider
            id='quiz-speed'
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
            id='quiz-volume'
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
            id='quiz-frequency'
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
