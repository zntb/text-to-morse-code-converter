import {
  BAND_CONDITION_CONFIG,
  DEFAULT_BAND_CONDITIONS,
  buildFadingCurve,
  clampSnrDb,
  createBandAudioBed,
  getBandGainMix,
  getInterferingFrequency,
  getNoiseShare,
} from '@/lib/band-conditions';
import { getGain } from '@/lib/constants';

describe('band condition settings', () => {
  it('starts with all optional effects off', () => {
    expect(DEFAULT_BAND_CONDITIONS).toEqual({
      noiseEnabled: false,
      snrDb: 10,
      fadingEnabled: false,
      pileupEnabled: false,
    });
  });

  it('clamps and rounds the signal-to-noise ratio', () => {
    expect(clampSnrDb(10.4)).toBe(10);
    expect(clampSnrDb(-5)).toBe(BAND_CONDITION_CONFIG.SNR_MIN_DB);
    expect(clampSnrDb(100)).toBe(BAND_CONDITION_CONFIG.SNR_MAX_DB);
    expect(clampSnrDb(Number.NaN)).toBe(BAND_CONDITION_CONFIG.SNR_DEFAULT_DB);
  });
});

describe('getNoiseShare', () => {
  it('returns half the amplitude at 0 dB', () => {
    expect(getNoiseShare(0)).toBeCloseTo(0.5, 6);
  });

  it('uses less noise as the SNR grows', () => {
    const snr10 = getNoiseShare(10);
    const snr20 = getNoiseShare(20);
    expect(snr10).toBeGreaterThan(0.2);
    expect(snr10).toBeLessThan(0.3);
    expect(snr20).toBeLessThan(snr10);
  });
});

describe('getBandGainMix', () => {
  it('keeps the current gain when band conditions are off', () => {
    const mix = getBandGainMix(50, DEFAULT_BAND_CONDITIONS);
    expect(mix.signalGain).toBeCloseTo(getGain(0.5), 6);
    expect(mix.noiseGain).toBe(0);
    expect(mix.interfererGain).toBe(0);
  });

  it('splits the gain between signal and noise at the chosen SNR', () => {
    const mix = getBandGainMix(50, {
      ...DEFAULT_BAND_CONDITIONS,
      noiseEnabled: true,
      snrDb: 10,
    });
    expect(mix.signalGain + mix.noiseGain).toBeCloseTo(getGain(0.5), 6);
    expect(mix.signalGain).toBeGreaterThan(mix.noiseGain);
    expect(mix.signalGain / mix.noiseGain).toBeCloseTo(Math.pow(10, 10 / 20), 2);
    expect(mix.interfererGain).toBe(0);
  });

  it('gives the second station its share and keeps the total capped', () => {
    const mix = getBandGainMix(100, {
      ...DEFAULT_BAND_CONDITIONS,
      pileupEnabled: true,
    });
    const total = getGain(1);
    expect(mix.signalGain + mix.noiseGain + mix.interfererGain).toBeCloseTo(
      total,
      6,
    );
    expect(mix.interfererGain).toBeCloseTo(
      total * BAND_CONDITION_CONFIG.INTERFERER_SHARE,
      6,
    );
    expect(mix.signalGain).toBeGreaterThan(0);
  });

  it('returns silence at zero volume', () => {
    expect(
      getBandGainMix(0, {
        noiseEnabled: true,
        snrDb: 0,
        pileupEnabled: true,
      }),
    ).toEqual({ signalGain: 0, noiseGain: 0, interfererGain: 0 });
  });
});

describe('getInterferingFrequency', () => {
  it('moves the second station above the wanted pitch when it fits', () => {
    expect(getInterferingFrequency(700)).toBe(920);
    expect(getInterferingFrequency(300)).toBe(520);
  });

  it('moves the second station below the wanted pitch near the top', () => {
    expect(getInterferingFrequency(1000)).toBe(780);
    expect(getInterferingFrequency(900)).toBe(680);
  });

  it('clamps invalid or out-of-range wanted pitches and stays different', () => {
    expect(getInterferingFrequency(Number.NaN)).toBe(920);
    expect(getInterferingFrequency(50)).toBe(520);
    expect(getInterferingFrequency(5000)).toBe(780);
    expect(getInterferingFrequency(700)).not.toBe(700);
  });
});

describe('buildFadingCurve', () => {
  it('starts at full gain and fades within the allowed range', () => {
    const curve = buildFadingCurve(6);
    expect(curve[0]).toBe(BAND_CONDITION_CONFIG.FADING_MAX_GAIN);
    expect(curve.length).toBeGreaterThan(10);
    expect(Math.max(...curve)).toBeLessThanOrEqual(
      BAND_CONDITION_CONFIG.FADING_MAX_GAIN,
    );
    expect(Math.min(...curve)).toBeGreaterThanOrEqual(
      BAND_CONDITION_CONFIG.FADING_MIN_GAIN,
    );
    expect(Math.max(...curve) - Math.min(...curve)).toBeGreaterThan(0.4);
  });

  it('handles short and invalid durations', () => {
    expect(buildFadingCurve(0.05)).toHaveLength(2);
    expect(buildFadingCurve(Number.NaN)).toHaveLength(20);
    expect(buildFadingCurve(100)).toHaveLength(512);
  });
});

