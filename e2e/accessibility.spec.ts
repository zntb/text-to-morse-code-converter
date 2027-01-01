import { test, expect } from '@playwright/test';

test.describe('Accessibility and clarity', () => {
  test('labels playback sliders and the LED for screen readers', async ({
    page,
  }) => {
    await page.goto('/');

    const speedSlider = page
      .getByRole('slider', { name: 'Speed', exact: true })
      .first();
    await expect(speedSlider).toBeVisible();
    await expect(speedSlider).toHaveAttribute('aria-valuetext', /WPM$/);

    const frequencySlider = page
      .getByRole('slider', { name: 'Frequency', exact: true })
      .first();
    await expect(frequencySlider).toBeVisible();
    await expect(frequencySlider).toHaveAttribute('aria-valuetext', /Hz$/);

    const volumeSlider = page
      .getByRole('slider', { name: 'Volume', exact: true })
      .first();
    await expect(volumeSlider).toBeVisible();
    await expect(volumeSlider).toHaveAttribute('aria-valuetext', /%$/);

    const led = page
      .getByRole('img', { name: /LED indicator:/ })
      .first();
    await expect(led).toBeVisible();
  });

  test('gives dot and dash output a spoken label, not only color', async ({
    page,
  }) => {
    await page.goto('/');
    await page.getByLabel('Text to convert to Morse code').fill('E');

    const dot = page.locator('#morse-output-container [aria-label="dot"]').first();
    await expect(dot).toBeVisible();
    await expect(dot).toHaveText('.');

    await page.getByLabel('Text to convert to Morse code').fill('T');
    const dash = page
      .locator('#morse-output-container [aria-label="dash"]')
      .first();
    await expect(dash).toBeVisible();
    await expect(dash).toHaveText('-');

    await expect(
      page.getByRole('button', { name: 'Copy Morse code' }).first(),
    ).toBeVisible();
  });

  test('mobile settings sheet is a dialog with focus order, Escape, and focus return', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/');

    const openButton = page
      .locator('button:visible', { hasText: 'Playback Settings' })
      .first();
    await openButton.click();

    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    await expect(dialog).toHaveAttribute('aria-modal', 'true');
    await expect(dialog).toHaveAccessibleName('Playback Settings');
    await expect(page.getByRole('button', { name: 'Close' })).toBeFocused();

    // Tab wraps inside the sheet instead of moving to the page behind it.
    await page.keyboard.press('Tab');
    await expect(
      page.getByRole('button', { name: 'Close' }),
    ).not.toBeFocused();
    await expect(dialog.locator(':focus')).toHaveCount(1);

    // Escape closes the sheet and returns focus to the button that opened it.
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(openButton).toBeFocused();
  });

  test('reference cards expose expandable header buttons', async ({ page }) => {
    await page.goto('/');

    const characterHeader = page
      .getByRole('button', { name: 'Character Reference' })
      .first();
    await expect(characterHeader).toHaveAttribute('aria-expanded', 'true');
    await characterHeader.click();
    await expect(characterHeader).toHaveAttribute('aria-expanded', 'false');

    const qCodeHeader = page
      .getByRole('button', { name: 'Q-Codes & CW Abbreviations' })
      .first();
    await expect(qCodeHeader).toHaveAttribute('aria-expanded', 'false');
  });
});
