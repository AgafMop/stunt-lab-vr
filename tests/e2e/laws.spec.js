// The 2026-12 teacher review: one law at a time; its wording stays on the screen; the student can pause, watch again and
// read again; a wrong answer is explained in writing and can be tried again; every stage ends with a written conclusion.
//   npx playwright test tests/e2e/laws.spec.js -g "belt"
import { test, expect } from '@playwright/test';
import { boot, clickPanel } from './student.js';

const pick = (page, label) => clickPanel(page, `choice:${label}`);
const button = (page, label) => clickPanel(page, `button:${label}`);
const panelShown = (page, name) => page.evaluate(n => { let on = false; window.__ctx.engine.scene.traverse(o => { if (o.userData?.panel !== n) return; let v = true; for (let q = o; q; q = q.parent) v &&= q.visible; on ||= v; }); return on; }, name);

/** Pause the running demonstration with the on-screen button: its clock stands still; press again: it goes on. */
async function pauseWorks(page) {
  await page.waitForFunction(() => window.__ctx.demo_?.running, null, { timeout: 240_000 });
  await page.click('#demoPause');
  const t = () => page.evaluate(() => window.__ctx.demo_.t);
  const a = await t(); await page.waitForTimeout(700); expect(await t()).toBe(a);
  await page.click('#demoPause');
  await page.waitForFunction(a => window.__ctx.demo_.t > a, a, { timeout: 20_000 });
}
/** Wrong answer → a written explanation that waits for the student → the same question again → right. */
async function wrongThenRight(page, wrong, right) {
  await pick(page, wrong);
  await page.waitForFunction(() => window.__ctx.explained?.length > 0);
  await page.waitForTimeout(1500);
  expect(await panelShown(page, 'explain')).toBe(true);          // it does not go away by itself
  await button(page, 'נסו שוב');
  await pick(page, right);
}

test('laws: belt — watched twice, paused, wrong answer explained, the law on the screen all along', async ({ page }) => {
  test.setTimeout(900_000);
  const errors = await boot(page, 'only=belt');
  await pick(page, 'בלי חגורה');
  await pauseWorks(page);
  await expect(page.locator('#lawCard')).toContainText('כל עוד הכוח השקול');
  await button(page, 'הצג שוב');
  await page.waitForFunction(() => window.__ctx.demo_?.plays >= 2 && !window.__ctx.demo_.running, null, { timeout: 240_000 });
  await button(page, 'המשך');
  await wrongThenRight(page, 'החביות', 'החגורה');
  await expect(page.locator('#lawCard')).toBeVisible();
  expect(await panelShown(page, 'conclusion')).toBe(true);
  await button(page, 'המשך');
  await page.waitForFunction(() => window.__gameDone === true, null, { timeout: 60_000 });
  expect(await page.evaluate(() => window.__ctx.game.s.learned)).toContain('first');
  expect(await page.evaluate(() => window.__ctx.game.s.flags.lawTries.belt_q)).toBe(2);
  expect(errors).toEqual([]);
});

test('laws: force — double the force, then double the mass; the numbers are a = F / m', async ({ page }) => {
  test.setTimeout(900_000);
  const errors = await boot(page, 'only=force');
  await pick(page, 'זו עם הכוח הגדול');
  await pauseWorks(page);
  await expect(page.locator('#lawCard')).toContainText('a = F / m');
  await button(page, 'המשך');
  await pick(page, 'המכונית הקלה');
  await button(page, 'המשך');
  await wrongThenRight(page, 'אותה תאוצה', 'תאוצה קטנה פי 2');
  await button(page, 'המשך');
  await page.waitForFunction(() => window.__gameDone === true, null, { timeout: 60_000 });
  expect(await page.evaluate(() => window.__ctx.game.s.learned)).toContain('second');
  expect(errors).toEqual([]);
});

test('laws: tyre — steps at the student\'s pace (next / back), the pair of forces, then the net force', async ({ page }) => {
  test.setTimeout(900_000);
  const errors = await boot(page, 'only=tyre');
  await button(page, 'הבא');
  expect(await page.evaluate(() => window.__ctx.stepAt)).toBe(1);
  await button(page, 'הקודם');
  expect(await page.evaluate(() => window.__ctx.stepAt)).toBe(0);
  for (let i = 0; i < 4; i++) await button(page, 'הבא');
  await wrongThenRight(page, 'כוח קטן יותר, קדימה', 'אותו כוח, קדימה');
  await button(page, 'המשך');
  for (let i = 0; i < 2; i++) await button(page, 'הבא');
  await pick(page, 'הכוח השקול על הרכב');
  await button(page, 'המשך');
  await page.waitForFunction(() => window.__gameDone === true, null, { timeout: 60_000 });
  expect(errors).toEqual([]);
});

test('laws: ice — the question the review asked for; friction is small, not zero', async ({ page }) => {
  test.setTimeout(900_000);
  const errors = await boot(page, 'only=ice');
  await pauseWorks(page);
  await button(page, 'המשך');
  await wrongThenRight(page, 'אין חיכוך בכלל', 'כוח החיכוך קטן יותר');
  await button(page, 'המשך');
  await page.waitForFunction(() => window.__gameDone === true, null, { timeout: 60_000 });
  // what was learned can be read again later
  await page.click('#learnedBtn');
  await expect(page.locator('#learnedCard')).toContainText('גם על קרח פועל כוח חיכוך');
  expect(errors).toEqual([]);
});
