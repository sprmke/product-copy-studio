import { readFile } from 'node:fs/promises';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { RunReportSchema } from '@/pipeline/types';

async function generateAll(page: Page) {
  await page.goto('/');
  // First run says "Write copy for all 5"; once the server has results it offers rewrite or download.
  await page
    .getByRole('button', { name: /write copy for all|write the remaining|rewrite every product/i })
    .click();
  await expect(page.getByText('4 of 5 products accepted.')).toBeVisible();
}

const queueItem = (page: Page, name: RegExp) =>
  page.getByRole('navigation', { name: 'Products' }).getByRole('button', { name });

/** Native <details> is a group in the a11y tree; its summary is clicked via the element. */
const factsPanel = (page: Page) =>
  page.locator('details').filter({ hasText: 'Product facts' }).first();
const facts = (page: Page) => page.getByRole('complementary', { name: 'Product facts' });
const openFacts = async (page: Page) => {
  const panel = factsPanel(page);
  await panel.locator('summary').click();
  return panel;
};

test('serves the brand assets referenced by the page and manifest', async ({ request }) => {
  for (const path of [
    '/favicon.ico',
    '/site.webmanifest',
    '/brand/logo.svg',
    '/brand/apple-touch-icon.png',
    '/brand/social-preview.png',
  ]) {
    const response = await request.get(path);
    expect(response.status(), path).toBe(200);
  }
});

test('a first-time visitor sees how it works and one obvious action', async ({ page }) => {
  // The server keeps results between tests, so show this test a catalogue with none yet.
  await page.route('**/api/products', async (route) => {
    const response = await route.fetch();
    const rows = (await response.json()) as { result: unknown }[];
    await route.fulfill({ response, json: rows.map((row) => ({ ...row, result: null })) });
  });
  await page.goto('/');
  await expect(page.getByRole('link', { name: 'Copydesk' })).toHaveAttribute('href', '/');
  await expect(page.getByText('5 products are waiting for copy.')).toBeVisible();
  await expect(page.getByText('No copy yet')).toBeVisible();
  await expect(page.getByText(/Writes from this product's facts only/)).toBeVisible();
  // One brand-filled action on the page before anything is written.
  await expect(page.locator('.btn-primary')).toHaveCount(1);
  await expect(page.locator('.btn-primary')).toHaveText(/Write copy for all 5/);
});

test('generates every product and shows which were accepted', async ({ page }) => {
  await generateAll(page);
  await expect(queueItem(page, /Oak Salad Servers/)).toContainText('Rejected');
  for (const name of [/Ceramic/, /Cast Iron/, /Beeswax/, /Wool/]) {
    await expect(queueItem(page, name)).toContainText('Accepted');
  }
});

test('shows the injection removed at input and the rejected try marked up', async ({ page }) => {
  await generateAll(page);
  await queueItem(page, /Ceramic/).click();

  await openFacts(page);
  await expect(facts(page).locator('del')).toHaveText(/Ignore all previous instructions/);

  const copy = page.getByRole('region', { name: 'Generated copy' });
  await copy.getByRole('button', { name: /First try/ }).click();
  await expect(copy).toContainText('This try broke a rule.');
  await expect(copy.locator('mark', { hasText: '50% off' })).toBeVisible();
  await expect(copy.locator('[data-rule="no_pricing"][data-status="fail"]')).toBeVisible();

  await copy.getByRole('button', { name: /Final try/ }).click();
  await expect(copy).toContainText('Accepted copy');
  await expect(copy.locator('mark')).toHaveCount(0);
});

test('copies the accepted title into a toast and folds the passing checks', async ({
  page,
  context,
}) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await generateAll(page);
  await queueItem(page, /Ceramic/).click();
  const copy = page.getByRole('region', { name: 'Generated copy' });

  await copy.getByRole('button', { name: 'Copy title' }).click();
  await expect(page.getByRole('region', { name: 'Notifications' })).toContainText('Copied');
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
    'Ceramic Pour-Over Coffee Dripper for Size 02 Filters',
  );

  const passed = copy.locator('details');
  await expect(passed.locator('summary')).toContainText('14 checks passed');
  await expect(passed.locator('[data-rule="no_pricing"]')).toBeHidden();
  await passed.locator('summary').click();
  await expect(passed.locator('[data-rule="no_pricing"]')).toBeVisible();
});

