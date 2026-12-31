import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';

test.describe('Share Presets and Settings', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
  });

  test('exports presets, station profile, and settings to a JSON file', async ({
    page,
  }) => {
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('button', { name: 'Export JSON' }).first().click(),
    ]);

    expect(download.suggestedFilename()).toMatch(
      /^morse_settings_.*\.json$/,
    );
    const filePath = await download.path();
    expect(filePath).not.toBeNull();
    const data = JSON.parse(readFileSync(filePath as string, 'utf-8'));

    expect(data.version).toBe(1);
    expect(data.exportedAt).toBeTruthy();
    expect(data.stationProfile).toEqual({
      callsign: '',
      name: '',
      qth: '',
      rig: '',
      antenna: '',
      power: '',
    });
    expect(Array.isArray(data.customPresets)).toBe(true);
    expect(data.settings).toEqual({
      speed: 15,
      frequency: 700,
      volume: 20,
      receiveWpm: 20,
      waveform: 'sine',
      repeat: false,
      useFarnsworthTiming: false,
      flashingEnabled: true,
    });
    await expect(
      page.getByText('Presets and settings exported as a JSON file.'),
    ).toBeVisible();
  });

  test('imports presets, station profile, and settings from a JSON file', async ({
    page,
  }) => {
    const payload = {
      version: 1,
      exportedAt: '2026-12-30T12:00:00.000Z',
      stationProfile: {
        callsign: 'w1aw',
        name: 'Alex',
        qth: 'Austin TX',
        rig: 'KX3',
        antenna: 'Dipole',
        power: '100 W',
      },
      customPresets: [
        { id: 'e2e-share', name: 'E2E Share', text: 'TEST DE {CALL} K' },
      ],
      settings: {
        speed: 25,
        frequency: 700,
        volume: 30,
        receiveWpm: 22,
        waveform: 'square',
        repeat: true,
        useFarnsworthTiming: true,
        flashingEnabled: false,
      },
    };

    const input = page
      .locator('input[aria-label="Import settings JSON file"]')
      .first();
    await input.setInputFiles({
      name: 'share.json',
      mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify(payload)),
    });

    await expect(
      page.getByText(
        'Imported 1 custom preset, station profile and 8 settings.',
      ),
    ).toBeVisible();
    await expect(
      page.getByRole('button', { name: 'E2E Share', exact: true }),
    ).toBeVisible();

    const stored = await page.evaluate(() => ({
      speed: localStorage.getItem('morse-speed'),
      frequency: localStorage.getItem('morse-frequency'),
      volume: localStorage.getItem('morse-volume'),
      receive: localStorage.getItem('morse-receive-wpm'),
      waveform: localStorage.getItem('morse-waveform'),
      repeat: localStorage.getItem('morse-repeat'),
      farnsworth: localStorage.getItem('morse-farnsworth-timing'),
      flashing: localStorage.getItem('morse-flashing-enabled'),
      profile: localStorage.getItem('morse-station-profile'),
      presets: localStorage.getItem('morse-custom-presets'),
    }));
    expect(stored.speed).toBe('[25]');
    expect(stored.frequency).toBe('[700]');
    expect(stored.volume).toBe('[30]');
    expect(stored.receive).toBe('[22]');
    expect(stored.waveform).toBe('"square"');
    expect(stored.repeat).toBe('true');
    expect(stored.farnsworth).toBe('true');
    expect(stored.flashing).toBe('false');
    expect(JSON.parse(stored.profile as string)).toMatchObject({
      callsign: 'w1aw',
      name: 'Alex',
      qth: 'Austin TX',
    });
    expect(JSON.parse(stored.presets as string)).toEqual([
      { id: 'e2e-share', name: 'E2E Share', text: 'TEST DE {CALL} K' },
    ]);
  });

  test('shows an error for an invalid settings file', async ({ page }) => {
    const input = page
      .locator('input[aria-label="Import settings JSON file"]')
      .first();
    await input.setInputFiles({
      name: 'bad.json',
      mimeType: 'application/json',
      buffer: Buffer.from('{bad json'),
    });

    await expect(
      page.getByText(
        'Could not read this file. Choose a settings JSON file exported from this app.',
      ),
    ).toBeVisible();
  });
});
