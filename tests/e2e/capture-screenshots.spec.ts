import { mkdir } from 'node:fs/promises';
import { expect, test, type Page } from '@playwright/test';

// Portfolio captures for the README. Run `bun run capture:screenshots`; never in CI.
test.skip(!process.env.CAPTURE, 'set CAPTURE=1 to regenerate docs/screenshots');

const OUT = 'docs/screenshots';
const DESKTOP = { width: 1440, height: 950 };
const MOBILE = { width: 390, height: 844 };

/** Wait for webfonts, and park the pointer so no list row keeps a hover tint. */
async function shoot(page: Page, name: string) {
  await page.evaluate(() => document.fonts.ready);
  await page.mouse.move(2, 2);
  await page.screenshot({ path: `${OUT}/${name}.png`, animations: 'disabled' });
}

const queueItem = (page: Page, name: RegExp) =>
  page.getByRole('navigation', { name: 'Products' }).getByRole('button', { name });

async function generateAll(page: Page) {
  await page.getByRole('button', { name: /write copy for all/i }).click();
  await expect(page.getByText('4 of 5 products accepted.')).toBeVisible({ timeout: 30_000 });
}

test('capture the review desk', async ({ page }) => {
  await mkdir(OUT, { recursive: true });
  await page.setViewportSize(DESKTOP);
  await page.goto('/');

  // First visit: five products waiting, one obvious action.
  await expect(page.getByText('5 products are waiting for copy.')).toBeVisible();
  await shoot(page, 'copydesk-empty');

  // The full batch: four accepted, one needs a person, accepted copy selected.
  await generateAll(page);
  await expect(page.getByText('Accepted. Ready to publish.')).toBeVisible();
  await shoot(page, 'copydesk-hero');

  const copy = page.getByRole('region', { name: 'Generated copy' });

  // The repair story: an earlier try, with the offending words marked.
  await copy.getByRole('button', { name: /First try/ }).click();
  await expect(copy).toContainText('This try broke a rule.');
  await copy.locator('mark', { hasText: '50% off' }).scrollIntoViewIfNeeded();
  await shoot(page, 'copydesk-proof-marks');
  await copy.getByRole('button', { name: /Final try/ }).click();

  // Product facts: the injected sentence struck through before the model saw it.
  const facts = page.locator('details').filter({ hasText: 'Product facts' }).first();
  await facts.locator('summary').click();
  await expect(facts.locator('del')).toHaveText(/Ignore all previous instructions/);
  await facts.screenshot({ path: `${OUT}/copydesk-facts.png`, animations: 'disabled' });

  // The rejected product: verdict, reasons and the try timeline.
  await queueItem(page, /Oak/).click();
  await expect(page.getByText('Rejected. Needs a person.')).toBeVisible();
  await page.evaluate(() => {
    window.scrollTo(0, 0);
  });
  await shoot(page, 'copydesk-rejected');

  // Dark mode, back on accepted copy.
  await queueItem(page, /Ceramic/).click();
  await page.getByRole('button', { name: /switch to dark theme/i }).click();
  await expect
    .poll(() => page.evaluate(() => getComputedStyle(document.documentElement).colorScheme))
    .toBe('dark');
  await shoot(page, 'copydesk-dark');

  // Phone: the batch at the top, then one product with its verdict.
  await page.getByRole('button', { name: /switch to light theme/i }).click();
  await page.setViewportSize(MOBILE);
  await page.evaluate(() => {
    window.scrollTo(0, 0);
  });
  await shoot(page, 'copydesk-mobile-batch');

  await queueItem(page, /Oak/).click();
  await expect(page.getByText('Rejected. Needs a person.')).toBeVisible();
  // Selecting on one column scrolls the product into view; wait for it to land.
  await expect(page.getByRole('heading', { name: 'Oak Salad Servers' })).toBeInViewport();
  await shoot(page, 'copydesk-mobile-product');
});
