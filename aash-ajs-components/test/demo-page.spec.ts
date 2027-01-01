import { test, expect } from '@playwright/test';

/**
 * Integration test for the toggle-switch demo embedded in demo/index.html.
 *
 * Verifies the demo renders the switches inside the accordion and that the
 * programmatic switch reacts to the Toggle button via its onChange callback.
 */
test.describe('Demo page', () => {
  test('toggle-switch demo renders and the programmatic switch works',
    async ({ page }) => {
      await page.goto('/demo/index.html');

      // Open the demo section
      await page.locator('summary:has-text("AashToggleSwitch Demo")').click();

      const programmatic = page.locator('#programmaticSwitch');
      await expect(programmatic).toHaveCount(1);
      await expect(
        programmatic.locator('input[type="checkbox"][role="switch"]')
      ).toHaveCount(1);

      // The first switch in the demo starts unchecked
      const firstSwitch = page.locator('aash2-toggle-switch').first();
      await expect(firstSwitch.locator('input')).not.toBeChecked();

      // Toggle via the button -> onChange updates the state readout
      await page.locator('#toggleSwitchBtn').click();
      await expect(programmatic.locator('input')).toBeChecked();
      await expect(page.locator('#programmaticState')).toHaveText('true');

      // Toggle again -> back to false
      await page.locator('#toggleSwitchBtn').click();
      await expect(programmatic.locator('input')).not.toBeChecked();
      await expect(page.locator('#programmaticState')).toHaveText('false');
    });

  test('demo page produces no console or page errors', async ({ page }) => {
      const errors: string[] = [];
      page.on('pageerror', (e) => errors.push(e.message));
      page.on('console', (m) => {
        if (m.type() === 'error') errors.push(m.text());
      });
      await page.goto('/demo/index.html');
      await page.waitForTimeout(500);
      expect(errors).toEqual([]);
    });
});