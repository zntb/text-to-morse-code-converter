'use client';

import { Textarea } from '@/components/ui/textarea';
import { X } from 'lucide-react';
import React, { memo, useLayoutEffect } from 'react';
import {
  TEXT_INPUT_MAX_LENGTH,
  clampInputLength,
  getInputLimitMessage,
} from '@/lib/input-limits';

interface MorseTextDisplayProps {
  inputText: string;
  currentTextIndex: number | null;
  textContainerRef: React.RefObject<HTMLDivElement | null>;
  textHighlightRef: React.RefObject<HTMLSpanElement | null>;
  setInputText: (value: string) => void;
  /** Maximum number of characters accepted. Defaults to TEXT_INPUT_MAX_LENGTH. */
  maxLength?: number;
}

const MorseTextDisplay = memo(function MorseTextDisplay({
  inputText,
  currentTextIndex,
  textContainerRef,
  textHighlightRef,
  setInputText,
  maxLength = TEXT_INPUT_MAX_LENGTH,
}: MorseTextDisplayProps) {
  const handleChange = (value: string) => {
    const result = clampInputLength(value, maxLength);
    setInputText(result.text);
  };
  // Add the scrolling effect for text highlight
  useLayoutEffect(() => {
    if (
      currentTextIndex !== null &&
      textHighlightRef.current &&
      textContainerRef.current
    ) {
      const container = textContainerRef.current;
      const highlight = textHighlightRef.current;

      // Get container bounds
      const containerRect = container.getBoundingClientRect();
      const highlightRect = highlight.getBoundingClientRect();

      // Calculate if highlight is visible
      const containerTop = containerRect.top;
      const containerBottom = containerRect.bottom;
      const highlightTop = highlightRect.top;
      const highlightBottom = highlightRect.bottom;

      // Scroll if highlight is outside visible area
      if (highlightTop < containerTop || highlightBottom > containerBottom) {
        highlight.scrollIntoView({
          behavior: 'smooth',
          block: 'center',
          inline: 'nearest',
        });
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentTextIndex]);

  return (
    <div className='space-y-3'>
      {/* Hidden display for character highlighting */}
      <div className='relative min-h-[60px] overflow-hidden rounded-lg border bg-muted/30'>
        <div
          className='h-full w-full overflow-y-auto p-3 font-mono text-xl leading-relaxed tracking-wide'
          ref={textContainerRef}
          style={{
            scrollBehavior: 'smooth',
            willChange: 'scroll-position',
          }}
        >
          {inputText.length > 0 ? (
            inputText.split('').map((char, idx) => (
              <span
                key={idx}
                className={`inline-block px-[1px] rounded-sm transition-all duration-150 ${
                  idx === currentTextIndex
                    ? 'bg-primary/40 text-primary-foreground scale-110 shadow-sm ring-1 ring-primary'
                    : 'text-foreground'
                }`}
                ref={idx === currentTextIndex ? textHighlightRef : undefined}
              >
                {char === ' ' ? '\u00A0' : char}
              </span>
            ))
          ) : (
            <span className='text-muted-foreground italic'>
              Your text will appear here with highlighting...
            </span>
          )}
        </div>
      </div>

      {/* Input Textarea */}
      <div className='relative'>
        <Textarea
          id='input-text'
          aria-label='Text to convert to Morse code'
          placeholder='Type your message here to convert to Morse code...'
          value={inputText}
          maxLength={maxLength}
          onChange={e => handleChange(e.target.value)}
          className='min-h-[100px] resize-y pr-10 font-mono text-base'
        />
        {inputText.length > 0 && (
          <button
            type='button'
            aria-label='Clear input text'
            title='Clear text'
            onClick={() => setInputText('')}
            className='absolute right-2 top-2 rounded-sm p-1 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground'
          >
            <X className='h-4 w-4' />
          </button>
        )}
      </div>

      {/* Character count */}
      <div className='flex justify-between text-xs text-muted-foreground'>
        <span>{inputText.length} characters</span>
        <span>
          {inputText.length > 0
            ? `${inputText.split('').filter(c => c.trim()).length} words`
            : '0 words'}
        </span>
      </div>
      {inputText.length >= maxLength && (
        <p
          role='status'
          className='rounded-md bg-destructive/10 px-3 py-2 text-xs text-destructive'
        >
          {getInputLimitMessage(maxLength, 'Text')}
        </p>
      )}
    </div>
  );
});

export default MorseTextDisplay;
