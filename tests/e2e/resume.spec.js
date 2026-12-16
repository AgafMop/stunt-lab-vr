// Teacher review 2026-12: "when I came back I had to start the activity over". Two causes: the measurements inside a
// chapter were not saved, and "start over" left ?fresh in the address, so every later refresh ignored the save.
import { test, expect } from '@playwright/test';

const open = async (page, url) => {
  await page.goto(url);
  await expect(page.locator('#enter')).toBeEnabled({ timeout: 120_000 });
};
const chapter = page => page.evaluate(() => window.__ctx.game.s.chapter);

test('resume: after "start over", a refresh continues from where the student got to', async ({ page }) => {
  test.setTimeout(300_000);
  await open(page, '/?test&fresh&mute');
  await page.click('#enter');
  await page.waitForFunction(() => window.__ctx?.game?.s.chapter === 'intro');
  expect(new URL(page.url()).searchParams.has('fresh')).toBe(false);
  await page.evaluate(() => window.__ctx.game.setChapter('plan'));        // … the student plays on to the plan
  await page.reload();
  await expect(page.locator('#enter')).toBeEnabled({ timeout: 120_000 });
  await expect(page.locator('#resumeNote')).toBeVisible();
  await page.click('#enter');
  await page.waitForFunction(() => window.__ctx?.ready && window.__ctx.game.s.chapter);
  expect(await chapter(page)).toBe('plan');
});

test('resume: "start over" really starts over', async ({ page }) => {
  test.setTimeout(300_000);
  await open(page, '/?test&mute');
  await page.evaluate(() => window.__ctx.game.setChapter('plan'));
  await open(page, '/?test&fresh&mute');
  await page.click('#enter');
  await page.waitForFunction(() => window.__ctx?.ready && window.__ctx.game.s.chapter);
  expect(await chapter(page)).toBe('intro');
});
