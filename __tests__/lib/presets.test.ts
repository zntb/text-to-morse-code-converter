import {
  createPreset,
  isDuplicatePresetName,
  movePreset,
  PRESET_MAX_COUNT,
  renamePreset,
  sanitizeCustomPresets,
  validatePreset,
  validatePresetName,
} from '@/lib/presets';
import type { PresetMessage } from '@/lib/types';

const presets: PresetMessage[] = [
  { id: 'custom-1', name: 'First', text: 'HELLO' },
  { id: 'custom-2', name: 'Second', text: 'WORLD' },
  { id: 'custom-3', name: 'Third', text: '73' },
];

describe('isDuplicatePresetName', () => {
  it('matches names without case or extra spaces', () => {
    expect(isDuplicatePresetName(' cq ', ['CQ'])).toBe(true);
    expect(isDuplicatePresetName('First', ['first'])).toBe(true);
  });

  it('returns false for a new or empty name', () => {
    expect(isDuplicatePresetName('Unique', ['CQ', '73'])).toBe(false);
    expect(isDuplicatePresetName('   ', ['CQ'])).toBe(false);
  });
});

describe('validatePreset', () => {
  it('returns null for a valid unique preset', () => {
    expect(validatePreset('Mine', 'HELLO', ['CQ'])).toBeNull();
  });

  it('requires a name and a message', () => {
    expect(validatePreset('  ', 'HELLO', [])).toBe('Enter a preset name.');
    expect(validatePreset('Mine', '  ', [])).toBe('Enter a preset message.');
  });

  it('rejects a duplicate name', () => {
    expect(validatePreset('cq', 'HELLO', ['CQ'])).toBe(
      'A preset named "cq" already exists.',
    );
  });
});

describe('validatePresetName', () => {
  it('accepts a unique name and rejects a duplicate', () => {
    expect(validatePresetName('New Name', ['CQ'])).toBeNull();
    expect(validatePresetName('73', ['73'])).toBe(
      'A preset named "73" already exists.',
    );
    expect(validatePresetName(' ', [])).toBe('Enter a preset name.');
  });
});

describe('createPreset', () => {
  it('trims the name and text and uses a timestamp id by default', () => {
    const preset = createPreset('  Mine ', ' HELLO ');
    expect(preset.name).toBe('Mine');
    expect(preset.text).toBe('HELLO');
    expect(preset.id).toMatch(/^custom-\d+$/);
  });

  it('uses a given id', () => {
    expect(createPreset('Mine', 'HELLO', 'custom-9').id).toBe('custom-9');
  });
});

describe('renamePreset', () => {
  it('renames only the matching preset', () => {
    const next = renamePreset(presets, 'custom-2', ' Renamed ');
    expect(next.find(preset => preset.id === 'custom-2')?.name).toBe('Renamed');
    expect(next.find(preset => preset.id === 'custom-1')?.name).toBe('First');
  });

  it('returns the same array for an empty name or unknown id', () => {
    expect(renamePreset(presets, 'custom-1', '  ')).toBe(presets);
    expect(renamePreset(presets, 'missing', 'Name')).toEqual(presets);
  });
});

describe('movePreset', () => {
  it('moves a preset left and right', () => {
    const left = movePreset(presets, 'custom-2', -1);
    expect(left.map(preset => preset.id)).toEqual([
      'custom-2',
      'custom-1',
      'custom-3',
    ]);

    const right = movePreset(presets, 'custom-2', 1);
    expect(right.map(preset => preset.id)).toEqual([
      'custom-1',
      'custom-3',
      'custom-2',
    ]);
  });

  it('does not move past the ends or for an unknown id', () => {
    expect(movePreset(presets, 'custom-1', -1)).toBe(presets);
    expect(movePreset(presets, 'custom-3', 1)).toBe(presets);
    expect(movePreset(presets, 'missing', 1)).toBe(presets);
  });
});

describe('sanitizeCustomPresets', () => {
  it('returns an empty array for invalid data', () => {
    expect(sanitizeCustomPresets(null)).toEqual([]);
    expect(sanitizeCustomPresets('bad')).toEqual([]);
    expect(sanitizeCustomPresets({ name: 'X' })).toEqual([]);
  });

  it('drops invalid entries and trims valid ones', () => {
    const result = sanitizeCustomPresets([
      null,
      'text',
      { id: 'a', name: 5, text: 'HELLO' },
      { id: 'b', name: ' ', text: 'HELLO' },
      { id: 'c', name: 'Good', text: '  HELLO  ' },
      { id: 'd', name: 'x'.repeat(50), text: 'y'.repeat(300) },
    ]);

    expect(result).toHaveLength(2);
    expect(result[0]).toEqual({ id: 'c', name: 'Good', text: 'HELLO' });
    expect(result[1].name).toHaveLength(24);
    expect(result[1].text).toHaveLength(200);
  });

  it('limits the number of saved custom presets', () => {
    const many = Array.from({ length: PRESET_MAX_COUNT + 10 }, (_, i) => ({
      id: `custom-${i}`,
      name: `Preset ${i}`,
      text: 'HELLO',
    }));

    const result = sanitizeCustomPresets(many);

    expect(result).toHaveLength(PRESET_MAX_COUNT);
    expect(result[0].id).toBe('custom-0');
    expect(result[result.length - 1].id).toBe(`custom-${PRESET_MAX_COUNT - 1}`);
  });
});
