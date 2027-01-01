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
  CardHeader,
  CardDescription,
} from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { MORSE_CODE_MAP } from '@/morse-code-data';
import { calculateTiming } from '@/lib/constants';
import { sleep } from '@/lib/utils';
import { useAudioContext } from '@/lib/useAudioContext';
import { playTone } from '@/lib/playTone';

// Character categories for organized display

interface CharacterGroup {
  label: string;
  characters: string[];
}

// Organize characters into groups
const CHARACTER_GROUPS: CharacterGroup[] = [
  {
    label: 'Letters (A-Z)',
    characters: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split(''),
  },
  { label: 'Numbers (0-9)', characters: '0123456789'.split('') },
  { label: 'Punctuation', characters: '.,?!/()&:;=+-_"$@'.split('') },
  { label: 'Extended', characters: 'ÁÄÀÉÈÍÌÓÖÚÜŐŰÑÇ'.split('') },
];

export default function CharacterReferenceTable({
  startExpanded = false,
}: {
  startExpanded?: boolean;
}) {
  const [isExpanded, setIsExpanded] = useState(startExpanded);
  const [searchQuery, setSearchQuery] = useState('');
  const [playingCharacter, setPlayingCharacter] = useState<string | null>(null);
  const [activeCategories, setActiveCategories] = useState<string[]>(
    () => CHARACTER_GROUPS.map(g => g.label),
  );
  const [speed] = useState(15);
  const [frequency] = useState(700);
  const [volume] = useState(20);

  const playbackAbortRef = useRef(false);

  // Audio context (shared hook)
  const { initAudioContext } = useAudioContext();

  // Shared playTone wrapper that handles context resumption
  const handlePlayTone = useCallback(
    async (type: 'dot' | 'dash'): Promise<void> => {
      const context = initAudioContext();
      if (!context) return;

      if (context.state === 'suspended') {
        await context.resume();
      }

      await playTone(context, type, { frequency, volume, waveform: 'sine', speed });
    },
    [frequency, speed, volume, initAudioContext],
  );

  // Play morse code for a single character
  const playCharacterMorse = useCallback(
    async (character: string) => {
      if (playingCharacter) return;

      const morse = MORSE_CODE_MAP[character];
      if (!morse) return;

      setPlayingCharacter(character);
      playbackAbortRef.current = false;

      try {
        const context = initAudioContext();
        if (!context) return;

        await context.resume();

        const { elementGap, letterGap } = calculateTiming(speed, false);

        for (let i = 0; i < morse.length; i++) {
          if (playbackAbortRef.current) break;

          const char = morse[i];

          switch (char) {
            case '.':
              await handlePlayTone('dot');
              break;
            case '-':
              await handlePlayTone('dash');
              break;
            case ' ':
              await sleep(letterGap * 1000);
              break;
          }

          // Add element gap between dots/dashes
          const nextChar = morse[i + 1];
          if ((char === '.' || char === '-') && nextChar && nextChar !== ' ') {
            await sleep(elementGap * 1000);
          }
        }

        // Add letter gap after the character
        if (!playbackAbortRef.current) {
          await sleep(letterGap * 1000);
        }
      } catch (error) {
        console.error('Error playing morse code:', error);
      } finally {
        setPlayingCharacter(null);
      }
    },
    [playingCharacter, speed, handlePlayTone, initAudioContext],
  );

  // Handle the play/stop button for each character
  const handleClick = useCallback(
    (character: string) => {
      if (playingCharacter === character) {
        // Stop current playback
        playbackAbortRef.current = true;
        setPlayingCharacter(null);
      } else {
        playCharacterMorse(character);
      }
    },
    [playingCharacter, playCharacterMorse],
  );

  // Filter characters based on search query
  const filteredGroups = useMemo(() => {
    if (!searchQuery.trim()) {
      return CHARACTER_GROUPS;
    }

    const query = searchQuery.toLowerCase();
    return CHARACTER_GROUPS.map(group => ({
      ...group,
      characters: group.characters.filter(
        char =>
          char.toLowerCase().includes(query) ||
          (MORSE_CODE_MAP[char] &&
            MORSE_CODE_MAP[char].toLowerCase().includes(query)),
      ),
    })).filter(group => group.characters.length > 0);
  }, [searchQuery]);

  // Toggle category visibility
  const toggleCategory = useCallback((label: string) => {
    setActiveCategories(prev =>
      prev.includes(label)
        ? prev.filter(cat => cat !== label)
        : [...prev, label],
    );
  }, []);

  // Expand/collapse all categories
  const toggleExpandAll = useCallback(() => {
    if (activeCategories.length === CHARACTER_GROUPS.length) {
      setActiveCategories([]);
    } else {
      setActiveCategories(CHARACTER_GROUPS.map(g => g.label));
    }
  }, [activeCategories]);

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
              Character Reference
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
            Tap or click the Play button on any character to hear its morse
            code.
          </CardDescription>

          <CardContent>
            {/* Search Input */}
            <div className='relative mb-4'>
              <Search
                className='absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground'
                aria-hidden='true'
              />
              <Input
                type='text'
                aria-label='Search characters or Morse code'
                placeholder='Search characters or morse code...'
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                className='h-11 pl-9 sm:h-9'
              />
            </div>

            {/* Category Toggles */}
            <div className='flex flex-wrap gap-2 mb-4'>
              {CHARACTER_GROUPS.map(group => (
                <Button
                  key={group.label}
                  variant={
                    activeCategories.includes(group.label)
                      ? 'default'
                      : 'outline'
                  }
                  size='sm'
                  aria-pressed={activeCategories.includes(group.label)}
                  onClick={() => toggleCategory(group.label)}
                  className='h-11 text-xs sm:h-9'
                >
                  {group.label}
                </Button>
              ))}
              <Button
                variant='outline'
                size='sm'
                onClick={toggleExpandAll}
                className='h-11 text-xs sm:h-9'
              >
                {activeCategories.length === CHARACTER_GROUPS.length
                  ? 'Collapse All'
                  : 'Expand All'}
              </Button>
            </div>

            {/* Character Tables */}
            <div className='space-y-4'>
              {filteredGroups.map(group => {
                if (!activeCategories.includes(group.label) && !searchQuery) {
                  return null;
                }

                const displayCharacters = searchQuery
                  ? group.characters
                  : group.characters;

                if (displayCharacters.length === 0) {
                  return null;
                }

                return (
                  <div key={group.label} className='space-y-2'>
                    <h3 className='text-sm font-semibold text-muted-foreground'>
                      {group.label}
                    </h3>
                    <div className='grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 xl:grid-cols-8 gap-2'>
                      {displayCharacters.map(character => {
                        const morse = MORSE_CODE_MAP[character];
                        const isPlaying = playingCharacter === character;

                        return (
                          <div
                            key={character}
                            data-character={character}
                            className={`flex min-h-24 flex-col items-center justify-center gap-1 rounded-md border bg-background px-2 py-3 transition-all ${
                              isPlaying
                                ? 'border-primary bg-primary/10 ring-2 ring-primary'
                                : 'hover:border-primary/50'
                            }`}
                          >
                            <span className='text-xl font-bold'>
                              {character}
                            </span>
                            <span className='text-xs text-muted-foreground font-mono'>
                              {morse || '-'}
                            </span>
                            <Button
                              type='button'
                              variant={isPlaying ? 'default' : 'outline'}
                              size='sm'
                              aria-label={
                                isPlaying
                                  ? `Stop ${character}`
                                  : `Play ${character}`
                              }
                              aria-pressed={isPlaying}
                              onClick={() => handleClick(character)}
                              className='mt-1 h-11 min-w-16 gap-1.5 px-3 text-xs'
                            >
                              <Volume2
                                className={`h-4 w-4 ${
                                  isPlaying ? 'animate-pulse' : ''
                                }`}
                                aria-hidden='true'
                              />
                              {isPlaying ? 'Stop' : 'Play'}
                            </Button>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* No Results Message */}
            {filteredGroups.every(g => g.characters.length === 0) && (
              <div className='text-center py-8 text-muted-foreground'>
                {`No characters found matching "${searchQuery}"`}
              </div>
            )}
          </CardContent>
        </>
      )}
    </Card>
  );
}
