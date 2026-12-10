/**
 * M15 phase 33: the game opens on the Earth, to choose where to begin (or a random island), and every start has fresh water
 * whenever one is within reach. M15 "begin anywhere" (2026-10-07) added a door for when it isn't — see
 * `e2e/begin-anywhere.spec.ts` for the confirm panel ("begin here anyway" / "go to the nearest water") that case opens, and
 * this file's own "no water, no dry ground either" test below for the one case that is still a hard refusal.
 */
import { test, expect, type Page } from '@playwright/test';
import type { Simulation } from '../src/sim/core/Simulation.ts';
import type { WorldState } from '../src/sim/world/WorldState.ts';

const SHOTS = process.env.DYNASTY_CAPTURE_DIR ?? 'artifacts/playwright/captures/world-picker/m15-phase33-earth-start-2026-10-07';

function guardErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('pageerror', e => errors.push('pageerror: ' + e.message));
  page.on('console', msg => { if (msg.type() === 'error') errors.push('console: ' + msg.text()); });
  return errors;
}

/** Centre of one region of the picker's canvas. */
async function regionPoint(page: Page, rx: number, ry: number) {
  const box = (await page.locator('.worldpicker-canvas').boundingBox())!;
  return { x: box.x + (rx + 0.5) / 96 * box.width, y: box.y + (ry + 0.5) / 48 * box.height };
}

async function freshWater(page: Page) {
  return page.evaluate(() => {
    const d = (window as unknown as { __dynasty: { sim: any; worldState: any } }).__dynasty;
    return {
      kind: d.worldState.geography.kind as string,
      freshShore: d.sim.world.freshShore.length as number,
      peoples: (d.worldState.peoples?.sim.peoples.size ?? 0) as number,
      living: d.sim.livingPeople().length as number,
    };
  });
}

test('the game opens on the Earth; a place with a river begins there, with water to drink', async ({ page }) => {
  const errors = guardErrors(page);
  await page.goto('/?seed=e2e-earth');
  const picker = page.locator('.worldpicker');
  await expect(picker).toBeVisible({ timeout: 20_000 });
  await expect(picker.locator('.worldpicker-canvas')).toBeVisible({ timeout: 20_000 });
  await expect(picker.locator('.worldpicker-begin')).toBeDisabled();
  // Nothing behind it takes a key: Escape does not open the pause menu over the map.
  await page.keyboard.press('Escape');
  await expect(page.locator('.pausemenu')).toBeHidden();

  // The open sea cannot be chosen, and the card says so.
  const sea = await regionPoint(page, 5, 24);
  await page.mouse.click(sea.x, sea.y);
  await expect(picker.locator('.worldpicker-info')).toContainText('Open sea: no dry land is within reach of a start.');
  await expect(picker.locator('.worldpicker-begin')).toBeDisabled();

  // A region with a river marked (row 24, column 30 on the 12,000-years-ago map).
  const river = await regionPoint(page, 30, 24);
  await page.mouse.click(river.x, river.y);
  await expect(picker.locator('.worldpicker-info')).toContainText('A river is marked here');
  await page.screenshot({ path: `${SHOTS}/01-earth-picker.png` });
  await picker.locator('.worldpicker-begin').click();

  // On to the settings, as every game; then the world behind is the Earth, with water.
  await expect(page.locator('.settings')).toBeVisible({ timeout: 30_000 });
  await expect(picker).toBeHidden();
  const earth = await freshWater(page);
  expect(earth.kind).toBe('earth');
  expect(earth.freshShore).toBeGreaterThan(40);
  expect(earth.peoples).toBeGreaterThan(100);
  expect(earth.living).toBeGreaterThan(0);
  await page.screenshot({ path: `${SHOTS}/02-after-choosing-settings.png` });
  await page.locator('.settings button', { hasText: 'Begin' }).click();
  await expect(page.locator('.newgame')).toBeVisible({ timeout: 15_000 });
  expect((await freshWater(page)).kind).toBe('earth');
  expect(errors).toEqual([]);
});

test('a coastal region with dry ground in reach opens its start settings', async ({ page }) => {
  // 17,18 was previously recorded as unreachable. Keep exercising the real start path here: the current atlas now
  // finds dry ground and should open settings instead of showing a stale refusal.
  const errors = guardErrors(page);
  await page.goto('/?seed=e2e-earth');
  const picker = page.locator('.worldpicker');
  await expect(picker.locator('.worldpicker-canvas')).toBeVisible({ timeout: 20_000 });
  const unreachable = await regionPoint(page, 17, 18);
  await page.mouse.click(unreachable.x, unreachable.y);
  // The card identifies the coast; the start search confirms it can deliver a reachable shore.
  await expect(picker.locator('.worldpicker-info')).toContainText('Coast: you will begin on the shore.');
  await expect(picker.locator('.worldpicker-begin')).toBeEnabled();
  await picker.locator('.worldpicker-begin').click();
  await expect(page.locator('.settings')).toBeVisible({ timeout: 30_000 });
  await expect(picker).toBeHidden();
  expect((await freshWater(page)).kind).toBe('earth');
  await page.screenshot({ path: `${SHOTS}/03-coastal-start-settings.png` });
  expect(errors).toEqual([]);
});

