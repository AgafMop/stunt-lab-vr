// The race's purpose card, the coach's orders and the link to the laws, on the real GPU → .superpowers/look-gpu/coach-*.png
import { test } from '@playwright/test';
import fs from 'node:fs';
test('look-gpu: coach', async ({ page }) => {
  test.setTimeout(400_000);
  const dir = '.superpowers/look-gpu'; fs.mkdirSync(dir, { recursive: true });
  for (const f of fs.readdirSync(dir)) if (f.startsWith('coach-')) fs.unlinkSync(`${dir}/${f}`);
  page.on('console', m => { if (m.type() === 'error') console.log(m.text()); });
  await page.goto('/?test&world=full&quality=pc&pcstay&auto&mute&animspeed=2&dwell=1500&fresh&seed=42&only=race');
  await page.click('#enter', { timeout: 120_000 });
  const shown = n => page.waitForFunction(n => { let on = false; window.__ctx.engine.scene.traverse(o => { on ||= o.userData?.panel === n; }); return on && window.__ctx.engine.fadeLevel() < 0.1; }, n, { timeout: 300_000 });
  await shown('raceWhy'); await page.waitForTimeout(500); await page.screenshot({ path: `${dir}/coach-0-why.png` });
  for (const o of ['gas', 'lift', 'brake']) {
    await page.waitForFunction(o => document.getElementById('raceCoach')?.className === o, o, { timeout: 200_000, polling: 'raf' }).then(() => page.screenshot({ path: `${dir}/coach-1-${o}.png` })).catch(() => console.log('never', o));
  }
  await shown('raceLinks'); await page.waitForTimeout(400); await page.screenshot({ path: `${dir}/coach-2-links.png` });
  console.log(JSON.stringify(await page.evaluate(() => window.__ctx.coach.log)));
});
