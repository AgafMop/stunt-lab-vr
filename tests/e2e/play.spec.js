// Browser tests (desktop mode, software WebGL). Run in SMALL GROUPS on a low-memory machine:
//   npx playwright test -g "boots"      npx playwright test -g "full game"
import { test, expect } from '@playwright/test';

const SHOTS = 'test-results/shots';

async function boot(page, query = '') {
  const errors = [];
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', e => errors.push(String(e)));
  await page.goto('/?test' + query);
  await expect(page.locator('#enter')).toBeEnabled({ timeout: 120_000 });
  await page.click('#enter');
  await page.waitForFunction(() => window.__ctx?.ready === true);
  return errors;
}

// every string drawn on a 3D panel stayed inside its box at a readable size (ui.textAudit, ?test only)
const textProblems = page => page.evaluate(() => window.__ctx.ui.textAudit.map(v => `${v.name}: «${v.text}» ${v.overflow ? 'overflow' : ''}${v.small ? `small ${v.px}px<${v.need}` : ''}`));

test('boots and teleports between stations', async ({ page }) => {
  const errors = await boot(page, '&nogame');
  await page.waitForTimeout(800);
  await page.screenshot({ path: `${SHOTS}/tower.png` });
  await page.evaluate(() => window.__ctx.loco.goTo('pit'));
  const d = await page.evaluate(() => {
    const { engine, loco } = window.__ctx;
    const head = engine.headPosition(), s = loco.stations.pit.pos;
    return Math.hypot(head.x - s.x, head.z - s.z);
  });
  expect(d).toBeLessThan(0.3);
  await page.screenshot({ path: `${SHOTS}/pit.png` });
  expect(errors).toEqual([]);
});

// look at every board you add: screenshot it and READ the image (hidden, clipped or tiny text shows up here first)
test('tour: screenshot every board', async ({ page }) => {
  test.setTimeout(1_200_000);                                         // the 1.9 km lap made the game longer
  const errors = await boot(page, '&auto&fresh&seed=7&tour');
  await page.waitForFunction(() => window.__gameDone === true, null, { timeout: 1_150_000 });
  const tour = await page.evaluate(() => window.__tour);
  const fs = await import('node:fs');
  fs.mkdirSync(SHOTS, { recursive: true });
  tour.forEach((t, i) => fs.writeFileSync(`${SHOTS}/tour-${String(i).padStart(2, '0')}-${t.chapter}.jpg`, Buffer.from(t.img.split(',')[1], 'base64')));
  expect(tour.length).toBeGreaterThan(0);
  expect(errors).toEqual([]);
});

test('full game plays itself to the end within budget, text fits, nothing jumps', async ({ page }) => {
  test.setTimeout(1_200_000);                    // + the cliff chapter (2026-11-19): ≈ 6–7 min on software GL
  const errors = await boot(page, '&auto&fresh&seed=42');
  await page.waitForFunction(() => window.__gameDone === true, null, { timeout: 1_150_000 });
  await page.screenshot({ path: `${SHOTS}/end.png` });
  expect(await textProblems(page)).toEqual([]);
  expect(await page.evaluate(() => window.__ctx.motionAudit)).toEqual([]);
  const budget = await page.evaluate(() => window.__budget);
  for (const [ch, b] of Object.entries(budget)) {
    expect(b.calls, `${ch} draw calls`).toBeLessThanOrEqual(150);
    expect(b.tris, `${ch} triangles`).toBeLessThanOrEqual(400_000);
  }
  const s = await page.evaluate(() => window.__ctx.game.s);
  expect(budget).toHaveProperty('race');      // 'end' finishes before the 1.5 s budget sample in ?auto
  for (const ch of ['cliff', 'strip', 'belt', 'force', 'tyre', 'ice', 'plan', 'graph', 'surfaces', 'stunt']) expect(budget).toHaveProperty(ch);
  expect(s.cliffTest.verdict).toBe('cliff');                                // ?auto brakes late by eye
  expect(s.reaction.simple).toHaveLength(3);
  expect(s.flags.lapDone).toBe(true);
  expect(Object.values(s.trials).flat()).toHaveLength(15);                  // 5 speeds × 3
  expect(Object.values(s.trials).flat().filter(t => !t.valid)).toHaveLength(1);   // the sprinkler run
  expect(s.hypothesis.pred).toBeTruthy();
  for (const sf of ['dry', 'wet', 'sand', 'oil']) expect(s.surfaceTrials[sf].length).toBeGreaterThanOrEqual(3);
  expect(s.flags.stuntDone).toBe(true);
  expect(s.flags.roadWrongs).toBe(0);
  expect(errors).toEqual([]);
});
