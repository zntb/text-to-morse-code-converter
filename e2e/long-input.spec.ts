import { test, expect } from '@playwright/test';

test.describe('Long input protection', () => {
  test('limits long text input with a clear message', async ({ page }) => {
    await page.goto('/');
    const textarea = page.getByPlaceholder(
      'Type your message here to convert to Morse code...',
    );
    await textarea.fill('A'.repeat(520));
    await expect(textarea).toHaveValue('A'.repeat(500));
    await expect(
      page.getByText(
        'Text is limited to 500 characters. Extra characters are removed.',
      ),
    ).toBeVisible();
  });

  test('shows a time estimate for a long message', async ({ page }) => {
    await page.goto('/');
    const textarea = page.getByPlaceholder(
      'Type your message here to convert to Morse code...',
    );
    await textarea.fill('E '.repeat(40));
    await expect(page.getByText('80 characters')).toBeVisible();
    await page
      .getByRole('button', { name: 'Set speed to 5 WPM' })
      .first()
      .click();
    await expect(
      page.getByText(/Estimated playback time: about/).first(),
    ).toBeVisible();
    await expect(
      page.getByText(/This is a long message\./).first(),
    ).toBeVisible();
  });

  test('shows WAV render progress and cancels a long export', async ({
    page,
  }) => {
    await page.goto('/');
    const textarea = page.getByPlaceholder(
      'Type your message here to convert to Morse code...',
    );
    await textarea.fill('E'.repeat(200));
    await expect(page.getByText('200 characters')).toBeVisible();
    await page
      .getByRole('button', { name: 'Set speed to 5 WPM' })
      .first()
      .click();

    let downloaded = false;
    page.on('download', () => {
      downloaded = true;
    });

    await page.getByRole('button', { name: 'Audio' }).first().click();
    await expect(page.getByText(/Rendering WAV\.\.\./).first()).toBeVisible();
    await page.getByRole('button', { name: 'Cancel export' }).first().click();
    await expect(page.getByText('WAV export cancelled.')).toBeVisible();
    expect(downloaded).toBe(false);
  });
});
