'use client';

import { useRef } from 'react';
import { Download, Upload } from 'lucide-react';
import { Button } from '@/components/ui/button';

interface ShareSettingsSectionProps {
  onExport: () => void;
  onImport: (file: File) => void | Promise<void>;
  isBottomSheet?: boolean;
}

export default function ShareSettingsSection({
  onExport,
  onImport,
  isBottomSheet = false,
}: ShareSettingsSectionProps) {
  const importInputRef = useRef<HTMLInputElement | null>(null);

  return (
    <div className='space-y-3 rounded-lg border p-4'>
      <div className='space-y-1'>
        <h3 className='text-sm font-medium'>Share Presets &amp; Settings</h3>
        <p className='text-xs text-muted-foreground'>
          Export your custom presets, station profile, and settings to a JSON
          file. Import the file on another device to restore them.
        </p>
      </div>

      <input
        ref={importInputRef}
        type='file'
        accept='.json,application/json'
        aria-label='Import settings JSON file'
        className='hidden'
        onChange={event => {
          const file = event.target.files?.[0];
          if (file) void onImport(file);
          event.target.value = '';
        }}
      />

      <div
        className={
          isBottomSheet
            ? 'grid grid-cols-2 gap-3'
            : 'flex flex-wrap gap-2'
        }
      >
        <Button
          type='button'
          variant='outline'
          size={isBottomSheet ? 'lg' : 'sm'}
          className='gap-2'
          onClick={onExport}
        >
          <Download className='h-4 w-4' />
          Export JSON
        </Button>
        <Button
          type='button'
          variant='outline'
          size={isBottomSheet ? 'lg' : 'sm'}
          className='gap-2'
          onClick={() => importInputRef.current?.click()}
        >
          <Upload className='h-4 w-4' />
          Import JSON
        </Button>
      </div>
    </div>
  );
}
