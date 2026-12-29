export interface StationProfile {
  callsign: string;
  name: string;
  qth: string;
  rig: string;
  antenna: string;
  power: string;
}

export interface StationProfileField {
  key: keyof StationProfile;
  label: string;
  placeholder: string;
  maxLength: number;
}

/** Fields shown in the station profile form. */
export const STATION_PROFILE_FIELDS: StationProfileField[] = [
  { key: 'callsign', label: 'Callsign', placeholder: 'N0CALL', maxLength: 16 },
  { key: 'name', label: 'Name', placeholder: 'Your name', maxLength: 40 },
  { key: 'qth', label: 'QTH (location)', placeholder: 'City / grid', maxLength: 60 },
  { key: 'rig', label: 'Rig', placeholder: 'Radio model', maxLength: 60 },
  {
    key: 'antenna',
    label: 'Antenna',
    placeholder: 'Dipole, vertical, ...',
    maxLength: 60,
  },
  { key: 'power', label: 'Power', placeholder: '100 W', maxLength: 20 },
];

export const DEFAULT_STATION_PROFILE: StationProfile = {
  callsign: '',
  name: '',
  qth: '',
  rig: '',
  antenna: '',
  power: '',
};

/** Words used when a placeholder has no saved value yet. */
const FALLBACK_VALUES: Record<'CALL' | 'NAME' | 'QTH' | 'RIG' | 'ANT' | 'PWR', string> =
  {
    CALL: 'N0CALL',
    NAME: 'NAME',
    QTH: 'QTH',
    RIG: 'RIG',
    ANT: 'ANT',
    PWR: 'PWR',
  };

/**
 * Return a valid station profile.
 * Unknown or non-string values fall back to the default. Long values are cut to the field limit.
 */
export function normalizeStationProfile(value: unknown): StationProfile {
  const source =
    typeof value === 'object' && value !== null
      ? (value as Record<string, unknown>)
      : {};
  const profile = { ...DEFAULT_STATION_PROFILE };

  for (const field of STATION_PROFILE_FIELDS) {
    const raw = source[field.key];
    if (typeof raw === 'string') {
      profile[field.key] = raw.slice(0, field.maxLength);
    }
  }

  return profile;
}

/**
 * Fill preset placeholders ({CALL}, {NAME}, {QTH}, {RIG}, {ANT}, {PWR})
 * with values from the station profile.
 */
export function applyStationProfile(
  text: string,
  profileValue: unknown,
): string {
  const profile = normalizeStationProfile(profileValue);

  return text.replace(
    /\{(CALL|NAME|QTH|RIG|ANT|PWR)\}/g,
    (_match, token: keyof typeof FALLBACK_VALUES) => {
      let value = '';
      switch (token) {
        case 'CALL':
          value = profile.callsign.trim().toUpperCase();
          break;
        case 'NAME':
          value = profile.name.trim();
          break;
        case 'QTH':
          value = profile.qth.trim();
          break;
        case 'RIG':
          value = profile.rig.trim();
          break;
        case 'ANT':
          value = profile.antenna.trim();
          break;
        case 'PWR':
          value = profile.power.trim();
          break;
      }
      return value || FALLBACK_VALUES[token];
    },
  );
}