test('a random island is the other door, and the Spanish picker reads in Spanish', async ({ page }) => {
  const errors = guardErrors(page);
  await page.goto('/?seed=e2e-earth&lang=es');
  const picker = page.locator('.worldpicker');
  await expect(picker.locator('.worldpicker-canvas')).toBeVisible({ timeout: 20_000 });
  await expect(picker).toContainText('¿Dónde empieza tu historia?');
  await page.screenshot({ path: `${SHOTS}/04-earth-picker-es.png` });
  await picker.locator('.worldpicker-island').click();
  await expect(page.locator('.settings')).toBeVisible();
  await expect(picker).toBeHidden();
  expect((await freshWater(page)).kind).toBe('legacyIsland');
  expect(errors).toEqual([]);
});

/** Inspect the real pre-start world, without moving characters or asking the
 * production founding helper whether its own result is correct. */
async function islandFounders(page: Page) {
  return page.evaluate(() => {
    const d = (window as unknown as { __dynasty: { sim: Simulation; worldState: WorldState } }).__dynasty;
    const sim = d.sim, world = sim.world;
    const bands = sim.bands.filter(b => !b.outcast);
    const invalid: string[] = [];
    const dry = (x: number, y: number) => world.inBounds(x, y) && world.isWalkable(x, y) && !world.isWater(x, y);
    const populations: number[] = [];
    for (const band of bands) {
      const seen = new Set<number>();
      if (dry(band.homeX, band.homeY)) {
        const queue = [world.index(band.homeX, band.homeY)];
        seen.add(queue[0]!);
        for (let head = 0; head < queue.length; head++) {
          const i = queue[head]!, x = i % world.width, y = Math.floor(i / world.width);
          for (const [tx, ty] of [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]] as const) {
            if (!dry(tx, ty)) continue;
            const at = world.index(tx, ty);
            if (!seen.has(at)) { seen.add(at); queue.push(at); }
          }
        }
      }
      const connected = (x: number, y: number) => dry(x, y) && seen.has(world.index(x, y));
      const members = sim.people.filter(p => p.bandId === band.id);
      populations.push(members.length);
      if (!seen.size) invalid.push('camp:' + band.id);
      if (![...seen].some(i => world.isFreshShore(i % world.width, Math.floor(i / world.width)))) invalid.push('water:' + band.id);
      for (const p of members) if (!connected(p.x, p.y)) invalid.push('person:' + p.id);
      for (const s of sim.buildings.filter(b => b.ownerBandId === band.id)) {
        for (let dy = 0; dy < s.def.height; dy++) {
          for (let dx = 0; dx < s.def.width; dx++) {
            if (!connected(s.x + dx, s.y + dy)) invalid.push('site:' + s.id);
          }
        }
      }
    }
    return {
      kind: d.worldState.geography.kind, tick: sim.time.tick,
      width: world.width, height: world.height, bands: bands.length,
      requestedPeople: sim.config.population.peoplePerBand, populations, invalid,
    };
  });
}

test('M16 #184 random island founders stay dry and connected through the actual pre-start population rebuild', async ({ page }) => {
  const errors = guardErrors(page);
  await page.goto('/?seed=19&defaults=1&lang=en');
  const picker = page.locator('.worldpicker');
  await expect(picker.locator('.worldpicker-canvas')).toBeVisible({ timeout: 20_000 });
  await picker.locator('.worldpicker-island').click();
  await expect(page.locator('.settings')).toBeVisible();
  await page.locator('.settings button', { hasText: 'Begin' }).click();
  const creation = page.locator('.newgame');
  await expect(creation).toBeVisible();
  const initial = await islandFounders(page);
  expect(initial.kind).toBe('legacyIsland');
  expect(initial.tick).toBe(0);
  expect(initial.bands).toBe(3);
  expect(initial.invalid).toEqual([]);

  async function setNumber(label: string, value: number) {
    const field = creation.locator('.settings-row').filter({ has: page.getByText(label, { exact: true }) }).locator('.settings-number');
    await field.fill(String(value));
    await field.press('Tab');
  }
  await setNumber('Island size', 64);
  await expect.poll(async () => (await islandFounders(page)).width).toBe(64);
  await setNumber('Tribes', 8);
  await expect(creation.locator('[data-act="band"]')).toHaveCount(8);
  await setNumber('People per tribe', 30);
  await expect.poll(async () => (await islandFounders(page)).requestedPeople).toBe(30);
  const changed = await islandFounders(page);
  expect(changed.kind).toBe('legacyIsland');
  expect(changed.tick).toBe(0);
  expect([changed.width, changed.height, changed.bands]).toEqual([64, 64, 8]);
  expect(changed.invalid).toEqual([]);
  expect(changed.populations).toHaveLength(8);
  expect(changed.populations.every(n => n >= 30 && n <= 31)).toBe(true);
  await page.screenshot({ path: (process.env.DYNASTY_CAPTURE_DIR ??
    'artifacts/playwright/captures/world-picker/m16-184-island-founding-2026-12-09') + '/random-island-before-start.png' });
  expect(errors).toEqual([]);
});
