import { test, expect } from '@playwright/test';

test.describe('Playback Controls', () => {

  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    // Type some text to enable playback
    await page.locator('textarea').first().fill('TEST');
  });

  test('shows play button in header', async ({ page }) => {
    // The play button has title="Play" (not "Play Morse code")
    await expect(page.getByTitle('Play').first()).toBeVisible();
  });

  test('shows speed control', async ({ page }) => {
    await expect(page.getByText('Speed').first()).toBeVisible();
  });

  test('shows volume control', async ({ page }) => {
    await expect(page.getByText('Volume').first()).toBeVisible();
  });

  test('shows frequency control', async ({ page }) => {
    await expect(page.getByText('Frequency').first()).toBeVisible();
  });

  test('seeks from the progress slider while not playing', async ({ page }) => {
    const progressSlider = page.getByRole('slider', {
      name: 'Playback progress',
    });
    await expect(progressSlider).toBeEnabled();
    await progressSlider.focus();
    await page.keyboard.press('End');
    // 'TEST' is 9 Morse symbols; seeking to the end shows the last position.
    await expect(page.getByText('9 / 9')).toBeVisible();
  });

  test('seeks during playback and finishes from the new position', async ({
    page,
  }) => {
    await page
      .locator('textarea')
      .first()
      .fill('HELLO HELLO HELLO HELLO HELLO HELLO');
    await page.getByRole('button', { name: 'Play Morse Code' }).first().click();
    await expect(page.getByRole('button', { name: 'Stop' }).first()).toBeVisible();

    const progressSlider = page.getByRole('slider', {
      name: 'Playback progress',
    });
    await progressSlider.focus();
    await page.keyboard.press('End');

    // Playback restarts near the end and stops much sooner than the full text.
    await expect(
      page.getByRole('button', { name: 'Play Morse Code' }).first(),
    ).toBeVisible({ timeout: 5000 });
  });
});
