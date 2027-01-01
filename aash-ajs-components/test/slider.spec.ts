import { test, expect } from '@playwright/test';

/**
 * Behavioural tests for the <aash2-slider> component.
 *
 * The fixture page (test/fixtures/slider-test.html) registers the component
 * and exposes five sliders:
 *  - #sl1: default range (0..100, step 1, value 50), on-change records
 *          into window.changeLog
 *  - #sl2: min=10 max=20 step=5 value=15, records on-change and on-changed
 *  - #sl3: disabled
 *  - #sl4: user-supplied <input> (no type) — must be adopted, its own
 *          min/max/value attributes must be honoured
 *  - #sl5: value-text mapping — aria-valuetext must track the value
 */
const FIXTURE = '/test/fixtures/slider-test.html';

test.describe('AashSlider', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto(FIXTURE);
    await page.waitForFunction(() => (window as any).alpineStarted === true);
  });

  test('renders a label wrapping a range input', async ({ page }) => {
    const sl1 = page.locator('#sl1');
    await expect(
      sl1.locator('label')
    ).toHaveCount(1);
    await expect(
      sl1.locator('input[type="range"]')
    ).toHaveCount(1);
  });

  test('renders the label text in the label element', async ({ page }) => {
    await expect(page.locator('#sl1 label > span:first-child'))
      .toHaveText('Slider one');
  });

  test('defaults to the middle of the range', async ({ page }) => {
    await expect(page.locator('#sl1 input')).toHaveValue('50');
  });

  test('honours the value, min, max, and step attributes', async ({ page }) => {
    const input = page.locator('#sl2 input');
    await expect(input).toHaveValue('15');
    await expect(input).toHaveAttribute('min', '10');
    await expect(input).toHaveAttribute('max', '20');
    await expect(input).toHaveAttribute('step', '5');
  });

  test('does not set the value ARIA attributes by hand (native mapping)',
    async ({ page }) => {
      for (const attr of ['aria-valuenow', 'aria-valuemin', 'aria-valuemax']) {
        expect(await page.locator('#sl1 input').getAttribute(attr)).toBeNull();
      }
    });

  test('arrow keys change the value by one step', async ({ page }) => {
    const input = page.locator('#sl1 input');
    await input.press('ArrowRight');
    await expect(input).toHaveValue('51');
    await input.press('ArrowLeft');
    await expect(input).toHaveValue('50');
    await input.press('Home');
    await expect(input).toHaveValue('0');
    await input.press('End');
    await expect(input).toHaveValue('100');
  });

  test('on-change fires with the new value on every change',
    async ({ page }) => {
      await page.locator('#sl1 input').press('ArrowRight');
      await page.locator('#sl1 input').press('ArrowRight');
      const log = await page.evaluate(() => (window as any).changeLog);
      expect(log).toEqual(['sl1:51', 'sl1:52']);
    });

  test('on-changed fires when the user commits a change', async ({ page }) => {
    await page.locator('#sl2 input').press('ArrowRight');
    const log = await page.evaluate(() => (window as any).changeLog);
    expect(log).toContain('sl2:20');
    expect(log).toContain('sl2-changed:20');
  });

  test('disabled slider does not change', async ({ page }) => {
    const input = page.locator('#sl3 input');
    await expect(input).toBeDisabled();
    await page.locator('#sl3 label')
      .click({ force: true }).catch(() => { /* may be unclickable */ });
    await expect(input).toHaveValue('50');
  });

  test('programmatic value setter fires the callback', async ({ page }) => {
    const result = await page.evaluate(() => {
      const sl = document.getElementById('sl2') as any;
      const calls: number[] = [];
      sl.onChange = (value: number) => calls.push(value);
      const changedCalls: number[] = [];
      sl.onChanged = (value: number) => changedCalls.push(value);
      sl.value = 10;
      const v1 = sl.value;
      sl.value = 20;
      const v2 = sl.value;
      return { calls, changedCalls, v1, v2 };
    });
    /* The setter fires the live callback, not the commit callback. */
    expect(result.calls).toEqual([10, 20]);
    expect(result.changedCalls).toEqual([]);
    expect(result.v1).toBe(10);
    expect(result.v2).toBe(20);
  });

  test('adopts a user-provided input', async ({ page }) => {
    const input = page.locator('#sl4 input');
    await expect(input).toHaveCount(1);
    await expect(input).toHaveAttribute('type', 'range');
    await expect(input).toHaveValue('4');
    await expect(input).toHaveAttribute('min', '2');
    await expect(input).toHaveAttribute('max', '8');
    await expect(page.locator('#sl4 label > span:first-child'))
      .toHaveText('Custom label');
  });

  test('value-text maps the value to aria-valuetext', async ({ page }) => {
    const input = page.locator('#sl5 input');
    await expect(input).toHaveAttribute('aria-valuetext', 'Good');
    await input.press('ArrowRight');
    await expect(input).toHaveAttribute('aria-valuetext', 'Excellent');
  });

  test('exposes the value position as a progress custom property',
    async ({ page }) => {
      const read = () => page.locator('#sl2 input').evaluate(
        (el) => (el as HTMLInputElement).style
          .getPropertyValue('--aash-slider-progress').trim());
      /* min=10 max=20 value=15 -> 50% */
      expect(await read()).toBe('50%');
      await page.locator('#sl2 input').press('ArrowRight');
      /* value 20 -> 100% */
      expect(await read()).toBe('100%');
    });

  test('supports an external label via for/input-id', async ({ page }) => {
    const input = page.locator('#slExt input');
    await expect(input).toHaveCount(1);
    await expect(input).toHaveAttribute('id', 'sl-ext');
    /* No internal label -- the label lives outside the component. */
    await expect(page.locator('#slExt label')).toHaveCount(0);
    await expect(page.getByLabel('External label')).toHaveCount(1);
  });

  test('copies the list attribute to the input (datalist ticks)',
    async ({ page }) => {
      await expect(page.locator('#sl6 input'))
        .toHaveAttribute('list', 'sl-ticks');
      await expect(page.locator('datalist#sl-ticks')).toHaveCount(1);
    });

  test('renders tick marks for plain datalist options', async ({ page }) => {
    const ticks = page.locator('#sl6 span[aria-hidden="true"] > span');
    await expect(ticks).toHaveCount(3);
    const styles = await ticks.evaluateAll(
      (els) => els.map((e) => e.getAttribute('style')));
    expect(styles).toEqual(
      ['--aash-tick: 0', '--aash-tick: 0.5', '--aash-tick: 1']);
  });

  test('renders tick marks for labeled datalist options', async ({ page }) => {
    const ticks = page.locator('#sl7 span[aria-hidden="true"] > span');
    await expect(ticks).toHaveCount(3);
    const styles = await ticks.evaluateAll(
      (els) => els.map((e) => e.getAttribute('style')));
    expect(styles).toEqual(
      ['--aash-tick: 0', '--aash-tick: 0.25', '--aash-tick: 0.75']);
  });

  test('renders the labels of labeled datalist options', async ({ page }) => {
    const labels = page.locator(
      '#sl7 [aria-hidden="true"] > span > span:last-child');
    await expect(labels).toHaveCount(3);
    await expect(labels).toHaveText(['zero', 'quarter', 'three-quarter']);
  });

  test('wires a datalist placed inside the component', async ({ page }) => {
    const list = page.locator('#sl8 datalist');
    await expect(list).toHaveCount(1);
    const id = (await list.getAttribute('id')) ?? '';
    /* A unique id is assigned to the internal datalist... */
    expect(id).toMatch(/^aash-\d+$/);
    /* ...and used for the input's list attribute. */
    await expect(page.locator('#sl8 input')).toHaveAttribute('list', id);
    /* The tick marks are drawn from the internal datalist. */
    await expect(page.locator('#sl8 [aria-hidden="true"] > span'))
      .toHaveCount(2);
  });

  test('produces no console or page errors', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text());
    });
    await page.goto(FIXTURE);
    await page.waitForFunction(() => (window as any).alpineStarted === true);
    await page.locator('#sl1 input').press('ArrowRight');
    await page.locator('#sl2 input').press('ArrowLeft');
    await page.locator('#sl5 input').press('Home');
    expect(errors).toEqual([]);
  });
});