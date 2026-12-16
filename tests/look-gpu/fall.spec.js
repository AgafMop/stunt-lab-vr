// The fall off the cliff on the real GPU: from the seat, the hit, from outside.  → .superpowers/look-gpu/fall-*.png
import { test } from '@playwright/test';
import fs from 'node:fs';
test('look-gpu: the fall with the car and the crash', async ({ page }) => {
  const dir = '.superpowers/look-gpu'; fs.mkdirSync(dir, { recursive: true });
  page.on('console', m => { if (m.type() === 'error') console.log(m.text()); });
  await page.goto('/?test&world=full&quality=pc&pcstay&auto&animspeed=1&fresh&seed=42&only=cliff');
  await page.click('#enter', { timeout: 120_000 });
  const when = async (fn, name) => { await page.waitForFunction(fn, null, { timeout: 150_000, polling: 'raf' }); await page.screenshot({ path: `${dir}/fall-${name}.png` }); };
  await when(() => window.__ctx.cliffState?.brakeX != null, '0-brake');
  await when(() => window.__ctx.fallState?.t > 0.25, '1-lip');
  await when(() => window.__ctx.fallState?.t > 1.3, '2-mid');
  await when(() => window.__ctx.fallState?.t > 2.6, '3-low');
  await when(() => window.__ctx.crashView && window.__ctx.engine.fadeLevel() < 0.1, '4-outside');
  const t0 = Date.now(); let i = 5;
  while (Date.now() - t0 < 6500 && await page.evaluate(() => !!window.__ctx.crashView)) await page.screenshot({ path: `${dir}/fall-${i++}-crash.png` });
});
