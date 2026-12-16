// The 2026-12 teacher review: "the game got stuck at the research question" and "I could not get past the ice question".
// Cause: an answered card left its board but stayed clickable where it had been, and swallowed the clicks on the next
// card in that place. ?auto selects cards in code, so no test saw it. Here a "student" uses the real mouse, and
// ?auto itself is audited (input.select in ?test: the pointer ray must reach the card it selects).
import { test, expect } from '@playwright/test';
import { boot, clickPanel } from './student.js';

test('clicks: the planning chapter can be finished with the mouse (incl. wrong answers first)', async ({ page }) => {
  test.setTimeout(600_000);
  const errors = await boot(page, 'only=plan');
  const pick = label => clickPanel(page, `choice:${label}`);
  const again = () => clickPanel(page, 'button:נסו שוב');
  await pick('צבע הרכב'); await again();                        // wrong: explained in writing, then the same question
  await pick('מהירות הרכב');
  await pick('מרחק הבלימה');                                    // the same place as the card just answered
  await pick('יגדל פי 4');
  await clickPanel(page, 'graph:', 2); await again();           // flat: does not fit the hypothesis
  await clickPanel(page, 'graph:', 1);                          // line, CURVE, flat, down
  for (const box of ['משנים בכוונה', 'מודדים', 'שומרים קבוע', 'שומרים קבוע', 'שומרים קבוע', 'שומרים קבוע', 'שומרים קבוע']) await pick(box);
  await page.waitForFunction(() => window.__gameDone === true, null, { timeout: 60_000 });
  expect(await page.evaluate(() => window.__ctx.game.s.hypothesis)).toEqual({ pred: 'x4', graph: 'curve' });
  expect(errors).toEqual([]);
});

test('clicks: ?test reports a card whose click lands on something else', async ({ page }) => {
  test.setTimeout(240_000);
  const errors = await boot(page, 'nogame');
  const blocked = await page.evaluate(async () => {
    const { ui, engine, input } = window.__ctx;
    const mk = z => { const c = ui.card({ w: 0.3, h: 0.2, label: 'א', onSelect() {} }); ui.inFront(c.mesh, z); return c; };
    const back = mk(1.4), front = mk(1.2);
    input.select(front.mesh); const n0 = window.__ctx.clickBlocked.length;
    input.select(back.mesh); const n1 = window.__ctx.clickBlocked.length;
    engine.scene.remove(front.mesh);                            // taken off the scene: it must not catch clicks any more
    input.select(back.mesh); const n2 = window.__ctx.clickBlocked.length;
    return [n0, n1, n2];
  });
  expect(blocked).toEqual([0, 1, 1]);
  expect(errors.length).toBe(1);                                // … and it fails the test that meets it
});
