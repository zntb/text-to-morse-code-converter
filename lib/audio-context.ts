/**
 * AudioContext manager.
 *
 * Browsers limit how many AudioContext objects a page can open. Playback
 * components share one context through useAudioContext. Microphone and file
 * decoding use a temporary context that closes when the work ends.
 */

type AudioContextConstructor = typeof AudioContext;

let sharedContext: AudioContext | null = null;
let sharedUsers = 0;
const closedContexts = new WeakSet<AudioContext>();

/** Return the browser AudioContext constructor, including the webkit fallback. */
export function getAudioContextConstructor(): AudioContextConstructor | null {
  if (typeof window === 'undefined') return null;
  const audioWindow = window as unknown as {
    AudioContext?: AudioContextConstructor;
    webkitAudioContext?: AudioContextConstructor;
  };
  return audioWindow.AudioContext ?? audioWindow.webkitAudioContext ?? null;
}

/** Return the shared AudioContext, creating it on first use. */
export function acquireSharedAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;

  if (sharedContext && sharedContext.state === 'closed') {
    sharedContext = null;
  }

  if (!sharedContext) {
    const AudioContextClass = getAudioContextConstructor();
    if (!AudioContextClass) return null;
    try {
      sharedContext = new AudioContextClass();
    } catch (error) {
      console.error('Failed to initialize AudioContext:', error);
      sharedContext = null;
    }
  }

  return sharedContext;
}

/** Count one component that uses the shared AudioContext. */
export function retainSharedAudioContext(): void {
  sharedUsers += 1;
}

/** Release one component. Close the shared context when no users remain. */
export function releaseSharedAudioContext(): void {
  sharedUsers = Math.max(0, sharedUsers - 1);
  if (sharedUsers === 0) {
    closeAudioContext(sharedContext);
    sharedContext = null;
  }
}

/** Close an AudioContext safely. Ignores an already closed or missing context. */
export function closeAudioContext(
  context: AudioContext | null | undefined,
): void {
  if (!context || context.state === 'closed' || closedContexts.has(context)) {
    return;
  }
  closedContexts.add(context);
  try {
    const result = context.close() as Promise<void> | undefined;
    if (result && typeof result.catch === 'function') {
      result.catch(() => {});
    }
  } catch {
    // Ignore close errors on an already closed context.
  }
}

/** Create a temporary AudioContext. The caller must close it. */
export function createTemporaryAudioContext(): AudioContext | null {
  const AudioContextClass = getAudioContextConstructor();
  if (!AudioContextClass) return null;
  try {
    return new AudioContextClass();
  } catch (error) {
    console.error('Failed to initialize AudioContext:', error);
    return null;
  }
}

/** Reset the shared state. Used by tests. */
export function resetSharedAudioContext(): void {
  closeAudioContext(sharedContext);
  sharedContext = null;
  sharedUsers = 0;
}
