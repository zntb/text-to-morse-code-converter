import type { PresetMessage } from '@/lib/types';

export const PRESET_NAME_MAX_LENGTH = 24;
export const PRESET_TEXT_MAX_LENGTH = 200;
export const PRESET_MAX_COUNT = 50;

/**
 * Return true when a preset name matches an existing name.
 * Names are compared without case or extra spaces.
 */
export function isDuplicatePresetName(
  name: string,
  existingNames: Iterable<string>,
): boolean {
  const key = name.trim().toLowerCase();
  if (!key) return false;

  for (const existing of existingNames) {
    if (existing.trim().toLowerCase() === key) return true;
  }
  return false;
}

/** Return an error message for a new preset, or null when it is valid. */
export function validatePreset(
  name: string,
  text: string,
  existingNames: Iterable<string>,
): string | null {
  if (!name.trim()) return 'Enter a preset name.';
  if (!text.trim()) return 'Enter a preset message.';

  const duplicateError = validatePresetName(name, existingNames);
  if (duplicateError) return duplicateError;

  return null;
}

/** Return an error message for a preset name, or null when it is valid. */
export function validatePresetName(
  name: string,
  existingNames: Iterable<string>,
): string | null {
  const trimmedName = name.trim();
  if (!trimmedName) return 'Enter a preset name.';
  if (isDuplicatePresetName(trimmedName, existingNames)) {
    return `A preset named "${trimmedName}" already exists.`;
  }
  return null;
}

/** Create a custom preset from the given name and text. */
export function createPreset(
  name: string,
  text: string,
  id: string = `custom-${Date.now()}`,
): PresetMessage {
  return {
    id,
    name: name.trim(),
    text: text.trim(),
  };
}

/** Rename one custom preset and return a new array. */
export function renamePreset(
  presets: PresetMessage[],
  id: string,
  name: string,
): PresetMessage[] {
  const trimmedName = name.trim();
  if (!trimmedName) return presets;

  return presets.map(preset =>
    preset.id === id ? { ...preset, name: trimmedName } : preset,
  );
}

/**
 * Move a custom preset by one position.
 * Use -1 to move left and 1 to move right.
 */
export function movePreset(
  presets: PresetMessage[],
  id: string,
  direction: -1 | 1,
): PresetMessage[] {
  const index = presets.findIndex(preset => preset.id === id);
  if (index === -1) return presets;

  const target = index + direction;
  if (target < 0 || target >= presets.length) return presets;

  const next = [...presets];
  const [item] = next.splice(index, 1);
  next.splice(target, 0, item);
  return next;
}

/** Keep only valid custom presets from stored data. */
export function sanitizeCustomPresets(value: unknown): PresetMessage[] {
  if (!Array.isArray(value)) return [];

  const presets: PresetMessage[] = [];
  for (const item of value) {
    if (presets.length >= PRESET_MAX_COUNT) break;
    if (typeof item !== 'object' || item === null) continue;

    const { id, name, text } = item as Record<string, unknown>;
    if (
      typeof id !== 'string' ||
      typeof name !== 'string' ||
      typeof text !== 'string'
    ) {
      continue;
    }

    const trimmedName = name.trim().slice(0, PRESET_NAME_MAX_LENGTH);
    const trimmedText = text.trim().slice(0, PRESET_TEXT_MAX_LENGTH);
    if (!id.trim() || !trimmedName || !trimmedText) continue;

    presets.push({ id, name: trimmedName, text: trimmedText });
  }

  return presets;
}
