'use client';

import { useState } from 'react';
import { ArrowLeft, ArrowRight, Pencil, Plus, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { PresetMessage } from '@/lib/types';
import {
  isDuplicatePresetName,
  PRESET_MAX_COUNT,
  validatePreset,
  validatePresetName,
} from '@/lib/presets';

interface PresetButtonsProps {
  customPresets: PresetMessage[];
  showPresetInput: boolean;
  newPresetName: string;
  newPresetText: string;
  onApplyPreset: (text: string) => void;
  onDeletePreset: (id: string) => void;
  onRenamePreset: (id: string, name: string) => void;
  onMovePreset: (id: string, direction: -1 | 1) => void;
  onShowPresetInput: (show: boolean) => void;
  onNewPresetNameChange: (name: string) => void;
  onNewPresetTextChange: (text: string) => void;
  onSavePreset: (name: string, text: string) => void;
}

// Built-in preset messages. Profile placeholders such as {CALL} and {QTH}
// are filled from the saved station profile when the preset is applied.
export const BUILT_IN_PRESETS: PresetMessage[] = [
  { id: 'sos', name: 'SOS', text: 'SOS' },
  { id: 'mayday', name: 'MAYDAY', text: 'MAYDAY' },
  { id: 'cq', name: 'CQ', text: 'CQ CQ DE {CALL} {CALL} K' },
  { id: 'cq-test', name: 'CQ TEST', text: 'CQ TEST {CALL} {CALL} C' },
  { id: 'qrz', name: 'QRZ?', text: 'QRZ? DE {CALL} K' },
  { id: 'rst', name: 'RST 599', text: 'UR RST 599 599' },
  {
    id: 'qso',
    name: 'QSO',
    text: 'UR RST 599 599 NAME {NAME} QTH {QTH} K',
  },
  { id: 'nameqth', name: 'NAME/QTH', text: 'NAME {NAME} QTH {QTH}' },
  {
    id: 'station',
    name: 'RIG/ANT/PWR',
    text: 'RIG {RIG} ANT {ANT} PWR {PWR}',
  },
  { id: 'tu73', name: 'TU 73', text: 'TU 73 DE {CALL} <SK>' },
  { id: 'qsl73', name: 'QSL 73', text: 'QSL 73 DE {CALL} <SK>' },
  { id: '73', name: '73', text: '73' },
  { id: '88', name: '88', text: '88' },
];

export default function PresetButtons({
  customPresets,
  showPresetInput,
  newPresetName,
  newPresetText,
  onApplyPreset,
  onDeletePreset,
  onRenamePreset,
  onMovePreset,
  onShowPresetInput,
  onNewPresetNameChange,
  onNewPresetTextChange,
  onSavePreset,
}: PresetButtonsProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState('');
  const [renameError, setRenameError] = useState<string | null>(null);
  const [newPresetError, setNewPresetError] = useState<string | null>(null);

  const builtInNames = BUILT_IN_PRESETS.map(preset => preset.name);
  const allNames = [
    ...builtInNames,
    ...customPresets.map(preset => preset.name),
  ];
  const duplicateNewName =
    newPresetName.trim() !== '' &&
    isDuplicatePresetName(newPresetName, allNames);
  const saveDisabled =
    !newPresetName.trim() || !newPresetText.trim() || duplicateNewName;

  const handleSavePreset = () => {
    if (customPresets.length >= PRESET_MAX_COUNT) {
      setNewPresetError(
        `You can save up to ${PRESET_MAX_COUNT} custom presets. Delete one first.`,
      );
      return;
    }
    const error = validatePreset(newPresetName, newPresetText, allNames);
    if (error) {
      setNewPresetError(error);
      return;
    }
    setNewPresetError(null);
    onSavePreset(newPresetName.trim(), newPresetText.trim());
  };

  const startRename = (preset: PresetMessage) => {
    setEditingId(preset.id);
    setEditingName(preset.name);
    setRenameError(null);
  };

  const cancelRename = () => {
    setEditingId(null);
    setEditingName('');
    setRenameError(null);
  };

  const handleRenamePreset = (id: string) => {
    const otherNames = [
      ...builtInNames,
      ...customPresets
        .filter(preset => preset.id !== id)
        .map(preset => preset.name),
    ];
    const error = validatePresetName(editingName, otherNames);
    if (error) {
      setRenameError(error);
      return;
    }
    onRenamePreset(id, editingName.trim());
    cancelRename();
  };

  return (
    <div className='space-y-3'>
      <div className='flex items-center gap-2 text-xs text-muted-foreground'>
        <span>Quick Presets:</span>
      </div>
      <div className='flex flex-wrap gap-2'>
        {/* Built-in Presets */}
        {BUILT_IN_PRESETS.map(preset => (
          <Button
            key={preset.id}
            variant='outline'
            size='sm'
            onClick={() => onApplyPreset(preset.text)}
            className='text-xs'
          >
            {preset.name}
          </Button>
        ))}
        {/* Custom Presets */}
        {customPresets.map((preset, index) => (
          <div key={preset.id} className='flex items-center gap-1'>
            {editingId === preset.id ? (
              <div className='flex flex-wrap items-center gap-1'>
                <div className='relative'>
                  <input
                    type='text'
                    aria-label={`New name for ${preset.name}`}
                    placeholder='Name'
                    value={editingName}
                    onChange={e => {
                      setEditingName(e.target.value);
                      setRenameError(null);
                    }}
                    className='h-8 w-24 rounded-md border border-input bg-background px-2 pr-7 text-xs'
                  />
                  {editingName && (
                    <button
                      type='button'
                      aria-label='Clear preset name'
                      title='Clear name'
                      onClick={() => {
                        setEditingName('');
                        setRenameError(null);
                      }}
                      className='absolute right-1 top-1.5 rounded-sm p-0.5 text-muted-foreground hover:bg-muted hover:text-foreground'
                    >
                      <X className='h-3 w-3' />
                    </button>
                  )}
                </div>
                <Button
                  size='sm'
                  onClick={() => handleRenamePreset(preset.id)}
                  disabled={!editingName.trim()}
                  className='h-8'
                >
                  Save
                </Button>
                <Button
                  variant='ghost'
                  size='sm'
                  onClick={cancelRename}
                  className='h-8'
                >
                  Cancel
                </Button>
                {renameError && (
                  <p role='alert' className='text-xs text-destructive'>
                    {renameError}
                  </p>
                )}
              </div>
            ) : (
              <>
                <Button
                  variant='outline'
                  size='sm'
                  onClick={() => onApplyPreset(preset.text)}
                  className='text-xs'
                >
                  {preset.name}
                </Button>
                <Button
                  variant='ghost'
                  size='sm'
                  aria-label={`Move ${preset.name} left`}
                  title='Move left'
                  onClick={() => onMovePreset(preset.id, -1)}
                  disabled={index === 0}
                  className='h-6 w-6 p-0'
                >
                  <ArrowLeft className='h-3.5 w-3.5' />
                </Button>
                <Button
                  variant='ghost'
                  size='sm'
                  aria-label={`Move ${preset.name} right`}
                  title='Move right'
                  onClick={() => onMovePreset(preset.id, 1)}
                  disabled={index === customPresets.length - 1}
                  className='h-6 w-6 p-0'
                >
                  <ArrowRight className='h-3.5 w-3.5' />
                </Button>
                <Button
                  variant='ghost'
                  size='sm'
                  aria-label={`Rename ${preset.name}`}
                  title='Rename preset'
                  onClick={() => startRename(preset)}
                  className='h-6 w-6 p-0'
                >
                  <Pencil className='h-3.5 w-3.5' />
                </Button>
                <Button
                  variant='ghost'
                  size='sm'
                  aria-label={`Delete ${preset.name}`}
                  title='Delete preset'
                  onClick={() => onDeletePreset(preset.id)}
                  className='h-6 w-6 p-0 text-destructive hover:text-destructive'
                >
                  <X className='h-3.5 w-3.5' />
                </Button>
              </>
            )}
          </div>
        ))}
        {/* Add Custom Preset Button */}
        {showPresetInput ? (
          <div className='flex flex-wrap items-center gap-1'>
            <div className='relative'>
              <input
                type='text'
                placeholder='Name'
                aria-label='New preset name'
                value={newPresetName}
                onChange={e => {
                  onNewPresetNameChange(e.target.value);
                  setNewPresetError(null);
                }}
                className='h-8 w-20 rounded-md border border-input bg-background px-2 pr-7 text-xs'
              />
              {newPresetName && (
                <button
                  type='button'
                  aria-label='Clear new preset name'
                  title='Clear name'
                  onClick={() => {
                    onNewPresetNameChange('');
                    setNewPresetError(null);
                  }}
                  className='absolute right-1 top-1.5 rounded-sm p-0.5 text-muted-foreground hover:bg-muted hover:text-foreground'
                >
                  <X className='h-3 w-3' />
                </button>
              )}
            </div>
            <div className='relative'>
              <input
                type='text'
                placeholder='Message'
                aria-label='New preset message'
                value={newPresetText}
                onChange={e => {
                  onNewPresetTextChange(e.target.value);
                  setNewPresetError(null);
                }}
                className='h-8 w-24 rounded-md border border-input bg-background px-2 pr-7 text-xs'
              />
              {newPresetText && (
                <button
                  type='button'
                  aria-label='Clear new preset message'
                  title='Clear message'
                  onClick={() => {
                    onNewPresetTextChange('');
                    setNewPresetError(null);
                  }}
                  className='absolute right-1 top-1.5 rounded-sm p-0.5 text-muted-foreground hover:bg-muted hover:text-foreground'
                >
                  <X className='h-3 w-3' />
                </button>
              )}
            </div>
            <Button
              size='sm'
              onClick={handleSavePreset}
              disabled={saveDisabled}
              className='h-8'
            >
              Save
            </Button>
            <Button
              variant='ghost'
              size='sm'
              onClick={() => {
                setNewPresetError(null);
                onShowPresetInput(false);
                onNewPresetNameChange('');
                onNewPresetTextChange('');
              }}
              className='h-8'
            >
              Cancel
            </Button>
            {(newPresetError || duplicateNewName) && (
              <p role='alert' className='text-xs text-destructive'>
                {newPresetError ??
                  `A preset named "${newPresetName.trim()}" already exists.`}
              </p>
            )}
          </div>
        ) : (
          <Button
            variant='secondary'
            size='sm'
            onClick={() => {
              setNewPresetError(null);
              onShowPresetInput(true);
            }}
            className='text-xs'
          >
            <Plus className='mr-1 h-3.5 w-3.5' />
            Add Custom
          </Button>
        )}
      </div>
    </div>
  );
}
