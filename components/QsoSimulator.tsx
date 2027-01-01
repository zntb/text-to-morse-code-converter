'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import {
  CheckCircle2,
  Lightbulb,
  Radio,
  RotateCcw,
  Send,
  Volume2,
  X,
} from 'lucide-react';
import { buildMorse } from '@/lib/morse-conversion';
import { calculateTiming } from '@/lib/constants';
import { sleep } from '@/lib/utils';
import { useAudioContext } from '@/lib/useAudioContext';
import { playTone as playToneAudio } from '@/lib/playTone';
import type { StationProfile } from '@/lib/station-profile';
import {
  generateQsoStation,
  getModelAnswer,
  getOperatorDetails,
  getStationMessage,
  validateQsoAnswer,
  type QsoStage,
  type QsoStation,
} from '@/lib/qso-simulator';

type SimStage = 'idle' | QsoStage | 'done';

interface QsoSimulatorProps {
  /** Saved station profile used for the operator details. */
  profile?: StationProfile | null;
}

const NORMAL_WPM = 15;
const SLOW_WPM = 9;
const TONE_HZ = 700;
const VOLUME = 20;

const STAGE_ORDER: QsoStage[] = ['answer-cq', 'exchange', 'sign-off'];

const STAGE_INFO: Record<
  QsoStage,
  { title: string; instruction: string }
> = {
  'answer-cq': {
    title: '1. Answer the CQ call',
    instruction:
      'Call the station, give your callsign, and end with K.',
  },
  exchange: {
    title: '2. Exchange report, name, QTH, and rig',
    instruction:
      'Send your RST signal report, name, QTH, and rig. Call the station and end with K.',
  },
  'sign-off': {
    title: '3. Sign off with 73 and SK',
    instruction: 'Send 73 and <SK> with your callsign.',
  },
};

