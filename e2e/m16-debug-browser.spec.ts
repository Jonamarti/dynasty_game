import { test, expect } from '@playwright/test';
import type {} from '../src/debug/BrowserToolkit.ts';

test('developer lab shares console, editable inspector and browser API', async ({ page }) => {
  await page.goto('/?debug=1&seed=debug-lab&lang=en');
  await expect(page.getByRole('heading', { name: 'Dynasty Developer Lab' })).toBeVisible();
  await expect(page.locator('#dev-inspection')).not.toBeEmpty();
  const id = await page.evaluate(() => window.DynastyDebug!.listPeople().find(p => p.alive)!.id);
  await page.locator('#dev-actor').selectOption(String(id));
  await page.locator('#dev-need').selectOption('hunger');
  await page.locator('#dev-need-value').fill('95');
  await page.getByRole('button', { name: 'Set need' }).click();
  expect(await page.evaluate(id => window.DynastyDebug!.inspect(id).needs.hunger, id)).toBe(95);
  const command = page.locator('#dev-command');
  await command.fill('snapshot.save before'); await command.press('Enter');
  const before = await page.evaluate(() => window.DynastyDebug!.checkpoint());
  await page.getByRole('button', { name: '+20 ticks' }).click();
  await expect(page.locator('#dev-tick')).toHaveText('Tick ' + (before.lastAdvancedTick + 20));
  await command.fill('snapshot.load before'); await command.press('Enter');
  expect(await page.evaluate(() => window.DynastyDebug!.checkpoint())).toEqual(before);
  const failure = await page.evaluate(id => window.DynastyDebug!.execute('npc.need.set '+id+' hunger NaN'), id);
  expect(failure.ok).toBe(false);
  await expect(page.locator('#dev-result')).toContainText('Invalid numeric argument');
  expect(await page.evaluate(() => window.DynastyDebug!.checkpoint())).toEqual(before);
  const report = await page.evaluate(() => window.DynastyDebug!.report());
  expect(report.seed).toBe('debug-lab');
  expect(report.finalCheckpoint).toEqual(before);
  expect(report.history.some(e => e.command === 'time.step 20')).toBe(true);
});

test('direct lab does not boot the normal game or touch storage', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('debug-isolation-sentinel', 'keep');
    const storage = Storage.prototype;
    const set = storage.setItem.bind(localStorage);
    const remove = storage.removeItem.bind(localStorage);
    const clear = storage.clear.bind(localStorage);
    const calls: string[] = [];
    Object.defineProperty(window, '__debugStorageCalls', { value: calls });
    storage.setItem = function(key, value) { calls.push('set:' + key); set(key, value); };
    storage.removeItem = function(key) { calls.push('remove:' + key); remove(key); };
    storage.clear = function() { calls.push('clear'); clear(); };
    const get = storage.getItem;
    storage.getItem = function(key) { calls.push('get:' + key); return get.call(this, key); };
  });
  await page.goto('/?debug=1&lang=es');
  await expect(page.getByRole('heading', { name: 'Consola de comandos' })).toBeVisible();
  expect(await page.evaluate(() => ({
    normal: '__dynasty' in window,
    debug: !!window.DynastyDebug,
    storage: (window as unknown as {__debugStorageCalls: string[]}).__debugStorageCalls,
  }))).toEqual({ normal: false, debug: true, storage: [] });
  await page.evaluate(() => window.DynastyDebug!.execute('time.step 1'));
  expect(await page.evaluate(() => (window as unknown as {__debugStorageCalls: string[]}).__debugStorageCalls)).toEqual([]);
});

test('normal DEV game launches an independent lab with button and F2', async ({ page, context }) => {
  await page.goto('/?seed=e2e-fixture&skipIntro=1&debugTools=1');
  await expect(page.locator('.hud-clock')).not.toBeEmpty({ timeout: 15000 });
  await expect(page.locator('#dynasty-debug-launch')).toBeVisible();
  expect(await page.evaluate(() => ({ normal: '__dynasty' in window, debug: !!window.DynastyDebug })))
    .toEqual({ normal: true, debug: false });
  const [lab] = await Promise.all([context.waitForEvent('page'), page.locator('#dynasty-debug-launch').click()]);
  await expect(lab.getByRole('heading', { name: 'Dynasty Developer Lab' })).toBeVisible();
  expect(await lab.evaluate(() => window.DynastyDebug!.report().seed)).toBe('e2e-fixture');
  await lab.close();
  await page.bringToFront();
  const [keyboardLab] = await Promise.all([context.waitForEvent('page'), page.keyboard.press('F2')]);
  await expect(keyboardLab.getByRole('heading', { name: 'Dynasty Developer Lab' })).toBeVisible();
  expect(await page.evaluate(() => !!window.DynastyDebug)).toBe(false);
  await keyboardLab.close();
});