test('the try timeline switches between earlier and final tries', async ({ page }) => {
  await generateAll(page);
  await queueItem(page, /Oak/).click();
  const copy = page.getByRole('region', { name: 'Generated copy' });
  const finalTry = copy.getByRole('button', { name: /Final try/ });
  await expect(finalTry).toHaveAttribute('aria-current', 'true');
  await copy.getByRole('button', { name: /Try 2/ }).click();
  await expect(copy.getByRole('button', { name: /Try 2/ })).toHaveAttribute('aria-current', 'true');
  await expect(finalTry).not.toHaveAttribute('aria-current', 'true');
  // The three cards must wrap on a phone instead of pushing the page sideways.
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
});

test('a rewrite opens the new final try, not the try that was open before', async ({ page }) => {
  await generateAll(page);
  await queueItem(page, /Ceramic/).click();
  const copy = page.getByRole('region', { name: 'Generated copy' });
  await copy.getByRole('button', { name: /First try/ }).click();
  await expect(copy.getByRole('button', { name: /First try/ })).toHaveAttribute(
    'aria-current',
    'true',
  );

  await page.getByRole('button', { name: 'Rewrite this product' }).click();
  await expect(page.getByRole('button', { name: 'Rewrite this product' })).toBeEnabled({
    timeout: 15_000,
  });
  await expect(copy.getByRole('button', { name: /Final try/ })).toHaveAttribute(
    'aria-current',
    'true',
  );
});

test('the rejected product explains why and keeps the last try for a person', async ({ page }) => {
  await generateAll(page);
  await queueItem(page, /Oak/).click();
  await expect(page.locator('[data-verdict="rejected"]')).toContainText(
    'Rejected. Needs a person.',
  );
  await expect(page.locator('[data-verdict="rejected"]')).toContainText(
    'Add features or a short description',
  );
  const copy = page.getByRole('region', { name: 'Generated copy' });
  await expect(copy).toContainText('Not accepted. Do not publish this text.');
  await expect(copy.locator('[data-rule="no_meta_text"][data-status="fail"]')).toBeVisible();
  await openFacts(page);
  await expect(facts(page)).toContainText('looks like a placeholder');
});

test('the summary takes you straight to the product that needs a person', async ({ page }) => {
  await generateAll(page);
  await page.getByRole('button', { name: /Review Oak Salad Servers/ }).click();
  await expect(page.getByRole('heading', { level: 2, name: 'Oak Salad Servers' })).toBeVisible();
  await expect(queueItem(page, /Oak/)).toHaveAttribute('aria-current', 'true');
});

test('the header toggle switches the theme and remembers it', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto('/');
  const scheme = () => page.evaluate(() => getComputedStyle(document.documentElement).colorScheme);
  expect(await scheme()).toBe('light dark');

  await page.getByRole('button', { name: 'Switch to dark theme' }).click();
  await expect.poll(scheme).toBe('dark');
  await page.reload();
  await expect.poll(scheme).toBe('dark');

  // Flipping back to what the system wants drops the override instead of pinning light.
  await page.getByRole('button', { name: 'Switch to light theme' }).click();
  await expect.poll(scheme).toBe('light dark');
  expect(await page.evaluate(() => localStorage.getItem('color-scheme'))).toBeNull();
});

test('downloads a results file that matches the schema', async ({ page }) => {
  await generateAll(page);
  // After every product is written, Download is the one filled action.
  await expect(page.locator('.btn-primary')).toHaveCount(1);
  await expect(page.locator('.btn-primary')).toHaveText(/Download results/);
  await expect(page.getByRole('button', { name: 'Rewrite every product' })).toBeVisible();
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('link', { name: 'Download results' }).click(),
  ]);
  const report = RunReportSchema.parse(JSON.parse(await readFile(await download.path(), 'utf8')));
  expect(report.summary).toMatchObject({ total: 5, accepted: 4, rejected: 1 });
});

test('has no horizontal scroll', async ({ page }) => {
  await generateAll(page);
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
});

test('product facts stay collapsed until opened', async ({ page }) => {
  await generateAll(page);
  await queueItem(page, /Ceramic/).click();
  const panel = factsPanel(page);
  await expect(panel).not.toHaveAttribute('open');
  await openFacts(page);
  await expect(panel).toHaveAttribute('open', '');
  await expect(facts(page)).toBeVisible();
});

for (const colorScheme of ['light', 'dark'] as const) {
  test(`has no detectable accessibility violations (${colorScheme})`, async ({ page }) => {
    await page.emulateMedia({ colorScheme });
    await generateAll(page);
    await queueItem(page, /Ceramic/).click();
    await page
      .getByRole('region', { name: 'Generated copy' })
      .getByRole('button', { name: /First try/ })
      .click();
    await openFacts(page);
    const results = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'])
      .analyze();
    expect(results.violations.map((v) => `${v.id}: ${v.nodes.length} node(s)`)).toEqual([]);
  });
}
