import {
  applyStationProfile,
  DEFAULT_STATION_PROFILE,
  normalizeStationProfile,
  STATION_PROFILE_FIELDS,
} from '@/lib/station-profile';

describe('STATION_PROFILE_FIELDS', () => {
  it('includes all station details', () => {
    expect(STATION_PROFILE_FIELDS.map(field => field.key)).toEqual([
      'callsign',
      'name',
      'qth',
      'rig',
      'antenna',
      'power',
    ]);
  });
});

describe('normalizeStationProfile', () => {
  it('returns the default profile for invalid input', () => {
    expect(normalizeStationProfile(null)).toEqual(DEFAULT_STATION_PROFILE);
    expect(normalizeStationProfile('bad')).toEqual(DEFAULT_STATION_PROFILE);
    expect(normalizeStationProfile([])).toEqual(DEFAULT_STATION_PROFILE);
  });

  it('keeps valid string fields and fills missing fields', () => {
    expect(normalizeStationProfile({ callsign: 'K1ABC', name: 'Sam' })).toEqual(
      {
        ...DEFAULT_STATION_PROFILE,
        callsign: 'K1ABC',
        name: 'Sam',
      },
    );
  });

  it('ignores non-string values and cuts long values', () => {
    const profile = normalizeStationProfile({
      callsign: 123,
      qth: 'x'.repeat(100),
    });
    expect(profile.callsign).toBe('');
    expect(profile.qth).toHaveLength(60);
  });
});

describe('applyStationProfile', () => {
  const profile = {
    callsign: 'k1abc',
    name: 'Sam',
    qth: 'Boston FN42',
    rig: 'IC-7300',
    antenna: 'Dipole',
    power: '100 W',
  };

  it('fills all placeholders', () => {
    expect(
      applyStationProfile(
        'CQ DE {CALL} NAME {NAME} QTH {QTH} RIG {RIG} ANT {ANT} PWR {PWR}',
        profile,
      ),
    ).toBe('CQ DE K1ABC NAME Sam QTH Boston FN42 RIG IC-7300 ANT Dipole PWR 100 W');
  });

  it('uses fallback words when fields are empty', () => {
    expect(applyStationProfile('DE {CALL}', DEFAULT_STATION_PROFILE)).toBe(
      'DE N0CALL',
    );
    expect(
      applyStationProfile('NAME {NAME} QTH {QTH}', DEFAULT_STATION_PROFILE),
    ).toBe('NAME NAME QTH QTH');
  });

  it('leaves unknown placeholders unchanged', () => {
    expect(applyStationProfile('DE {CALL} {OTHER}', profile)).toBe(
      'DE K1ABC {OTHER}',
    );
  });
});
