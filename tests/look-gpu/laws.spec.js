// The law chapters on the real GPU, a picture at every new board / step / demonstration moment.
//   LOOK_CH=belt,force,tyre,ice → .superpowers/look-gpu/law-<chapter>-NN.png
import { test } from '@playwright/test';
import fs from 'node:fs';
for (const ch of (process.env.LOOK_CH ?? 'belt,force,tyre,ice').split(',')) test(`look-gpu: ${ch}`, async ({ page }) => {
  test.setTimeout(300_000);
  const dir = '.superpowers/look-gpu'; fs.mkdirSync(dir, { recursive: true });
  for (const f of fs.readdirSync(dir)) if (f.startsWith(`law-${ch}-`)) fs.unlinkSync(`${dir}/${f}`);
  page.on('console', m => { if (m.type() === 'error') console.log(m.text()); });
  await page.goto(`/?test&world=full&quality=pc&pcstay&auto&mute&wrongfirst&animspeed=1&dwell=1200&fresh&seed=42&only=${ch}`);
  await page.click('#enter', { timeout: 120_000 });
  let last = '', n = 0;
  for (const t0 = Date.now(); Date.now() - t0 < 240_000;) {
    const k = await page.evaluate(() => { const c = window.__ctx, ps = []; if (window.__gameDone) return 'done'; if (!c?.ready || c.cliffState) return '';
      c.engine.scene.traverse(o => { if (!o.userData?.panel) return; for (let q = o; q; q = q.parent) if (!q.visible) return; if (/^(question|explain|conclusion|stepCaption|reactionCard|raceWhy|raceLinks)/.test(o.userData.panel)) ps.push(o.uuid); });
      return ps.join() + '|' + (c.demo_?.running ? Math.floor((c.demo_.t - 0) / (c.demo_.to ?? 1) * 4) : '') + (c.demo_?.plays ?? 0); });
    if (k === 'done') break;
    if (k && k !== last) { last = k; await page.screenshot({ path: `${dir}/law-${ch}-${String(n++).padStart(2, '0')}.png` }); }
    await page.waitForTimeout(40);
  }
});
