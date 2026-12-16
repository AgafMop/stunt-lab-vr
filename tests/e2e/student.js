// A "student" for the browser tests: boots a chapter WITHOUT ?auto and clicks what is on the screen with the real mouse.
import { expect } from '@playwright/test';

export async function boot(page, query) {
  const errors = [];
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', e => errors.push(String(e)));
  await page.goto(`/?test&fresh&mute&seed=42&${query}`);
  await expect(page.locator('#enter')).toBeEnabled({ timeout: 120_000 });
  await page.click('#enter');
  await page.waitForFunction(() => window.__ctx?.ready === true);
  await page.evaluate(() => { window.__ctx.audio.setFast(true); window.__ctx.animSpeed = 8; });   // short lines; the clicks stay real
  return errors;
}

/** Screen position of the nth visible 3D panel whose name starts with `name` (null if none). */
const find = (page, name, nth = 0) => page.evaluate(([name, nth]) => {
  const c = window.__ctx, cam = c.engine.camera, hits = [];
  c.engine.scene.traverse(o => {
    if (!o.userData?.panel?.startsWith(name)) return;
    for (let q = o; q; q = q.parent) if (!q.visible) return;
    o.updateWorldMatrix(true, false);
    const v = o.getWorldPosition(o.position.clone()).project(cam);
    hits.push({ id: o.uuid, x: (v.x + 1) / 2 * innerWidth, y: (1 - v.y) / 2 * innerHeight });
  });
  return hits[nth] ?? null;
}, [name, nth]);

/** Click it with the mouse; fails if the click does not make it go away / change (a swallowed click). */
export async function clickPanel(page, name, nth = 0, { timeout = 240_000 } = {}) {
  const t0 = Date.now(); let p = null, last = null;
  while (Date.now() - t0 < timeout) {                             // wait until it is there and holds still
    p = await find(page, name, nth);
    if (p && last && p.id === last.id && Math.hypot(p.x - last.x, p.y - last.y) < 1) break;
    last = p; await page.waitForTimeout(250);
  }
  expect(p, `"${name}" never appeared`).not.toBeNull();
  await page.mouse.move(p.x, p.y);
  await page.waitForTimeout(150);
  await page.evaluate(() => new Promise(r => { let n = 0; const off = window.__ctx.engine.onFrame(() => { if (++n > 2) { off(); r(); } }); }));   // the hover ray ran
  const under = await page.evaluate(() => { const h = window.__ctx.input.hovered(); return h && { id: h.uuid, name: h.userData.panel, onScene: !!h.parent }; });
  expect(under?.id, `the mouse is over "${name}" but the click would go to ${JSON.stringify(under)}`).toBe(p.id);
  await page.mouse.click(p.x, p.y);
  await page.waitForTimeout(300);
}

/** The race opens with the card "why do we drive?": press its button (no mouse: works in the emulated headset too). */
export async function toTheCar(page, timeout = 120_000) {
  const find = () => { let hit = null; window.__ctx?.engine?.scene.traverse(o => { if (o.userData?.panel === 'button:לרכב!') hit = o; }); return hit; };
  await page.waitForFunction(find, null, { timeout });
  await page.evaluate(f => window.__ctx.input.select(new Function(`return (${f})()`)()), find.toString());
}
