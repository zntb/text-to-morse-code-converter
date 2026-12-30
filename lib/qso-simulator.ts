import type { StationProfile } from '@/lib/station-profile';

/** Stages that need a reply from the user. */
export type QsoStage = 'answer-cq' | 'exchange' | 'sign-off';

export interface QsoStation {
  callsign: string;
  report: string;
  name: string;
  qth: string;
  rig: string;
}

export interface QsoOperator {
  callsign: string;
  name: string;
  qth: string;
  rig: string;
}

export interface QsoValidation {
  ok: boolean;
  hints: string[];
}

export const QSO_CALLSIGNS = [
  'K1ABC',
  'W2XYZ',
  'N3QRS',
  'W4TUV',
  'K5JKL',
  'N6MNO',
  'W7DEF',
  'K8GHI',
  'W9PQR',
  'KB1LMN',
  'KD2OPQ',
  'KE3RST',
  'KF4UVW',
  'KG5XYZ',
  'KI6ABC',
  'W1AW',
];

export const QSO_NAMES = [
  'Sam',
  'Alex',
  'Pat',
  'Jo',
  'Chris',
  'Dana',
  'Lee',
  'Kim',
  'Robin',
  'Terry',
];

export const QSO_QTHS = [
  'Boston MA',
  'Austin TX',
  'Denver CO',
  'Tampa FL',
  'Seattle WA',
  'Chicago IL',
  'Phoenix AZ',
  'Portland OR',
];

export const QSO_RIGS = [
  'IC-7300',
  'FT-891',
  'KX3',
  'TS-590',
  'IC-705',
  'FT-450',
  'Elad FDM-DUO',
  'Yaesu FT-818',
];

export const QSO_REPORTS = ['599', '579', '589', '569', '559'];

export const QSO_FALLBACK = {
  callsign: 'N0CALL',
  name: 'NAME',
  qth: 'QTH',
  rig: 'RIG',
} as const;

/** Pick one item at random using the given random function. */
export function pickRandom<T>(
  items: T[],
  random: () => number = Math.random,
): T {
  const index = Math.min(
    items.length - 1,
    Math.max(0, Math.floor(random() * items.length)),
  );
  return items[index];
}

/** Build a random station for one simulated contact. */
export function generateQsoStation(
  random: () => number = Math.random,
): QsoStation {
  return {
    callsign: pickRandom(QSO_CALLSIGNS, random),
    report: pickRandom(QSO_REPORTS, random),
    name: pickRandom(QSO_NAMES, random),
    qth: pickRandom(QSO_QTHS, random),
    rig: pickRandom(QSO_RIGS, random),
  };
}

/** Use the saved station profile, with clear fallback words for empty fields. */
export function getOperatorDetails(
  profile?: Partial<StationProfile> | null,
): QsoOperator {
  return {
    callsign:
      profile?.callsign?.trim().toUpperCase() || QSO_FALLBACK.callsign,
    name: profile?.name?.trim() || QSO_FALLBACK.name,
    qth: profile?.qth?.trim() || QSO_FALLBACK.qth,
    rig: profile?.rig?.trim() || QSO_FALLBACK.rig,
  };
}

export function getCqMessage(station: QsoStation): string {
  return `CQ CQ DE ${station.callsign} ${station.callsign} K`;
}

export function getReplyMessage(
  station: QsoStation,
  operator: QsoOperator,
): string {
  return `${operator.callsign} DE ${station.callsign} R UR RST ${station.report} ${station.report} NAME ${station.name} QTH ${station.qth} RIG ${station.rig} K`;
}

export function getSignOffMessage(
  station: QsoStation,
  operator: QsoOperator,
): string {
  return `${operator.callsign} DE ${station.callsign} TU 73 QSL DE ${station.callsign} <SK>`;
}

/** The message the other station sends at each stage. */
export function getStationMessage(
  stage: QsoStage,
  station: QsoStation,
  operator: QsoOperator,
): string {
  switch (stage) {
    case 'answer-cq':
      return getCqMessage(station);
    case 'exchange':
      return getReplyMessage(station, operator);
    case 'sign-off':
      return getSignOffMessage(station, operator);
  }
}

/** An example reply that the user can model their answer on. */
export function getModelAnswer(
  stage: QsoStage,
  station: QsoStation,
  operator: QsoOperator,
): string {
  switch (stage) {
    case 'answer-cq':
      return `${station.callsign} DE ${operator.callsign} K`;
    case 'exchange':
      return `${station.callsign} DE ${operator.callsign} UR RST ${station.report} ${station.report} NAME ${operator.name} QTH ${operator.qth} RIG ${operator.rig} K`;
    case 'sign-off':
      return `73 DE ${operator.callsign} <SK>`;
  }
}

/**
 * Check a reply for the parts the contact needs.
 * Returns specific hints for each missing part so the user can fix it.
 */
export function validateQsoAnswer(
  stage: QsoStage,
  answer: string,
  station: QsoStation,
  operator: QsoOperator,
): QsoValidation {
  const text = answer.trim().toUpperCase();
  const hints: string[] = [];

  if (!text) {
    return { ok: false, hints: ['Type your reply first.'] };
  }

  const hasText = (value: string) =>
    text.includes(value.trim().toUpperCase());
  const hasK = /\bK\b/.test(text);

  if (stage === 'answer-cq') {
    if (!hasText(station.callsign)) {
      hints.push(`Include the station callsign (${station.callsign}).`);
    }
    if (!hasText(operator.callsign)) {
      hints.push(`Include your callsign (${operator.callsign}).`);
    }
    if (!hasK) {
      hints.push('End with K so the other station knows you are done.');
    }
    return { ok: hints.length === 0, hints };
  }

  if (stage === 'exchange') {
    if (!hasText(station.callsign)) {
      hints.push(`Call the station (${station.callsign}).`);
    }
    if (!/\b5(?:\d{2}|NN)\b/.test(text)) {
      hints.push(`Send a signal report such as ${station.report} or 599.`);
    }
    if (!hasText(operator.name)) {
      hints.push(`Add your name (${operator.name}).`);
    }
    if (!hasText(operator.qth)) {
      hints.push(`Add your QTH (${operator.qth}).`);
    }
    if (!hasText(operator.rig)) {
      hints.push(`Add your rig (${operator.rig}).`);
    }
    if (!hasK) {
      hints.push('End with K to pass the contact back.');
    }
    return { ok: hints.length === 0, hints };
  }

  // Sign-off
  if (!/\b73\b/.test(text)) {
    hints.push('Include 73 (best regards).');
  }
  if (!/\bSK\b/.test(text)) {
    hints.push('End with <SK> (end of contact).');
  }
  if (!hasText(operator.callsign)) {
    hints.push(`Sign with your callsign (${operator.callsign}).`);
  }
  return { ok: hints.length === 0, hints };
}
