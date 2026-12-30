import {
  clampWpm,
  classifyGap,
  classifySignalDuration,
  computeSignalConfidence,
  computeSignalThreshold,
  DECODER_CONFIG,
  getDecoderThresholds,
  getSignalQuality,
  getSignalQualityLabel,
  smoothConfidence,
  updateNoiseFloor,
} from '@/lib/morse-decoder';

describe('clampWpm', () => {
  it('keeps values inside the supported range', () => {
    expect(clampWpm(20)).toBe(20);
    expect(clampWpm(1)).toBe(DECODER_CONFIG.MIN_WPM);
    expect(clampWpm(100)).toBe(DECODER_CONFIG.MAX_WPM);
  });

  it('uses the default for invalid values', () => {
    expect(clampWpm(NaN)).toBe(DECODER_CONFIG.DEFAULT_WPM);
    expect(clampWpm(Infinity)).toBe(DECODER_CONFIG.DEFAULT_WPM);
  });
});

describe('getDecoderThresholds', () => {
  it('scales thresholds with speed', () => {
    const slow = getDecoderThresholds(10);
    const fast = getDecoderThresholds(30);

    expect(slow.dashThreshold).toBeGreaterThan(fast.dashThreshold);
    expect(slow.wordGapThreshold).toBeGreaterThan(fast.wordGapThreshold);
  });

  it('uses standard timing at 20 WPM', () => {
    const thresholds = getDecoderThresholds(20);
    // Dot = 60 ms at 20 WPM.
    expect(thresholds.dotMinThreshold).toBe(24);
    expect(thresholds.dashThreshold).toBe(150);
    expect(thresholds.elementGapThreshold).toBe(120);
    expect(thresholds.letterGapThreshold).toBeCloseTo(282, 5);
    expect(thresholds.wordGapThreshold).toBe(600);
  });

  it('clamps out-of-range speeds', () => {
    expect(getDecoderThresholds(1)).toEqual(getDecoderThresholds(5));
    expect(getDecoderThresholds(100)).toEqual(getDecoderThresholds(40));
  });
});

describe('noise floor and signal threshold', () => {
  it('uses the minimum threshold for quiet or invalid rooms', () => {
    expect(computeSignalThreshold(0)).toBe(DECODER_CONFIG.MIN_THRESHOLD);
    expect(computeSignalThreshold(-1)).toBe(DECODER_CONFIG.MIN_THRESHOLD);
    expect(computeSignalThreshold(NaN)).toBe(DECODER_CONFIG.MIN_THRESHOLD);
  });

  it('uses three times the noise floor when it is above the minimum', () => {
    expect(computeSignalThreshold(0.05)).toBeCloseTo(0.15);
  });

  it('moves the noise floor toward the new value', () => {
    const next = updateNoiseFloor(0.02, 0.12, 0.5);
    expect(next).toBeCloseTo(0.07);
    expect(updateNoiseFloor(0.02, 0.12)).toBeGreaterThan(0.02);
    expect(updateNoiseFloor(0.02, 0.12)).toBeLessThan(0.12);
  });

  it('ignores invalid noise readings and clamps the rate', () => {
    expect(updateNoiseFloor(0.02, NaN)).toBe(0.02);
    expect(updateNoiseFloor(0.02, -1)).toBe(0.02);
    expect(updateNoiseFloor(0.02, 0.5, 2)).toBeCloseTo(0.5);
    expect(updateNoiseFloor(0.02, 0.5, -1)).toBeCloseTo(0.02);
  });
});

describe('duration and gap classification', () => {
  const thresholds = getDecoderThresholds(20);

  it('classifies dots, dashes, and ignored short signals', () => {
    expect(classifySignalDuration(10, thresholds)).toBeNull();
    expect(classifySignalDuration(60, thresholds)).toBe('.');
    expect(classifySignalDuration(180, thresholds)).toBe('-');
    expect(classifySignalDuration(NaN, thresholds)).toBeNull();
  });

  it('classifies gaps at different speeds', () => {
    expect(classifyGap(50, thresholds)).toBeNull();
    expect(classifyGap(130, thresholds)).toBe('element');
    expect(classifyGap(300, thresholds)).toBe('letter');
    expect(classifyGap(650, thresholds)).toBe('word');
    expect(classifyGap(NaN, thresholds)).toBeNull();

    const fast = getDecoderThresholds(40);
    expect(classifyGap(300, fast)).toBe('word');
  });
});

describe('signal confidence and quality', () => {
  it('returns 0 when there is no signal above the threshold', () => {
    expect(computeSignalConfidence(0.02, 0.02)).toBe(0);
    expect(computeSignalConfidence(0.01, 0.02)).toBe(0);
    expect(computeSignalConfidence(0.1, 0)).toBe(0);
    expect(computeSignalConfidence(NaN, 0.02)).toBe(0);
  });

  it('rises with signal strength and caps at 100', () => {
    expect(computeSignalConfidence(0.04, 0.02)).toBe(50);
    expect(computeSignalConfidence(0.06, 0.02)).toBe(100);
    expect(computeSignalConfidence(1, 0.02)).toBe(100);
  });

  it('smooths confidence between frames', () => {
    expect(smoothConfidence(0, 100)).toBe(70);
    expect(smoothConfidence(100, 100)).toBe(100);
    expect(smoothConfidence(100, 0)).toBe(85);
    expect(smoothConfidence(0, 0)).toBe(0);
  });

  it('maps confidence values to quality labels', () => {
    expect(getSignalQuality(0)).toBe('none');
    expect(getSignalQuality(10)).toBe('weak');
    expect(getSignalQuality(50)).toBe('fair');
    expect(getSignalQuality(90)).toBe('good');

    expect(getSignalQualityLabel(0)).toBe('No signal');
    expect(getSignalQualityLabel(10)).toBe('Weak');
    expect(getSignalQualityLabel(50)).toBe('Fair');
    expect(getSignalQualityLabel(90)).toBe('Good');
  });
});
