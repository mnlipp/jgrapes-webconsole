import { test, expect } from '@playwright/test';

/**
 * Behavioural tests for the <aash2-toggle-switch> component.
 *
 * The fixture page (test/fixtures/toggle-test.html) registers the component
 * and exposes four switches:
 *  - #sw1: default (unchecked), on-change records into window.changeLog
 *  - #sw2: initially checked
 *  - #sw3: disabled
 *  - #sw4: user-supplied <input> (no type/role) — must be adopted
 */
const FIXTURE = '/test/fixtures/toggle-test.html';

test.describe('AashToggleSwitch', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto(FIXTURE);
    await page.waitForFunction(() => (window as any).alpineStarted === true);
  });

  test('renders a label with the toggle-switch role wrapping a checkbox switch',
    async ({ page }) => {
      const sw1 = page.locator('#sw1');
      await expect(
        sw1.locator('label')
      ).toHaveCount(1);
      await expect(
        sw1.locator('input[type="checkbox"][role="switch"]')
      ).toHaveCount(1);
    });

  test('renders the label text in the label element', async ({ page }) => {
    await expect(page.locator('#sw1 label > span'))
      .toHaveText('Switch one');
  });

  test('defaults to unchecked and honours the checked attribute',
    async ({ page }) => {
      await expect(page.locator('#sw1 input')).not.toBeChecked();
      await expect(page.locator('#sw2 input')).toBeChecked();
    });

  test('clicking toggles the state and fires on-change with the new value',
    async ({ page }) => {
      await page.locator('#sw1 label').click();
      await expect(page.locator('#sw1 input')).toBeChecked();
      const log = await page.evaluate(() => (window as any).changeLog);
      expect(log).toEqual(['sw1:true']);
    });

  test('does not set aria-checked by hand (native mapping)', async ({ page }) => {
      const aria = await page.locator('#sw1 input').getAttribute('aria-checked');
      expect(aria).toBeNull();
    });

  test('disabled switch does not toggle', async ({ page }) => {
      await expect(page.locator('#sw3 input')).toBeDisabled();
      await page.locator('#sw3 label')
        .click({ force: true }).catch(() => { /* may be unclickable */ });
      await expect(page.locator('#sw3 input')).not.toBeChecked();
    });

  test('programmatic toggle() and checked setter fire the callback',
    async ({ page }) => {
      const result = await page.evaluate(() => {
        const sw = document.getElementById('sw2') as any;
        const calls: boolean[] = [];
        sw.onChange = (value: boolean) => calls.push(value);
        const states: boolean[] = [];
        sw.toggle();
        states.push(sw.checked);
        sw.toggle();
        states.push(sw.checked);
        sw.checked = false;
        states.push(sw.checked);
        return { calls, states };
      });
      expect(result.calls).toEqual([false, true, false]);
      expect(result.states).toEqual([false, true, false]);
    });

  test('adopts a user-provided input and adds type/role', async ({ page }) => {
      const input = page.locator('#sw4 input');
      await expect(input).toHaveCount(1);
      await expect(input).toHaveAttribute('type', 'checkbox');
      await expect(input).toHaveAttribute('role', 'switch');
      await expect(page.locator('#sw4 label > span'))
        .toHaveText('Custom label');
    });

  test('produces no console or page errors', async ({ page }) => {
      const errors: string[] = [];
      page.on('pageerror', (e) => errors.push(e.message));
      page.on('console', (m) => {
        if (m.type() === 'error') errors.push(m.text());
      });
      await page.goto(FIXTURE);
      await page.waitForFunction(() => (window as any).alpineStarted === true);
      await page.locator('#sw1 label').click();
      await page.locator('#sw2 label').click();
      expect(errors).toEqual([]);
    });
});