import { devices, expect, test, type Page } from '@playwright/test';

interface Snap {
  x: number;
  y: number;
  airborne: boolean;
  depth: number;
  airJumps: number;
}

type Hook = { __BUOY__?: { buoy?: () => Snap; listenerCount?: (e: string) => number } };

const buoy = (page: Page) => page.evaluate(() => (window as unknown as Hook).__BUOY__?.buoy?.() ?? null);
const listeners = (page: Page, event: string) =>
  page.evaluate((e) => (window as unknown as Hook).__BUOY__?.listenerCount?.(e) ?? -1, event);
const canvases = (page: Page) => page.locator('canvas').count();

function trackErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  page.on('pageerror', (e) => errors.push(e.message));
  return errors;
}

async function startFromTitle(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'Start' }).click();
  await expect.poll(() => buoy(page)).not.toBeNull();
}

test('boots to title with a single canvas and starts on click', async ({ page }) => {
  const errors = trackErrors(page);
  await page.goto('/');
  await startFromTitle(page);
  expect(await canvases(page)).toBe(1);
  await page.waitForTimeout(1000);
  expect(errors).toEqual([]);
});

test('the buoy sails, hops and dives', async ({ page }) => {
  await page.goto('/');
  await startFromTitle(page);

  const x0 = (await buoy(page))!.x;
  await page.keyboard.down('ArrowRight');
  await page.waitForTimeout(400);
  await page.keyboard.up('ArrowRight');
  expect((await buoy(page))!.x).toBeGreaterThan(x0 + 50);

  await page.keyboard.press('Space');
  await expect.poll(async () => (await buoy(page))!.airborne).toBe(true);
  await expect.poll(async () => (await buoy(page))!.airborne, { timeout: 3000 }).toBe(false);

  await page.keyboard.press('ArrowDown');
  await expect.poll(async () => (await buoy(page))!.depth).toBeGreaterThan(5);
});

test('pause freezes the buoy until resumed', async ({ page }) => {
  await page.goto('/');
  await startFromTitle(page);
  await page.keyboard.press('p');
  await expect(page.getByRole('heading', { name: 'Paused' })).toBeVisible();

  const x0 = (await buoy(page))!.x;
  await page.keyboard.down('ArrowRight');
  await page.waitForTimeout(400);
  await page.keyboard.up('ArrowRight');
  expect((await buoy(page))!.x).toBe(x0);

  await page.getByRole('button', { name: 'Resume' }).click();
  await page.keyboard.down('ArrowRight');
  await page.waitForTimeout(400);
  await page.keyboard.up('ArrowRight');
  expect((await buoy(page))!.x).toBeGreaterThan(x0 + 50);
});

test('start, quit, start keeps one canvas and one set of listeners', async ({ page }) => {
  const errors = trackErrors(page);
  await page.goto('/');
  await startFromTitle(page);
  await page.keyboard.press('p');
  await page.getByRole('button', { name: 'Quit' }).click();
  await expect(page.getByRole('button', { name: 'Start' })).toBeVisible();
  await expect.poll(() => buoy(page)).toBeNull();
  await startFromTitle(page);

  expect(await canvases(page)).toBe(1);
  expect(await listeners(page, 'input:hop')).toBe(1);
  expect(await listeners(page, 'game:start')).toBe(1);
  expect(errors).toEqual([]);
});

for (const level of [1, 2, 3]) {
  test(`debug flags autostart level ${level} without console errors`, async ({ page }, info) => {
    const errors = trackErrors(page);
    await page.goto(`/?level=${level}&god=1`);
    await expect.poll(() => buoy(page)).not.toBeNull();
    await page.waitForTimeout(3000);
    await page.screenshot({ path: info.outputPath(`level-${level}.png`) });
    expect(errors).toEqual([]);
  });
}

test('holding the hop key does not auto-repeat into the air jump', async ({ page }) => {
  await page.goto('/');
  await startFromTitle(page);
  await page.keyboard.down('Space');
  await expect.poll(async () => (await buoy(page))!.airborne).toBe(true);
  /* a second keydown while held is an OS auto-repeat (Playwright sends repeat: true) */
  await page.keyboard.down('Space');
  await page.waitForTimeout(150);
  await page.keyboard.up('Space');
  expect((await buoy(page))!.airJumps).toBe(1);
});

test('Space toggles a focused settings checkbox in the pause menu', async ({ page }) => {
  await page.goto('/');
  await startFromTitle(page);
  await page.keyboard.press('p');
  const mute = page.getByLabel('Mute (M)');
  const before = await mute.isChecked();
  await mute.focus();
  await page.keyboard.press('Space');
  expect(await mute.isChecked()).toBe(!before);
});

test.describe('on a touch phone', () => {
  /* defaultBrowserType can't be set inside a describe, so take only the emulation fields */
  const { viewport, userAgent, deviceScaleFactor, isMobile, hasTouch } = devices['Pixel 7'];
  test.use({ viewport, userAgent, deviceScaleFactor, isMobile, hasTouch });

  test('a pause button opens the pause menu', async ({ page }) => {
    await page.goto('/');
    await startFromTitle(page);
    await page.getByRole('button', { name: 'Pause' }).tap();
    await expect(page.getByRole('heading', { name: 'Paused' })).toBeVisible();
  });
});
