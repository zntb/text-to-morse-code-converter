import { test, expect } from '@playwright/test';

test.describe('Error handling', () => {
  test('shows a clear message when microphone permission is denied', async ({
    page,
  }) => {
    await page.addInitScript(() => {
      if (navigator.mediaDevices) {
        Object.defineProperty(navigator.mediaDevices, 'enumerateDevices', {
          configurable: true,
          value: () =>
            Promise.resolve([
              {
                deviceId: 'test-mic',
                groupId: 'test-group',
                kind: 'audioinput',
                label: 'Test Microphone',
              },
            ]),
        });
        Object.defineProperty(navigator.mediaDevices, 'getUserMedia', {
          configurable: true,
          value: () =>
            Promise.reject(
              new DOMException('Permission denied', 'NotAllowedError'),
            ),
        });
      }
    });

    await page.goto('/');
    await page.getByRole('button', { name: 'Decode Morse code to text' }).click();
    await page.getByRole('button', { name: 'Start Listening' }).click();

    const message =
      'Microphone access denied. Please allow microphone access in your browser settings.';
    await expect(page.getByText(message).first()).toBeVisible();
    await expect(
      page.getByRole('button', { name: 'Start Listening' }),
    ).toBeVisible();
    await expect(
      page.getByRole('button', { name: 'Stop Listening' }),
    ).toHaveCount(0);
  });

  test('rejects a text upload file that is larger than 1 MB', async ({
    page,
  }) => {
    await page.goto('/');
    const textarea = page.getByLabel('Text to convert to Morse code');
    await textarea.fill('Keep this text');

    const uploadInput = page.locator('input[type="file"][accept=".txt"]').first();
    await uploadInput.setInputFiles({
      name: 'large.txt',
      mimeType: 'text/plain',
      buffer: Buffer.alloc(1024 * 1024 + 1, 'a'),
    });

    await expect(
      page.getByText('File is too large. The maximum size is 1 MB.'),
    ).toBeVisible();
    await expect(textarea).toHaveValue('Keep this text');
  });

  test('shows a clear message for unsupported and invalid audio files', async ({
    page,
  }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'Decode Morse code to text' }).click();
    await page
      .getByRole('button', { name: 'Load audio file for decoding' })
      .click();

    const audioInput = page.locator('#audio-file-input');

    await audioInput.setInputFiles({
      name: 'notes.txt',
      mimeType: 'text/plain',
      buffer: Buffer.from('not an audio file'),
    });
    await expect(
      page.getByText('Unsupported file type. Use a WAV, MP3, OGG, or M4A file.'),
    ).toBeVisible();

    await audioInput.setInputFiles({
      name: 'broken.wav',
      mimeType: 'audio/wav',
      buffer: Buffer.from('not a real wav file'),
    });
    await expect(
      page.getByText(
        'Could not decode this audio file. Use a WAV, MP3, OGG, or M4A file.',
      ),
    ).toBeVisible();
  });

  test('rejects an audio file that is larger than 10 MB', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'Decode Morse code to text' }).click();
    await page
      .getByRole('button', { name: 'Load audio file for decoding' })
      .click();

    await page.locator('#audio-file-input').setInputFiles({
      name: 'large.wav',
      mimeType: 'audio/wav',
      buffer: Buffer.alloc(10 * 1024 * 1024 + 1),
    });

    await expect(
      page.getByText('Audio file is too large. The maximum size is 10 MB.'),
    ).toBeVisible();
  });
});
