'use client';

import { useState } from 'react';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { ExternalLink } from 'lucide-react';
import {
  BAND_PLAN_NOTE,
  CW_CALLING_FREQUENCIES,
  IARU_BAND_PLAN_LINKS,
  getTransmitTimingDetails,
} from '@/lib/band-plan';
import { TIMING_CONFIG } from '@/lib/constants';

interface BandPlanCardProps {
  startExpanded?: boolean;
  speed?: number;
  useFarnsworthTiming?: boolean;
}

const formatMs = (ms: number) => `${Math.round(ms)} ms`;

export default function BandPlanCard({
  startExpanded = false,
  speed = 15,
  useFarnsworthTiming = false,
}: BandPlanCardProps) {
  const [isExpanded, setIsExpanded] = useState(startExpanded);
  const timing = getTransmitTimingDetails(speed, useFarnsworthTiming);
  const farnsworthActive =
    useFarnsworthTiming && speed < TIMING_CONFIG.FARNSWORTH_REFERENCE_WPM;

  return (
    <Card className='overflow-hidden'>
      <CardHeader className='pb-4'>
        <button
          type='button'
          onClick={() => setIsExpanded(value => !value)}
          aria-expanded={isExpanded}
          className='flex w-full items-center justify-between text-left'
        >
          <span className='text-sm font-medium'>Band Plan &amp; CW Timing</span>
          <span className='text-xs text-muted-foreground'>
            {isExpanded ? 'Hide' : 'Show'}
          </span>
        </button>
      </CardHeader>

      {isExpanded && (
        <CardContent className='space-y-5 text-sm'>
          <p
            role='note'
            className='rounded-md bg-muted/40 p-3 text-xs text-muted-foreground'
          >
            {BAND_PLAN_NOTE}
          </p>

          <div>
            <h3 className='mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground'>
              Common CW calling frequencies
            </h3>
            <ul className='grid gap-1 sm:grid-cols-2'>
              {CW_CALLING_FREQUENCIES.map(item => (
                <li
                  key={item.frequencyMHz}
                  className='flex items-center justify-between gap-2 rounded-md border px-2 py-1 text-xs'
                >
                  <span className='font-mono'>{item.frequencyMHz} MHz</span>
                  <span className='text-muted-foreground'>
                    {item.band} · {item.use}
                  </span>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h3 className='mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground'>
              Transmit timing at {speed} WPM
            </h3>
            <dl className='grid grid-cols-2 gap-x-4 gap-y-1 text-xs sm:grid-cols-3'>
              <div>
                <dt className='text-muted-foreground'>Dot</dt>
                <dd className='font-mono'>{formatMs(timing.dotMs)}</dd>
              </div>
              <div>
                <dt className='text-muted-foreground'>Dash</dt>
                <dd className='font-mono'>{formatMs(timing.dashMs)}</dd>
              </div>
              <div>
                <dt className='text-muted-foreground'>Element gap</dt>
                <dd className='font-mono'>{formatMs(timing.elementGapMs)}</dd>
              </div>
              <div>
                <dt className='text-muted-foreground'>Letter gap</dt>
                <dd className='font-mono'>{formatMs(timing.letterGapMs)}</dd>
              </div>
              <div>
                <dt className='text-muted-foreground'>Word gap</dt>
                <dd className='font-mono'>{formatMs(timing.wordGapMs)}</dd>
              </div>
              <div>
                <dt className='text-muted-foreground'>Effective speed</dt>
                <dd className='font-mono'>{timing.effectiveWpm} WPM</dd>
              </div>
              {farnsworthActive && (
                <div>
                  <dt className='text-muted-foreground'>Character speed</dt>
                  <dd className='font-mono'>{timing.characterWpm} WPM</dd>
                </div>
              )}
            </dl>
            {farnsworthActive && (
              <p className='mt-2 text-xs text-muted-foreground'>
                Farnsworth is on: characters are sent at {timing.characterWpm}{' '}
                WPM and the gaps are longer for an overall speed of {speed} WPM.
              </p>
            )}
          </div>

          <div>
            <h3 className='mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground'>
              IARU band plans
            </h3>
            <ul className='space-y-1 text-xs'>
              {IARU_BAND_PLAN_LINKS.map(link => (
                <li key={link.url}>
                  <a
                    href={link.url}
                    target='_blank'
                    rel='noopener noreferrer'
                    className='inline-flex items-center gap-1 text-primary underline underline-offset-2'
                  >
                    {link.region}
                    <ExternalLink className='h-3 w-3' />
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </CardContent>
      )}
    </Card>
  );
}
