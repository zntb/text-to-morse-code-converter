import { test, expect } from '@playwright/test';

test.describe('Practice band conditions', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await page.getByTitle('Practice and learn Morse code').click();
  });

  test('shows noise, fading, and second station controls in listening mode', async ({
    page,
  }) => {
    const heading = page.getByRole('heading', { name: 'Band Conditions' });
    await expect(heading).not.toBeVisible();

    await page.getByRole('button', { name: 'Listen (head copy)' }).click();
    await expect(heading).toBeVisible();

    const noise = page.getByRole('switch', { name: 'White noise (QRN)' });
    const fading = page.getByRole('switch', { name: 'Fading (QSB)' });
    const pileup = page.getByRole('switch', {
      name: 'Second station / pileup (QRM)',
    });
    await expect(noise).toHaveAttribute('aria-checked', 'false');
    await expect(fading).toHaveAttribute('aria-checked', 'false');
    await expect(pileup).toHaveAttribute('aria-checked', 'false');
    await expect(
      page.getByRole('slider', { name: 'Signal-to-noise (dB)' }),
    ).not.toBeVisible();

    await noise.click();
    const snr = page.getByRole('slider', { name: 'Signal-to-noise (dB)' });
    await expect(snr).toBeVisible();
    await expect(snr).toHaveValue('10');
    await snr.fill('25');
    await expect(page.getByText('25 dB')).toBeVisible();

    await fading.click();
    await expect(fading).toHaveAttribute('aria-checked', 'true');

    await pileup.click();
    await expect(pileup).toHaveAttribute('aria-checked', 'true');
    await expect(
      page.getByText(/Second station pitch: 920 Hz/),
    ).toBeVisible();

    await page.getByRole('slider', { name: 'Frequency (Hz)' }).fill('1000');
    await expect(
      page.getByText(/Second station pitch: 780 Hz/),
    ).toBeVisible();
  });

  test('starts a listening question with all band conditions on', async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => {
      if (message.type() === 'error') errors.push(message.text());
    });

    await page.getByRole('button', { name: 'Listen (head copy)' }).click();
    await page.getByRole('switch', { name: 'White noise (QRN)' }).click();
    await page.getByRole('switch', { name: 'Fading (QSB)' }).click();
    await page
      .getByRole('switch', { name: 'Second station / pileup (QRM)' })
      .click();
    await page.getByRole('button', { name: 'Start Quiz' }).click();

    await expect(page.getByRole('button', { name: 'Play Again' })).toBeVisible();
    await page.waitForTimeout(900);
    expect(errors).toEqual([]);
  });
});