export default function QsoSimulator({ profile = null }: QsoSimulatorProps) {
  const [stage, setStage] = useState<SimStage>('idle');
  const [station, setStation] = useState<QsoStation | null>(null);
  const [answer, setAnswer] = useState('');
  const [hints, setHints] = useState<string[]>([]);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [showHint, setShowHint] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const isPlayingRef = useRef(false);

  const { initAudioContext } = useAudioContext({ createAnalyser: true });
  const operator = useMemo(() => getOperatorDetails(profile), [profile]);

  const playTone = useCallback(
    async (type: 'dot' | 'dash', wpm: number): Promise<void> => {
      const context = initAudioContext();
      if (!context) throw new Error('AudioContext not available');

      if (context.state === 'suspended') {
        await context.resume();
      }

      await playToneAudio(context, type, {
        frequency: TONE_HZ,
        volume: VOLUME,
        waveform: 'sine',
        speed: wpm,
      });
    },
    [initAudioContext],
  );

  const playMessage = useCallback(
    async (message: string, wpm: number): Promise<void> => {
      if (isPlayingRef.current) return;

      const context = initAudioContext();
      if (!context) return;

      isPlayingRef.current = true;
      setIsPlaying(true);

      try {
        await context.resume();
        const morse = buildMorse(message).morse;
        const { elementGap, letterGap, wordGap } = calculateTiming(wpm, false);
        const words = morse.split(' / ');

        for (let w = 0; w < words.length; w++) {
          if (w > 0) await sleep(wordGap * 1000);
          const letters = words[w].split(' ').filter(Boolean);

          for (let l = 0; l < letters.length; l++) {
            if (l > 0) await sleep(letterGap * 1000);
            const code = letters[l];

            for (let i = 0; i < code.length; i++) {
              const symbol = code[i];
              if (symbol === '.') {
                await playTone('dot', wpm);
              } else if (symbol === '-') {
                await playTone('dash', wpm);
              }
              if (i < code.length - 1) {
                await sleep(elementGap * 1000);
              }
            }
          }
        }
      } catch (error) {
        console.error('Error playing QSO message:', error);
      } finally {
        isPlayingRef.current = false;
        setIsPlaying(false);
      }
    },
    [initAudioContext, playTone],
  );

  const stationMessage = useMemo(() => {
    if (!station || stage === 'idle' || stage === 'done') return null;
    return getStationMessage(stage, station, operator);
  }, [station, stage, operator]);

  const modelAnswer = useMemo(() => {
    if (!station || stage === 'idle' || stage === 'done') return '';
    return getModelAnswer(stage, station, operator);
  }, [station, stage, operator]);

  // Play the station message when a new stage starts.
  useEffect(() => {
    if (!stationMessage) return;
    const timeout = setTimeout(() => {
      playMessage(stationMessage, NORMAL_WPM);
    }, 500);
    return () => clearTimeout(timeout);
  }, [stationMessage, playMessage]);

  const startQso = () => {
    const nextStation = generateQsoStation();
    setStation(nextStation);
    setStage('answer-cq');
    setAnswer('');
    setHints([]);
    setFeedback(null);
    setShowHint(false);
  };

  const handleSend = () => {
    if (!station || stage === 'idle' || stage === 'done') return;

    const result = validateQsoAnswer(stage, answer, station, operator);
    if (!result.ok) {
      setHints(result.hints);
      setFeedback(null);
      return;
    }

    setHints([]);
    setAnswer('');
    setShowHint(false);
    setFeedback('Good! That reply has the parts the other station expects.');

    if (stage === 'answer-cq') {
      setStage('exchange');
    } else if (stage === 'exchange') {
      setStage('sign-off');
    } else {
      setStage('done');
    }
  };

  const activeStageIndex =
    stage === 'idle' || stage === 'done' ? -1 : STAGE_ORDER.indexOf(stage);

  return (
    <Card className='w-full max-w-2xl mx-auto'>
      <CardHeader className='text-center'>
        <CardTitle className='flex items-center justify-center gap-2 text-2xl'>
          <Radio className='h-6 w-6' />
          On-Air QSO Simulator
        </CardTitle>
      </CardHeader>
      <CardContent className='space-y-6'>
        {/* Operator details */}
        <div className='rounded-md border p-3 text-xs text-muted-foreground'>
          <p>
            You:{' '}
            <span className='font-mono text-foreground'>
              {operator.callsign}
            </span>{' '}
            · {operator.name} · {operator.qth} · {operator.rig}
          </p>
          <p className='mt-1'>
            These come from your station profile. You can edit the station
            profile in Input mode.
          </p>
        </div>

        {stage !== 'idle' && stage !== 'done' && (
          <ol className='grid gap-2 text-xs sm:grid-cols-3'>
            {STAGE_ORDER.map((step, index) => (
              <li
                key={step}
                className={`rounded-md border px-2 py-1 ${
                  index === activeStageIndex
                    ? 'border-primary bg-primary/10 font-medium text-primary'
                    : index < activeStageIndex
                    ? 'text-muted-foreground line-through'
                    : 'text-muted-foreground'
                }`}
              >
                {STAGE_INFO[step].title}
              </li>
            ))}
          </ol>
        )}

        {stage === 'idle' && (
          <div className='space-y-4 text-center'>
            <p className='text-sm text-muted-foreground'>
              Practice a short CW contact from start to finish: hear a CQ call,
              answer it, exchange signal reports and station details, then sign
              off with 73 and &lt;SK&gt;. The station callsign, report, name,
              QTH, and rig are random each time.
            </p>
            <Button onClick={startQso} size='lg' className='gap-2'>
              <Radio className='h-4 w-4' />
              Start QSO
            </Button>
          </div>
        )}

        {stage === 'done' && (
          <div className='space-y-3 text-center'>
            <CheckCircle2
              className='mx-auto h-8 w-8 text-green-700 dark:text-green-400'
              aria-hidden='true'
            />
            <p className='font-medium'>QSO complete!</p>
            <p className='text-sm text-muted-foreground'>
              You answered {station?.callsign}&apos;s CQ, exchanged reports and
              station details, and signed off with 73 and &lt;SK&gt;.
            </p>
            <Button onClick={startQso} className='gap-2'>
              <RotateCcw className='h-4 w-4' />
              Start a new QSO
            </Button>
          </div>
        )}

        {station && stationMessage && stage !== 'idle' && stage !== 'done' && (
          <div className='space-y-4'>
            {/* Station message */}
            <div className='space-y-2 rounded-lg bg-muted p-4'>
              <div className='flex items-center justify-between gap-2'>
                <span className='text-xs font-medium uppercase tracking-wide text-muted-foreground'>
                  Station sends
                </span>
                <span className='text-xs text-muted-foreground'>
                  {station.callsign}
                </span>
              </div>
              <p className='break-words font-mono text-sm sm:text-base'>
                {stationMessage}
              </p>
              <div className='flex flex-wrap gap-2'>
                <Button
                  size='sm'
                  variant='outline'
                  onClick={() => playMessage(stationMessage, NORMAL_WPM)}
                  disabled={isPlaying}
                  className='gap-1'
                >
                  <Volume2
                    className={`h-4 w-4 ${isPlaying ? 'animate-pulse' : ''}`}
                  />
                  {isPlaying ? 'Playing...' : 'Play Again'}
                </Button>
                <Button
                  size='sm'
                  variant='outline'
                  onClick={() => playMessage(stationMessage, SLOW_WPM)}
                  disabled={isPlaying}
                  className='gap-1'
                >
                  <Volume2 className='h-4 w-4' />
                  Slow Repeat ({SLOW_WPM} WPM)
                </Button>
              </div>
            </div>

            {/* User task */}
            <div className='space-y-1'>
              <h3 className='text-sm font-medium'>
                {STAGE_INFO[stage].title}
              </h3>
              <p className='text-xs text-muted-foreground'>
                {STAGE_INFO[stage].instruction}
              </p>
            </div>

            {/* Reply box */}
            <div className='space-y-2'>
              <label htmlFor='qso-answer' className='text-sm font-medium'>
                Your reply
              </label>
              <div className='relative'>
                <textarea
                  id='qso-answer'
                  value={answer}
                  onChange={e => {
                    setAnswer(e.target.value);
                    setHints([]);
                  }}
                  placeholder={modelAnswer}
                  className='min-h-[90px] w-full rounded-md border border-input bg-background px-3 py-2 pr-10 font-mono text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2'
                />
                {answer.length > 0 && (
                  <button
                    type='button'
                    aria-label='Clear reply'
                    title='Clear reply'
                    onClick={() => {
                      setAnswer('');
                      setHints([]);
                    }}
                    className='absolute right-2 top-2 rounded-sm p-1 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground'
                  >
                    <X className='h-4 w-4' />
                  </button>
                )}
              </div>

              <div className='flex flex-wrap items-center gap-2'>
                <Button
                  onClick={handleSend}
                  disabled={!answer.trim()}
                  className='gap-2'
                >
                  <Send className='h-4 w-4' />
                  Send Reply
                </Button>
                <Button
                  variant='outline'
                  size='sm'
                  aria-expanded={showHint}
                  onClick={() => setShowHint(value => !value)}
                  className='gap-1'
                >
                  <Lightbulb className='h-4 w-4' />
                  {showHint ? 'Hide Hint' : 'Show Hint'}
                </Button>
                <Button
                  variant='ghost'
                  size='sm'
                  onClick={startQso}
                  className='gap-1'
                >
                  <RotateCcw className='h-4 w-4' />
                  New QSO
                </Button>
              </div>

              {showHint && (
                <p className='text-xs text-muted-foreground'>
                  Example reply:{' '}
                  <span className='font-mono text-foreground'>
                    {modelAnswer}
                  </span>
                </p>
              )}
            </div>

            {feedback && (
              <p
              role='status'
              className='text-sm text-green-700 dark:text-green-400'
            >
                {feedback}
              </p>
            )}

            {hints.length > 0 && (
              <div
                role='alert'
                className='rounded-md bg-destructive/10 p-3 text-sm text-destructive'
              >
                <p className='font-medium'>
                  The other station did not copy all of that. Add the missing
                  parts:
                </p>
                <ul className='mt-1 list-disc pl-5 text-xs'>
                  {hints.map(hint => (
                    <li key={hint}>{hint}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
