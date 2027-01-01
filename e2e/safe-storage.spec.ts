import { test, expect } from '@playwright/test';

test.describe('Safe local storage', () => {
  async function waitForAppStorage(page: import('@playwright/test').Page) {
    await page.waitForFunction(
      () => localStorage.getItem('morse-storage-version') === '1',
    );
  }

  test('falls back to defaults for corrupted stored data', async ({ page }) => {
    await page.goto('/');
    await waitForAppStorage(page);
    await page.evaluate(() => {
      localStorage.setItem('morse-custom-presets', '"not-an-array"');
      localStorage.setItem('morse-conversion-history', '{"bad":true}');
      localStorage.setItem('morse-station-profile', '42');
      localStorage.setItem('morse-koch-unlocked', '"bad"');
    });
    await page.reload();

    await expect(page.getByText('15 WPM').first()).toBeVisible();
    await expect(
      page.getByRole('button', { name: 'SOS', exact: true }),
    ).toBeVisible();
    expect(
      await page.evaluate(() =>
        localStorage.getItem('morse-storage-version'),
      ),
    ).toBe('1');
  });

  test('falls back to defaults when the saved schema version is wrong', async ({
    page,
  }) => {
    await page.goto('/');
    await waitForAppStorage(page);
    await page.evaluate(() => {
      localStorage.setItem('morse-speed', '[30]');
      localStorage.setItem('morse-storage-version', '999');
    });
    await page.reload();

    await expect(page.getByText('15 WPM').first()).toBeVisible();
    await expect
      .poll(() =>
        page.evaluate(() => localStorage.getItem('morse-storage-version')),
      )
      .toBe('1');
    await expect
      .poll(() => page.evaluate(() => localStorage.getItem('morse-speed')))
      .toBe('[15]');
  });

  test('clears saved data and resets to defaults', async ({ page }) => {
    await page.goto('/');
    await waitForAppStorage(page);
    await page.evaluate(() => {
      localStorage.setItem('morse-speed', '[25]');
      localStorage.setItem(
        'morse-station-profile',
        JSON.stringify({
          callsign: 'K1ABC',
          name: 'Sam',
          qth: '',
          rig: '',
          antenna: '',
          power: '',
        }),
      );
      localStorage.setItem(
        'morse-custom-presets',
        JSON.stringify([{ id: 'custom-1', name: 'Mine', text: 'HELLO' }]),
      );
      localStorage.setItem(
        'morse-conversion-history',
        JSON.stringify([
          {
            id: 'h1',
            input: 'SOS',
            output: '... --- ...',
            mode: 'text-to-morse',
            timestamp: 1,
          },
        ]),
      );
    });
    await page.reload();

    await expect(
      page.getByRole('button', { name: 'Mine', exact: true }),
    ).toBeVisible();
    await expect(page.getByText('25 WPM').first()).toBeVisible();

    await page
      .getByRole('button', { name: 'Clear saved data' })
      .first()
      .click();

    await expect(
      page.getByText(
        'Saved data cleared. Settings, presets, profile, and history are back to defaults.',
      ),
    ).toBeVisible();
    await expect(
      page.getByRole('button', { name: 'Mine', exact: true }),
    ).toHaveCount(0);
    await expect(page.getByText('15 WPM').first()).toBeVisible();

    const stored = await page.evaluate(() => ({
      history: localStorage.getItem('morse-conversion-history'),
      profile: localStorage.getItem('morse-station-profile'),
      presets: localStorage.getItem('morse-custom-presets'),
      speed: localStorage.getItem('morse-speed'),
      version: localStorage.getItem('morse-storage-version'),
    }));
    expect(stored.history).toBe('[]');
    expect(JSON.parse(stored.profile as string).callsign).toBe('');
    expect(stored.presets).toBe('[]');
    expect(stored.speed).toBe('[15]');
    expect(stored.version).toBe('1');
  });

  test('shows a message when the browser storage is full', async ({
    page,
  }) => {
    await page.goto('/');
    await waitForAppStorage(page);
    await page.evaluate(() => {
      const originalSetItem = Storage.prototype.setItem;
      Storage.prototype.setItem = function (key: string, value: string) {
        if (key.startsWith('morse-')) {
          const error = new Error('Storage is full');
          error.name = 'QuotaExceededError';
          throw error;
        }
        return originalSetItem.call(this, key, value);
      };
    });

    await page
      .getByRole('button', { name: 'Set speed to 20 WPM' })
      .first()
      .click();

    await expect(
      page.getByText(
        'Could not save data because browser storage is full. Click Clear saved data in Playback Settings to free space.',
      ),
    ).toBeVisible();
  });
});
