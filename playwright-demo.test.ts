import { test, expect, chromium } from '@playwright/test';

test.describe.configure({ timeout: 120000 });

test.describe('Twiggy Genie Live Demo', () => {
  test('desktop: launch browser and verify app loads (1440×900)', async () => {
    const browser = await chromium.launch({ headless: false, viewport: { width: 1440, height: 900 } });
    const context = await browser.newContext();
    const page = await context.newPage();

    await page.goto('http://localhost:3000');
    await page.waitForLoadState('networkidle', { timeout: 120000 });
    await expect(page).toHaveTitle(/Twiggy Genie/);
    console.log('✓ Desktop (1440×900): App homepage loaded successfully');

    // Verify key page elements
    await expect(page.locator('h1')).toBeVisible({ timeout: 10000 });
    const pageTitle = await page.locator('h1').textContent();
    console.log(`  Page heading: ${pageTitle}`);

    // Click Sign in link
    await page.getByRole('link', { name: 'Sign in' }).click();
    await page.waitForLoadState('networkidle', { timeout: 60000 });
    console.log('✓ Desktop: Navigated to authentication page');

    await browser.close();
  });

  test('mobile: launch browser and verify app loads (390×844)', async () => {
    const browser = await chromium.launch({ headless: false, viewport: { width: 390, height: 844 } });
    const context = await browser.newContext();
    const page = await context.newPage();

    await page.goto('http://localhost:3000');
    await page.waitForLoadState('networkidle', { timeout: 120000 });
    await expect(page).toHaveTitle(/Twiggy Genie/);
    console.log('✓ Mobile (390×844): App homepage loaded successfully');

    // Verify key page elements
    await expect(page.locator('h1')).toBeVisible({ timeout: 10000 });
    const pageTitle = await page.locator('h1').textContent();
    console.log(`  Page heading: ${pageTitle}`);

    await browser.close();
  });
});