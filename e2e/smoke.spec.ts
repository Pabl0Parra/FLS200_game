import { expect, test, type Page } from '@playwright/test';

interface Snap {
  x: number;
  y: number;
  airborne: boolean;
  depth: number;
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