function makeFakeContext() {
  const makeParam = () => ({
    setValueAtTime: jest.fn(),
    linearRampToValueAtTime: jest.fn(),
    setValueCurveAtTime: jest.fn(),
  });
  const makeGain = () => ({
    gain: makeParam(),
    connect: jest.fn(),
    disconnect: jest.fn(),
  });
  const makeOscillator = () => ({
    type: 'sine',
    frequency: { setValueAtTime: jest.fn() },
    connect: jest.fn(),
    disconnect: jest.fn(),
    start: jest.fn(),
    stop: jest.fn(),
  });
  const makeBufferSource = () => ({
    buffer: null as unknown,
    loop: false,
    connect: jest.fn(),
    disconnect: jest.fn(),
    start: jest.fn(),
    stop: jest.fn(),
  });
  const makeBuffer = (_channels: number, length: number) => ({
    getChannelData: jest.fn(() => new Float32Array(length)),
  });

  const context = {
    currentTime: 5,
    sampleRate: 8000,
    destination: { name: 'destination' },
    createGain: jest.fn(makeGain),
    createOscillator: jest.fn(makeOscillator),
    createBuffer: jest.fn(makeBuffer),
    createBufferSource: jest.fn(makeBufferSource),
  };

  return {
    context: context as unknown as AudioContext,
    mocks: {
      createGain: context.createGain as unknown as jest.Mock,
      createOscillator: context.createOscillator as unknown as jest.Mock,
      createBuffer: context.createBuffer as unknown as jest.Mock,
      createBufferSource: context.createBufferSource as unknown as jest.Mock,
    },
  };
}

describe('createBandAudioBed', () => {
  it('creates a shared output node and stops cleanly when effects are off', () => {
    const { context, mocks } = makeFakeContext();
    const bed = createBandAudioBed(context, {
      noiseGain: 0,
      interfererGain: 0,
      interfererFrequency: 920,
      fading: false,
      durationSeconds: 1,
    });

    const output = mocks.createGain.mock.results[0].value;
    expect(output.connect).toHaveBeenCalledWith(context.destination);
    expect(output.gain.setValueAtTime).toHaveBeenCalledWith(1, 5);
    expect(mocks.createBufferSource).not.toHaveBeenCalled();
    expect(mocks.createOscillator).not.toHaveBeenCalled();

    bed.stop();
    bed.stop();
    expect(output.disconnect).toHaveBeenCalledTimes(1);
  });

  it('loops white noise for the pass and applies fading', () => {
    const { context, mocks } = makeFakeContext();
    const bed = createBandAudioBed(context, {
      noiseGain: 0.05,
      interfererGain: 0,
      interfererFrequency: 920,
      fading: true,
      durationSeconds: 3,
    });

    const output = mocks.createGain.mock.results[0].value;
    expect(output.gain.setValueCurveAtTime).toHaveBeenCalled();
    const curveArg = output.gain.setValueCurveAtTime.mock.calls[0][0];
    expect(curveArg).toBeInstanceOf(Float32Array);
    expect(output.gain.setValueCurveAtTime.mock.calls[0][2]).toBe(3);

    expect(mocks.createBuffer).toHaveBeenCalledWith(
      1,
      8000 * BAND_CONDITION_CONFIG.NOISE_BUFFER_SECONDS,
      8000,
    );
    const buffer = mocks.createBuffer.mock.results[0].value;
    const data = buffer.getChannelData.mock.results[0].value as Float32Array;
    expect(data).toHaveLength(8000 * BAND_CONDITION_CONFIG.NOISE_BUFFER_SECONDS);
    expect(Math.min(...data)).toBeGreaterThanOrEqual(-1);
    expect(Math.max(...data)).toBeLessThanOrEqual(1);

    const source = mocks.createBufferSource.mock.results[0].value;
    expect(source.buffer).toBe(buffer);
    expect(source.loop).toBe(true);
    expect(source.start).toHaveBeenCalledWith(5);

    bed.stop();
    expect(source.stop).toHaveBeenCalled();
    expect(source.disconnect).toHaveBeenCalled();
  });

  it('schedules a second station at a different pitch', () => {
    const { context, mocks } = makeFakeContext();
    const bed = createBandAudioBed(context, {
      noiseGain: 0,
      interfererGain: 0.04,
      interfererFrequency: 920,
      fading: false,
      durationSeconds: 1,
      interfererText: 'I',
    });

    expect(mocks.createOscillator).toHaveBeenCalledTimes(2);
    const firstOscillator = mocks.createOscillator.mock.results[0].value;
    expect(firstOscillator.frequency.setValueAtTime).toHaveBeenCalledWith(920, 5);
    expect(firstOscillator.start).toHaveBeenCalledWith(5);
    const secondOscillator = mocks.createOscillator.mock.results[1].value;
    expect(secondOscillator.start.mock.calls[0][0]).toBeGreaterThan(5);

    bed.stop();
    expect(firstOscillator.stop).toHaveBeenCalled();
    expect(firstOscillator.disconnect).toHaveBeenCalled();
  });

  it('handles short invalid durations and already stopped sources', () => {
    const { context, mocks } = makeFakeContext();
    const bed = createBandAudioBed(context, {
      noiseGain: 0.05,
      interfererGain: 0.02,
      interfererFrequency: 500,
      fading: false,
      durationSeconds: Number.NaN,
      interfererText: 'E',
    });
    const source = mocks.createBufferSource.mock.results[0].value;
    source.stop.mockImplementation(() => {
      throw new Error('already stopped');
    });
    source.disconnect.mockImplementation(() => {
      throw new Error('already disconnected');
    });
    expect(() => bed.stop()).not.toThrow();
  });
});
