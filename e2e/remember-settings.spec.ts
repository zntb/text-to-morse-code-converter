import { test, expect } from '@playwright/test';

test.describe('Remember settings', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
  });

  test('restores waveform, repeat, and Farnsworth after reload', async ({
    page,
  }) => {
    await page.getByRole('button', { name: 'square', exact: true }).first().click();
    await page.getByRole('switch', { name: 'Repeat playback' }).first().click();
    await page.getByRole('switch', { name: 'Farnsworth timing' }).first().click();

    const stored = await page.evaluate(() => ({
      waveform: localStorage.getItem('morse-waveform'),
      repeat: localStorage.getItem('morse-repeat'),
      farnsworth: localStorage.getItem('morse-farnsworth-timing'),
    }));
    expect(stored).toEqual({
      waveform: '"square"',
      repeat: 'true',
      farnsworth: 'true',
    });

    await page.reload();

    await expect(
      page.getByRole('switch', { name: 'Repeat playback' }).first(),
    ).toHaveAttribute('aria-checked', 'true');
    await expect(
      page.getByRole('switch', { name: 'Farnsworth timing' }).first(),
    ).toHaveAttribute('aria-checked', 'true');
    // The waveform display shows the saved type next to the Waveform label.
    await expect(page.getByText('square').first()).toBeVisible();
  });

  test('quick speed buttons set and save the speed', async ({ page }) => {
    await page
      .getByRole('button', { name: 'Set speed to 20 WPM' })
      .first()
      .click();

    await expect(page.getByText('20 WPM').first()).toBeVisible();
    expect(await page.evaluate(() => localStorage.getItem('morse-speed'))).toBe(
      '[20]',
    );
  });

  test('restores saved speed without a hydration error', async ({ page }) => {
    const hydrationErrors: string[] = [];
    page.on('console', message => {
      if (message.type() === 'error' && /hydrat/i.test(message.text())) {
        hydrationErrors.push(message.text());
      }
    });
    page.on('pageerror', error => {
      if (/hydrat/i.test(error.message)) hydrationErrors.push(error.message);
    });

    await page.evaluate(() => localStorage.setItem('morse-speed', '[40]'));
    await page.reload();

    await expect(page.getByText('40 WPM').first()).toBeVisible();
    await expect(page.getByText('200', { exact: true }).first()).toBeVisible();
    await page.waitForTimeout(300);
    expect(hydrationErrors).toEqual([]);
  });

  test('falls back to defaults for invalid saved values', async ({ page }) => {
    await page.evaluate(() => {
      localStorage.setItem('morse-waveform', JSON.stringify('noise'));
      localStorage.setItem('morse-repeat', JSON.stringify('yes'));
      localStorage.setItem('morse-farnsworth-timing', JSON.stringify(1));
    });
    await page.reload();

    await expect(
      page.getByRole('switch', { name: 'Repeat playback' }).first(),
    ).toHaveAttribute('aria-checked', 'false');
    await expect(
      page.getByRole('switch', { name: 'Farnsworth timing' }).first(),
    ).toHaveAttribute('aria-checked', 'false');
    await expect(page.getByText('sine').first()).toBeVisible();
  });
});
