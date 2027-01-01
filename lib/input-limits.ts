/**
 * Input limits that keep very long input from slowing the page or freezing it.
 * Text-to-Morse input is limited to 500 characters. Morse input is limited to
 * 2000 characters because a decoded audio file can be longer.
 */
export const TEXT_INPUT_MAX_LENGTH = 500;
export const MORSE_INPUT_MAX_LENGTH = 2000;

export interface ClampInputResult {
  /** The text after the limit is applied. */
  text: string;
  /** True when some characters were removed. */
  truncated: boolean;
  /** Number of removed characters. */
  removed: number;
}

/** Cut text to a maximum length and report if anything was removed. */
export function clampInputLength(
  text: string,
  maxLength: number,
): ClampInputResult {
  const limit = Number.isFinite(maxLength)
    ? Math.max(0, Math.floor(maxLength))
    : 0;
  if (text.length <= limit) {
    return { text, truncated: false, removed: 0 };
  }
  return {
    text: text.slice(0, limit),
    truncated: true,
    removed: text.length - limit,
  };
}

/** Cut text-to-morse input to TEXT_INPUT_MAX_LENGTH. */
export function clampTextInput(text: string): ClampInputResult {
  return clampInputLength(text, TEXT_INPUT_MAX_LENGTH);
}

/** Cut morse-to-text input to MORSE_INPUT_MAX_LENGTH. */
export function clampMorseInput(text: string): ClampInputResult {
  return clampInputLength(text, MORSE_INPUT_MAX_LENGTH);
}

/** Clear message shown when input reaches the length limit. */
export function getInputLimitMessage(
  maxLength: number,
  label = 'Input',
): string {
  return `${label} is limited to ${maxLength} characters. Extra characters are removed.`;
}
