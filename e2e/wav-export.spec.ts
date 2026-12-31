import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';

test.describe('WAV Export Options', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await page.locator('textarea').first().fill('E');
  });

  test('exports WAV with repeat count, VOX lead-in, and sample rate', async ({
    page,
  }) => {
    await page.getByLabel('WAV repeat count').first().selectOption('2');
    await page.getByLabel('WAV lead-in (VOX)').first().selectOption('silence');
    await page.getByLabel('WAV sample rate').first().selectOption('8000');

    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('button', { name: 'Audio' }).first().click(),
    ]);

    expect(download.suggestedFilename()).toMatch(/^morse_code_.*\.wav$/);
    const filePath = await download.path();
    expect(filePath).not.toBeNull();
    const wav = readFileSync(filePath as string);

    expect(wav.toString('ascii', 0, 4)).toBe('RIFF');
    expect(wav.toString('ascii', 8, 12)).toBe('WAVE');
    expect(wav.readUInt32LE(24)).toBe(8000);

    const dataLength = wav.readUInt32LE(40);
    const durationSeconds = dataLength / (8000 * 2);
    // E is one dot (0.08 s at 15 WPM). Two passes, a 1 s gap, a 0.3 s
    // lead-in, and 0.5 s of end padding give about 1.96 s.
    expect(durationSeconds).toBeGreaterThan(1.9);
    expect(durationSeconds).toBeLessThan(2.0);

    // The lead-in is silence, so the first 0.2 s contains no tone.
    let maxSample = 0;
    const end = 44 + 1600 * 2;
    for (let offset = 44; offset < end; offset += 2) {
      const sample = Math.abs(wav.readInt16LE(offset));
      if (sample > maxSample) maxSample = sample;
    }
    expect(maxSample).toBe(0);
  });
});
