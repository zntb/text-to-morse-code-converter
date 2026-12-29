'use client';

import { useEffect } from 'react';

/** Shown when the app stops with an unexpected error. */
export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error('App error:', error);
  }, [error]);

  return (
    <div className='flex min-h-screen flex-col items-center justify-center gap-4 p-6 text-center'>
      <h1 className='text-2xl font-semibold'>Something went wrong</h1>
      <p className='max-w-md text-sm text-muted-foreground'>
        The converter stopped with an error. Your saved presets and history are
        not changed.
      </p>
      <button
        type='button'
        onClick={reset}
        className='rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground'
      >
        Try again
      </button>
    </div>
  );
}
