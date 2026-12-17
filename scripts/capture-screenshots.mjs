import { chromium } from '@playwright/test';
import fs from 'node:fs';

const base = process.env.BASE_URL || 'http://localhost:3001';
const out = 'docs/screenshots';
fs.mkdirSync(out, { recursive: true });

const browser = await chromium.launch();
const context = await browser.newContext({
  viewport: { width: 1280, height: 900 },
  colorScheme: 'light',
});
const page = await context.newPage();

async function hideDevOverlay() {
  await page.addStyleTag({ content: 'nextjs-portal { display: none !important; }' });
}

async function collapseReference() {
  const collapse = page.getByRole('button', { name: 'Collapse All' });
  if (await collapse.isVisible().catch(() => false)) {
    await collapse.click();
    await page.waitForTimeout(400);
  }
}

// 1. Text to Morse (light)
await page.goto(base, { waitUntil: 'networkidle' });
await hideDevOverlay();
await collapseReference();
const textarea = page.locator('textarea').first();
await textarea.fill('Hello World');
await textarea.blur();
await page.evaluate(() => window.scrollTo(0, 0));
await page.waitForTimeout(800);
await page.screenshot({ path: `${out}/text-to-morse-light.png` });

// 2. Text to Morse (dark)
await page.getByRole('button', { name: /Toggle theme/i }).click();
await page.getByRole('menuitem', { name: 'Dark' }).click();
await page.waitForTimeout(500);
await page.evaluate(() => window.scrollTo(0, 0));
await page.screenshot({ path: `${out}/text-to-morse-dark.png` });
await page.getByRole('button', { name: /Toggle theme/i }).click();
await page.getByRole('menuitem', { name: 'Light' }).click();
await page.waitForTimeout(300);

// 3. Morse to text
await page.getByTitle('Decode Morse code to text').click();
await page.waitForTimeout(300);
const morseInput = page.getByPlaceholder(
  'Enter Morse code here (e.g., ... --- ... for SOS)'
);
await morseInput.fill('.... . .-.. .-.. --- / .-- --- .-. .-.. -..');
await morseInput.blur();
await page.evaluate(() => window.scrollTo(0, 0));
await page.waitForTimeout(800);
await page.screenshot({ path: `${out}/morse-to-text.png` });

// 4. Practice quiz
await page.getByTitle('Practice and learn Morse code').click();
await page.waitForTimeout(800);
await hideDevOverlay();
await collapseReference();
await page.evaluate(() => window.scrollTo(0, 0));
await page.screenshot({ path: `${out}/practice-quiz.png` });

await browser.close();
console.log('Screenshots written to', out);
