import {
  generateQsoStation,
  getCqMessage,
  getModelAnswer,
  getOperatorDetails,
  getReplyMessage,
  getSignOffMessage,
  getStationMessage,
  pickRandom,
  QSO_CALLSIGNS,
  QSO_FALLBACK,
  QSO_NAMES,
  QSO_QTHS,
  QSO_REPORTS,
  QSO_RIGS,
  validateQsoAnswer,
  type QsoOperator,
  type QsoStation,
} from '@/lib/qso-simulator';

const station: QsoStation = {
  callsign: 'K1ABC',
  report: '579',
  name: 'Sam',
  qth: 'Boston MA',
  rig: 'IC-7300',
};

const operator: QsoOperator = {
  callsign: 'W1AW',
  name: 'Alex',
  qth: 'Austin TX',
  rig: 'KX3',
};

describe('pickRandom', () => {
  it('uses the random value and stays inside the list', () => {
    expect(pickRandom(['a', 'b', 'c'], () => 0)).toBe('a');
    expect(pickRandom(['a', 'b', 'c'], () => 0.5)).toBe('b');
    expect(pickRandom(['a', 'b', 'c'], () => 1)).toBe('c');
    expect(pickRandom(['a', 'b', 'c'], () => 5)).toBe('c');
    expect(pickRandom(['a', 'b', 'c'], () => -1)).toBe('a');
  });
});

describe('generateQsoStation', () => {
  it('picks one value from each list', () => {
    const session = generateQsoStation(() => 0);
    expect(session.callsign).toBe(QSO_CALLSIGNS[0]);
    expect(session.report).toBe(QSO_REPORTS[0]);
    expect(session.name).toBe(QSO_NAMES[0]);
    expect(session.qth).toBe(QSO_QTHS[0]);
    expect(session.rig).toBe(QSO_RIGS[0]);
  });

  it('picks the last items for a random value near 1', () => {
    const session = generateQsoStation(() => 0.999999);
    expect(session.callsign).toBe(QSO_CALLSIGNS[QSO_CALLSIGNS.length - 1]);
    expect(session.name).toBe(QSO_NAMES[QSO_NAMES.length - 1]);
    expect(session.qth).toBe(QSO_QTHS[QSO_QTHS.length - 1]);
    expect(session.rig).toBe(QSO_RIGS[QSO_RIGS.length - 1]);
  });
});

describe('getOperatorDetails', () => {
  it('uses fallback words when the profile is missing or empty', () => {
    expect(getOperatorDetails()).toEqual(QSO_FALLBACK);
    expect(getOperatorDetails({})).toEqual(QSO_FALLBACK);
    expect(getOperatorDetails({ callsign: '  ' })).toEqual(QSO_FALLBACK);
  });

  it('trims fields and upper-cases the callsign', () => {
    expect(
      getOperatorDetails({
        callsign: ' w1aw ',
        name: ' Alex ',
        qth: ' Austin TX ',
        rig: ' KX3 ',
      }),
    ).toEqual({
      callsign: 'W1AW',
      name: 'Alex',
      qth: 'Austin TX',
      rig: 'KX3',
    });
  });
});

describe('QSO messages', () => {
  it('builds the CQ call, reply, and sign-off', () => {
    expect(getCqMessage(station)).toBe('CQ CQ DE K1ABC K1ABC K');
    expect(getReplyMessage(station, operator)).toBe(
      'W1AW DE K1ABC R UR RST 579 579 NAME Sam QTH Boston MA RIG IC-7300 K',
    );
    expect(getSignOffMessage(station, operator)).toBe(
      'W1AW DE K1ABC TU 73 QSL DE K1ABC <SK>',
    );
  });

  it('returns the message for a stage', () => {
    expect(getStationMessage('answer-cq', station, operator)).toBe(
      getCqMessage(station),
    );
    expect(getStationMessage('exchange', station, operator)).toBe(
      getReplyMessage(station, operator),
    );
    expect(getStationMessage('sign-off', station, operator)).toBe(
      getSignOffMessage(station, operator),
    );
  });

  it('provides model answers for each stage', () => {
    expect(getModelAnswer('answer-cq', station, operator)).toBe(
      'K1ABC DE W1AW K',
    );
    expect(getModelAnswer('exchange', station, operator)).toBe(
      'K1ABC DE W1AW UR RST 579 579 NAME Alex QTH Austin TX RIG KX3 K',
    );
    expect(getModelAnswer('sign-off', station, operator)).toBe(
      '73 DE W1AW <SK>',
    );
  });
});

describe('validateQsoAnswer', () => {
  it('asks for a reply when the answer is empty', () => {
    expect(validateQsoAnswer('answer-cq', '   ', station, operator)).toEqual({
      ok: false,
      hints: ['Type your reply first.'],
    });
  });

  it('accepts a valid answer for each stage without case sensitivity', () => {
    const cq = validateQsoAnswer(
      'answer-cq',
      'k1abc de w1aw k',
      station,
      operator,
    );
    expect(cq).toEqual({ ok: true, hints: [] });

    const exchange = validateQsoAnswer(
      'exchange',
      getModelAnswer('exchange', station, operator),
      station,
      operator,
    );
    expect(exchange).toEqual({ ok: true, hints: [] });

    const signOff = validateQsoAnswer(
      'sign-off',
      getModelAnswer('sign-off', station, operator),
      station,
      operator,
    );
    expect(signOff).toEqual({ ok: true, hints: [] });
  });

  it('accepts 5NN as a signal report', () => {
    const result = validateQsoAnswer(
      'exchange',
      'K1ABC DE W1AW UR RST 5NN 5NN NAME Alex QTH Austin TX RIG KX3 K',
      station,
      operator,
    );
    expect(result.ok).toBe(true);
  });

  it('gives hints for every missing part in the CQ answer', () => {
    const result = validateQsoAnswer('answer-cq', 'TEST', station, operator);
    expect(result.ok).toBe(false);
    expect(result.hints).toEqual([
      'Include the station callsign (K1ABC).',
      'Include your callsign (W1AW).',
      'End with K so the other station knows you are done.',
    ]);
  });

  it('gives hints for missing exchange details', () => {
    const result = validateQsoAnswer('exchange', 'K1ABC RST 599', station, operator);
    expect(result.ok).toBe(false);
    expect(result.hints).toEqual([
      'Add your name (Alex).',
      'Add your QTH (Austin TX).',
      'Add your rig (KX3).',
      'End with K to pass the contact back.',
    ]);
  });

  it('asks for a signal report when none is present', () => {
    const result = validateQsoAnswer(
      'exchange',
      'NAME Alex QTH Austin TX RIG KX3 K',
      station,
      operator,
    );
    expect(result.hints).toContain(
      'Call the station (K1ABC).',
    );
    expect(result.hints).toContain(
      'Send a signal report such as 579 or 599.',
    );
  });

  it('gives hints for missing sign-off parts', () => {
    const result = validateQsoAnswer('sign-off', 'TU', station, operator);
    expect(result.ok).toBe(false);
    expect(result.hints).toEqual([
      'Include 73 (best regards).',
      'End with <SK> (end of contact).',
      'Sign with your callsign (W1AW).',
    ]);
  });
});
