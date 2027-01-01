'use client';

import React, { memo, useState } from 'react';
import { Copy, Check } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

interface MorseOutputDisplayProps {
  morseCode: string;
  highlightIndex: number | null;
  containerRef: React.RefObject<HTMLDivElement | null>;
  highlightRef: React.RefObject<HTMLSpanElement | null>;
  currentDotDashType: 'dot' | 'dash' | null;
}

// Convert morse code to audio format representation
const convertToAudioFormat = (morse: string): string => {
  return morse.replace(/\./g, '·').replace(/-/g, '—').replace(/ /g, ' | ');
};

const MorseOutputDisplay = memo(function MorseOutputDisplay({
  morseCode,
  highlightIndex,
  containerRef,
  highlightRef,
  currentDotDashType,
}: MorseOutputDisplayProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async (format: 'standard' | 'audio') => {
    const textToCopy =
      format === 'audio' ? convertToAudioFormat(morseCode) : morseCode;

    try {
      await navigator.clipboard.writeText(textToCopy);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error('Failed to copy:', err);
    }
  };

  return (
    <div className='space-y-3'>
      {/* Morse Code Display with Copy Button */}
      <div className='relative min-h-[80px] overflow-hidden rounded-lg border bg-muted/30'>
        {/* Copy Button */}
        {morseCode.length > 0 && (
          <div className='absolute top-2 right-2 z-10'>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant='ghost'
                  size='icon'
                  className='h-8 w-8'
                  title='Copy morse code'
                  aria-label='Copy Morse code'
                >
                  {copied ? (
                    <Check
                      className='h-4 w-4 text-green-700 dark:text-green-400'
                      aria-hidden='true'
                    />
                  ) : (
                    <Copy className='h-4 w-4' aria-hidden='true' />
                  )}
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align='end'>
                <DropdownMenuItem onClick={() => handleCopy('standard')}>
                  Copy as dots/dashes (.-)
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => handleCopy('audio')}>
                  Copy as audio (· —)
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        )}
        <div
          id='morse-output-container'
          className='h-full w-full overflow-y-auto p-4 font-mono text-2xl leading-relaxed tracking-widest'
          ref={containerRef}
        >
          {morseCode.length > 0 ? (
            morseCode
              .split('')
              .map((char, idx) => (
                <MorseChar
                  key={idx}
                  char={char}
                  isHighlighted={idx === highlightIndex}
                  currentDotDashType={
                    idx === highlightIndex ? currentDotDashType : null
                  }
                  ref={idx === highlightIndex ? highlightRef : undefined}
                />
              ))
          ) : (
            <span className='text-muted-foreground italic'>
              Morse code will appear here...
            </span>
          )}
        </div>
      </div>

      {/* Legend */}
      <div className='flex items-center gap-4 text-xs text-muted-foreground'>
        <div className='flex items-center gap-1.5'>
          <span
            aria-hidden='true'
            className='inline-block h-3 w-3 rounded bg-blue-500/20 text-center leading-3 text-blue-700 dark:text-blue-400'
          >
            ·
          </span>
          <span>Dot</span>
        </div>
        <div className='flex items-center gap-1.5'>
          <span
            aria-hidden='true'
            className='inline-block h-3 w-3 rounded bg-orange-500/20 text-center leading-3 text-orange-700 dark:text-orange-400'
          >
            −
          </span>
          <span>Dash</span>
        </div>
        <div className='flex items-center gap-1.5'>
          <span aria-hidden='true' className='text-muted-foreground'>
            |
          </span>
          <span>Letter gap</span>
        </div>
      </div>
    </div>
  );
});

interface MorseCharProps {
  char: string;
  isHighlighted: boolean;
  currentDotDashType: 'dot' | 'dash' | null;
}

const MorseChar = memo(
  React.forwardRef<HTMLSpanElement, MorseCharProps>(
    ({ char, isHighlighted, currentDotDashType }, ref) => {
      // Styling based on character type. The glyph shape and the spoken
      // label show dot and dash, so color is not the only cue.
      let charClass = '';
      if (char === '.') {
        charClass = 'text-blue-700 font-bold dark:text-blue-400';
      } else if (char === '-') {
        charClass = 'text-orange-700 font-bold dark:text-orange-400';
      } else if (char === ' ') {
        charClass = 'text-muted-foreground';
      } else if (char === '?') {
        // '?' is the marker for a character that cannot be sent as Morse.
        // A real question mark is sent as "..--..", so '?' is never valid here.
        charClass =
          'text-red-500 font-bold underline decoration-wavy decoration-red-500/70';
      } else {
        charClass = 'text-foreground';
      }

      // Different highlight colors for dots vs dashes
      const getHighlightClass = () => {
        if (!isHighlighted) return charClass;

        if (currentDotDashType === 'dot') {
          // Blue glow for dots
          return 'scale-125 bg-blue-700 text-white shadow-lg shadow-blue-700/50 rounded px-0.5 dark:bg-blue-400 dark:text-slate-950';
        } else if (currentDotDashType === 'dash') {
          // Orange glow for dashes
          return 'scale-125 bg-orange-700 text-white shadow-lg shadow-orange-700/50 rounded px-0.5 dark:bg-orange-400 dark:text-slate-950';
        }
        // Default highlight
        return 'scale-125 bg-primary text-primary-foreground shadow-lg shadow-primary/30 rounded px-0.5';
      };

      const spokenLabel =
        char === '.'
          ? isHighlighted
            ? 'dot, current'
            : 'dot'
          : char === '-'
            ? isHighlighted
              ? 'dash, current'
              : 'dash'
            : char === '?'
              ? 'unsupported character'
              : undefined;

      return (
        <span
          ref={ref}
          aria-label={spokenLabel}
          title={
            char === '?'
              ? 'Unsupported character (not sent as Morse)'
              : undefined
          }
          className={`inline-block transition-all duration-100 ${getHighlightClass()}`}
        >
          {char === ' ' ? '\u00A0' : char}
        </span>
      );
    },
  ),
);

export default MorseOutputDisplay;
