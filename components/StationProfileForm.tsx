'use client';

import { X } from 'lucide-react';
import {
  STATION_PROFILE_FIELDS,
  type StationProfile,
} from '@/lib/station-profile';

interface StationProfileFormProps {
  profile: StationProfile;
  onChange: (field: keyof StationProfile, value: string) => void;
}

/** Collapsible form for station details used by QSO presets. */
export default function StationProfileForm({
  profile,
  onChange,
}: StationProfileFormProps) {
  const summary = profile.callsign.trim().toUpperCase() || 'Not set';

  return (
    <details className='rounded-md border bg-muted/20 p-3'>
      <summary className='cursor-pointer text-sm font-medium'>
        Station profile:{' '}
        <span className='font-mono font-normal'>{summary}</span>
      </summary>
      <p className='mt-2 text-xs text-muted-foreground'>
        Saved on this device. QSO presets fill in {'{CALL}'}, {'{NAME}'},{' '}
        {'{QTH}'}, {'{RIG}'}, {'{ANT}'}, and {'{PWR}'}.
      </p>
      <div className='mt-3 grid gap-3 sm:grid-cols-2'>
        {STATION_PROFILE_FIELDS.map(field => (
          <div key={field.key} className='flex flex-col gap-1'>
            <label
              htmlFor={`station-${field.key}`}
              className='text-xs font-medium text-muted-foreground'
            >
              {field.label}
            </label>
            <div className='relative'>
              <input
                id={`station-${field.key}`}
                type='text'
                value={profile[field.key]}
                placeholder={field.placeholder}
                maxLength={field.maxLength}
                onChange={e =>
                  onChange(
                    field.key,
                    field.key === 'callsign'
                      ? e.target.value.toUpperCase()
                      : e.target.value,
                  )
                }
                className='h-8 w-full rounded-md border border-input bg-background px-2 pr-8 text-sm'
              />
              {profile[field.key] && (
                <button
                  type='button'
                  aria-label={`Clear ${field.label}`}
                  title={`Clear ${field.label}`}
                  onClick={() => onChange(field.key, '')}
                  className='absolute right-1 top-1 rounded-sm p-1 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground'
                >
                  <X className='h-3.5 w-3.5' />
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
    </details>
  );
}
