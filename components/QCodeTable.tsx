'use client';

import { useState, useCallback, useRef, useMemo } from 'react';
import {
  Search,
  Volume2,
  ChevronDown,
  ChevronUp,
  BookOpen,
} from 'lucide-react';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
} from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { calculateTiming } from '@/lib/constants';
import { sleep } from '@/lib/utils';
import { useAudioContext } from '@/lib/useAudioContext';
import { playTone } from '@/lib/playTone';
import {
  HAM_REFERENCE,
  REFERENCE_GROUPS,
  type ReferenceGroup,
} from '@/lib/ham-reference';

const DEFAULT_SPEED = 15;
const DEFAULT_FREQUENCY = 700;
const DEFAULT_VOLUME = 20;

/** Reference table for Q-codes, CW abbreviations, and prosigns. Click an entry to hear it. */
export default function QCodeTable({
  startExpanded = false,
}: {
  startExpanded?: boolean;
}) {
  const [isExpanded, setIsExpanded] = useState(startExpanded);
  const [searchQuery, setSearchQuery] = useState('');
  const [playingTerm, setPlayingTerm] = useState<string | null>(null);
  const [activeGroups, setActiveGroups] = useState<ReferenceGroup[]>(() => [
    ...REFERENCE_GROUPS,
  ]);

  const runIdRef = useRef(0);
  const { initAudioContext } = useAudioContext();

  const playEntry = useCallback(
    async (term: string, morse: string) => {
      // Clicking the entry that is playing stops it.
      if (playingTerm === term) {
        runIdRef.current++;
        setPlayingTerm(null);
        return;
      }

      const runId = ++runIdRef.current;
      setPlayingTerm(term);

      try {
        const context = initAudioContext();
        if (!context) return;
        if (context.state === 'suspended') {
          await context.resume();
        }

        const { elementGap, letterGap } = calculateTiming(
          DEFAULT_SPEED,
          false,
        );
        const groups = morse.split(' ');

        for (const group of groups) {
          for (let i = 0; i < group.length; i++) {
            if (runIdRef.current !== runId) return;

            const char = group[i];
            if (char === '.') {
              await playTone(context, 'dot', {
                frequency: DEFAULT_FREQUENCY,
                volume: DEFAULT_VOLUME,
                waveform: 'sine',
                speed: DEFAULT_SPEED,
              });
            } else if (char === '-') {
              await playTone(context, 'dash', {
                frequency: DEFAULT_FREQUENCY,
                volume: DEFAULT_VOLUME,
                waveform: 'sine',
                speed: DEFAULT_SPEED,
              });
            }

            if (i < group.length - 1) {
              await sleep(elementGap * 1000);
            }
          }

          if (runIdRef.current !== runId) return;
          await sleep(letterGap * 1000);
        }
      } catch (error) {
        console.error('Error playing reference entry:', error);
      } finally {
        if (runIdRef.current === runId) {
          setPlayingTerm(null);
        }
      }
    },
    [playingTerm, initAudioContext],
  );

  const toggleGroup = useCallback((group: ReferenceGroup) => {
    setActiveGroups(prev =>
      prev.includes(group) ? prev.filter(item => item !== group) : [...prev, group],
    );
  }, []);

  const filteredEntries = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return HAM_REFERENCE.filter(entry => {
      if (!activeGroups.includes(entry.group)) return false;
      if (!query) return true;
      return (
        entry.term.toLowerCase().includes(query) ||
        entry.meaning.toLowerCase().includes(query) ||
        entry.morse.toLowerCase().includes(query)
      );
    });
  }, [activeGroups, searchQuery]);

  return (
    <Card className='w-full'>
      <CardHeader className='pb-2'>
        <button
          type='button'
          onClick={() => setIsExpanded(!isExpanded)}
          aria-expanded={isExpanded}
          className='flex w-full items-center justify-between rounded-md text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2'
        >
          <span className='flex items-center gap-2'>
            <BookOpen className='h-5 w-5' aria-hidden='true' />
            <span className='text-lg leading-none font-semibold'>
              Q-Codes &amp; CW Abbreviations
            </span>
          </span>
          {isExpanded ? (
            <ChevronUp
              className='h-5 w-5 text-muted-foreground'
              aria-hidden='true'
            />
          ) : (
            <ChevronDown
              className='h-5 w-5 text-muted-foreground'
              aria-hidden='true'
            />
          )}
        </button>
      </CardHeader>

      {isExpanded && (
        <>
          <CardDescription className='px-6 pb-2'>
            Common Q-codes, CW abbreviations, and prosigns. Click an entry to
            hear its Morse code.
          </CardDescription>
          <CardContent>
            <div className='relative mb-4'>
              <Search
                className='absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground'
                aria-hidden='true'
              />
              <Input
                type='text'
                aria-label='Search Q-codes, abbreviations, or Morse code'
                placeholder='Search Q-codes, abbreviations, or Morse...'
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                className='pl-9'
              />
            </div>

            <div className='mb-4 flex flex-wrap gap-2'>
              {REFERENCE_GROUPS.map(group => (
                <Button
                  key={group}
                  variant={activeGroups.includes(group) ? 'default' : 'outline'}
                  size='sm'
                  aria-pressed={activeGroups.includes(group)}
                  onClick={() => toggleGroup(group)}
                  className='text-xs'
                >
                  {group}
                </Button>
              ))}
            </div>

            {filteredEntries.length > 0 ? (
              <div className='grid gap-2 sm:grid-cols-2'>
                {filteredEntries.map(entry => {
                  const isPlaying = playingTerm === entry.term;
                  return (
                    <Button
                      key={entry.term}
                      variant='outline'
                      size='sm'
                      onClick={() => playEntry(entry.term, entry.morse)}
                      aria-label={
                        isPlaying ? `Stop ${entry.term}` : `Play ${entry.term}`
                      }
                      aria-pressed={isPlaying}
                      className={`h-auto w-full items-start justify-between gap-3 py-2 px-3 text-left whitespace-normal ${
                        isPlaying
                          ? 'border-primary bg-primary/20 ring-2 ring-primary'
                          : 'hover:bg-primary/10 hover:border-primary/50'
                      }`}
                    >
                      <span className='flex min-w-0 flex-col items-start gap-0.5'>
                        <span className='font-bold'>{entry.term}</span>
                        <span className='text-xs font-normal text-muted-foreground whitespace-normal'>
                          {entry.meaning}
                        </span>
                        <span className='text-xs font-mono text-muted-foreground'>
                          {entry.morse}
                        </span>
                      </span>
                      <Volume2
                        className={`mt-1 h-4 w-4 shrink-0 ${
                          isPlaying
                            ? 'text-primary animate-pulse'
                            : 'text-muted-foreground'
                        }`}
                        aria-hidden='true'
                      />
                    </Button>
                  );
                })}
              </div>
            ) : (
              <div className='py-8 text-center text-muted-foreground'>
                {`No entries found matching "${searchQuery}"`}
              </div>
            )}
          </CardContent>
        </>
      )}
    </Card>
  );
}
