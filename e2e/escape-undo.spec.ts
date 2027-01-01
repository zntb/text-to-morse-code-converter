import { test, expect } from '@playwright/test';

test.describe('Escape and Undo flow', () => {
  test('Escape stops playback and keeps the text and settings', async ({
    page,
  }) => {
    await page.goto('/');
    const textarea = page.getByLabel('Text to convert to Morse code');
    await textarea.fill('HELLO HELLO');
    await expect(page.getByText('11 characters')).toBeVisible();

    await page.getByRole('button', { name: 'Play Morse Code' }).first().click();
    await expect(
      page.getByRole('button', { name: 'Stop playback' }),
    ).toBeVisible();

    await page.keyboard.press('Escape');

    await expect(
      page.getByRole('button', { name: 'Start playback' }),
    ).toBeVisible();
    await expect(textarea).toHaveValue('HELLO HELLO');
    await expect(
      page.getByRole('button', { name: 'Set speed to 15 WPM' }).first(),
    ).toHaveAttribute('aria-pressed', 'true');
  });

  test('Reset asks for confirmation, clears the input, and Undo restores it', async ({
    page,
  }) => {
    await page.goto('/');
    const textarea = page.getByLabel('Text to convert to Morse code');
    await textarea.fill('SOS TEST');
    await expect(page.getByText('8 characters')).toBeVisible();

    await page
      .getByRole('button', { name: 'Set speed to 20 WPM' })
      .first()
      .click();
    await expect(
      page.getByRole('button', { name: 'Set speed to 20 WPM' }).first(),
    ).toHaveAttribute('aria-pressed', 'true');

    const frequencySlider = page.getByRole('slider', {
      name: 'Frequency',
      exact: true,
    });
    await frequencySlider.focus();
    await page.keyboard.press('ArrowRight');
    await expect(frequencySlider).toHaveAttribute('aria-valuetext', '710 Hz');

    await page.getByRole('button', { name: 'Reset', exact: true }).first().click();
    const dialog = page.getByRole('alertdialog');
    await expect(dialog).toBeVisible();
    await expect(dialog).toContainText('Confirm Reset');
    await dialog.getByRole('button', { name: 'Reset' }).click();

    await expect(textarea).toHaveValue('');
    await expect(page.getByText('8 characters')).toHaveCount(0);
    await expect(
      page.getByRole('button', { name: 'Set speed to 15 WPM' }).first(),
    ).toHaveAttribute('aria-pressed', 'true');
    await expect(frequencySlider).toHaveAttribute('aria-valuetext', '700 Hz');

    const notice = page.getByRole('status').filter({
      hasText: 'Input cleared.',
    });
    await expect(notice).toBeVisible();
    await notice.getByRole('button', { name: 'Undo' }).click();

    await expect(textarea).toHaveValue('SOS TEST');
    await expect(page.getByText('8 characters')).toBeVisible();
    await expect(
      page.getByRole('button', { name: 'Set speed to 20 WPM' }).first(),
    ).toHaveAttribute('aria-pressed', 'true');
    await expect(frequencySlider).toHaveAttribute('aria-valuetext', '710 Hz');
  });
});
