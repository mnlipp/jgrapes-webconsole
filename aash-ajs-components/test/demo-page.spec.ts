import { test, expect } from '@playwright/test';

/**
 * Integration test for the toggle-switch and slider demos embedded in
 * demo/index.html.
 *
 * Verifies the demos render the controls inside the accordion and that the
 * programmatic controls react to the buttons via their callbacks.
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

  test('slider demo renders and the programmatic slider works',
    async ({ page }) => {
      await page.goto('/demo/index.html');

      // Open the demo section
      await page.locator('summary:has-text("AashSlider Demo")').click();

      const programmatic = page.locator('#programmaticSlider');
      await expect(programmatic).toHaveCount(1);
      await expect(
        programmatic.locator('input[type="range"]')
      ).toHaveCount(1);

      // The programmatic slider starts at value 2
      await expect(programmatic.locator('input')).toHaveValue('2');
      await expect(page.locator('#programmaticValue')).toHaveText('2');

      // Increase via the button -> onChange updates the value readout
      await page.locator('#sliderPlusBtn').click();
      await expect(programmatic.locator('input')).toHaveValue('3');
      await expect(page.locator('#programmaticValue')).toHaveText('3');

      // Decrease again -> back to 2
      await page.locator('#sliderMinusBtn').click();
      await expect(programmatic.locator('input')).toHaveValue('2');
      await expect(page.locator('#programmaticValue')).toHaveText('2');

      // The volume slider reports live changes and committed
      // selections separately
      const volume = page.locator('aash2-slider').first();
      await volume.locator('input').press('ArrowRight');
      await expect(page.locator('#lastChangeDisplay'))
        .toHaveText('volume: 55');
      await expect(page.locator('#lastSelectionDisplay'))
        .toHaveText('volume: 55');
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