'use client';

import { useEffect } from 'react';
import { AlertTriangle, CheckCircle2, Info, X } from 'lucide-react';
import type { StatusNotice } from '@/lib/types';

interface StatusNoticeProps {
  notice: StatusNotice | null;
  onDismiss: () => void;
}

/** Show a short, visible status or error message at the bottom of the screen. */
export default function StatusNotice({
  notice,
  onDismiss,
}: StatusNoticeProps) {
  useEffect(() => {
    if (!notice) return;
    // Give more time to read errors and to use an action such as Undo.
    const duration = notice.actionLabel || notice.type === 'error' ? 8000 : 4000;
    const timer = setTimeout(onDismiss, duration);
    return () => clearTimeout(timer);
  }, [notice, onDismiss]);

  if (!notice) return null;

  const icon =
    notice.type === 'error' ? (
      <AlertTriangle
        className='h-4 w-4 shrink-0 text-destructive'
        aria-hidden='true'
      />
    ) : notice.type === 'success' ? (
      <CheckCircle2
        className='h-4 w-4 shrink-0 text-green-700 dark:text-green-400'
        aria-hidden='true'
      />
    ) : (
      <Info className='h-4 w-4 shrink-0 text-primary' aria-hidden='true' />
    );

  return (
    <div
      role={notice.type === 'error' ? 'alert' : 'status'}
      aria-live={notice.type === 'error' ? 'assertive' : 'polite'}
      className={`fixed bottom-4 left-1/2 z-[100] flex w-[calc(100%-2rem)] max-w-md -translate-x-1/2 items-center gap-3 rounded-lg border bg-card px-4 py-3 text-sm shadow-lg ${
        notice.type === 'error' ? 'border-destructive/50' : ''
      }`}
    >
      {icon}
      <span className='flex-1'>{notice.message}</span>
      {notice.actionLabel && notice.onAction && (
        <button
          type='button'
          onClick={() => {
            notice.onAction?.();
            onDismiss();
          }}
          className='rounded-md bg-primary px-2 py-1 text-xs font-medium text-primary-foreground'
        >
          {notice.actionLabel}
        </button>
      )}
      <button
        type='button'
        onClick={onDismiss}
        aria-label='Dismiss message'
        className='rounded-md p-1 text-muted-foreground hover:text-foreground'
      >
        <X className='h-4 w-4' aria-hidden='true' />
      </button>
    </div>
  );
}
