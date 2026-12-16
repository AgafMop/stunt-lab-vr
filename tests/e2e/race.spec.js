// Race chapter: view choice, three valid start-light reactions (a false start never counts), one lap.
import { test, expect } from '@playwright/test';
import { toTheCar } from './student.js';

async function playRace(page, extra = '') {
  const errors = [];
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', e => errors.push(String(e)));
  await page.goto('/?test&only=race&auto&fresh&seed=42' + extra);
  await expect(page.locator('#enter')).toBeEnabled({ timeout: 120_000 });
  await page.click('#enter');
  await page.waitForFunction(() => window.__gameDone === true, null, { timeout: 330_000 });   // 1.9 km lap, chase view on software GL
  const s = await page.evaluate(() => {
    const { game, ui, motionAudit } = window.__ctx;
    return { flags: game.s.flags, reaction: game.s.reaction, text: ui.textAudit, motion: motionAudit, budget: window.__budget };
  });
  return { errors, s };
}

test('race: choice, three valid starts, lap completes', async ({ page }) => {
  test.setTimeout(360_000);
  const { errors, s } = await playRace(page);
  expect(s.flags.view).toBe('chase');                      // desktop: straight into the racing camera
  expect(s.reaction.simple).toHaveLength(3);
  for (const r of s.reaction.simple) { expect(r).toBeGreaterThanOrEqual(0.2); expect(r).toBeLessThanOrEqual(0.4); }
  expect(s.reaction.falseStarts).toBe(0);
  expect(s.flags.lapDone).toBe(true);
  // the reaction time is explained with the student's own mean and what it costs at 50 km/h (spec: d_r = v·t_r)
  expect(s.reaction.mean).toBeCloseTo(s.reaction.simple.reduce((a, b) => a + b) / 3, 3);
  expect(s.flags.reactionExplained).toBeCloseTo(50 / 3.6 * s.reaction.mean, 2);
  expect(s.flags.assist).toBe('off');                      // desktop: the student steers (no blended help)
  expect(s.text).toEqual([]);
  expect(s.motion).toEqual([]);
  for (const [ch, b] of Object.entries(s.budget)) expect(b.calls, `${ch} draw calls`).toBeLessThanOrEqual(150);
  expect(errors).toEqual([]);
});

test('race: a held trigger at lights-out is a false start and does not count', async ({ page }) => {
  test.setTimeout(360_000);                                // a whole lap, like the test above
  const { errors, s } = await playRace(page, '&forcefalse&ride=on');
  expect(s.flags.view).toBe('cockpit');
  expect(s.reaction.falseStarts).toBe(1);
  expect(s.reaction.simple).toHaveLength(3);
  expect(errors).toEqual([]);
});

// look at the start lights in both views (screenshots to READ, not just assertions)
for (const ride of ['on', 'chase']) {
  test(`race: start lights screenshot (${ride === 'on' ? 'cockpit' : 'chase'})`, async ({ page }) => {
    test.setTimeout(120_000);
    await page.goto(`/?test&only=race&auto&fresh&seed=42&animspeed=1&ride=${ride}`);
    await expect(page.locator('#enter')).toBeEnabled({ timeout: 100_000 });
    await page.click('#enter');
    await page.waitForFunction(() => {
      const l = window.__ctx?.engine.scene.getObjectByName('startLights');
      return l && l.children.filter(c => c.material?.color?.r > 0.9).length >= 3;
    }, null, { timeout: 100_000 });
    await page.screenshot({ path: `test-results/shots/lights-${ride === 'on' ? 'cockpit' : 'chase'}.png` });
  });
}

test('race: in the headset without controllers (hand tracking) the student is told to pick them up', async ({ page }) => {
  test.setTimeout(120_000);
  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  await page.goto('/?test&only=race&auto&fresh&seed=42&nocontrollers');
  await expect(page.locator('#enter')).toBeEnabled({ timeout: 100_000 });
  await page.click('#enter');
  await page.waitForFunction(() => document.getElementById('sub')?.textContent.includes('בקרים'), null, { timeout: 60_000 });
  expect(await page.evaluate(() => window.__ctx.game.s.reaction.simple.length)).toBe(0);   // no drill runs without controllers
  expect(errors).toEqual([]);
});

test('race: on desktop the race opens in the chase camera — behind and above the car, the car in view', async ({ page }) => {
  test.setTimeout(150_000);
  await page.goto('/?test&only=race&fresh');
  await expect(page.locator('#enter')).toBeEnabled({ timeout: 120_000 });
  await page.click('#enter');
  await toTheCar(page);
  await page.waitForFunction(() => window.__ctx?.drive?.view?.mode === 'chase' && window.__ctx.engine.fadeLevel() < 0.05, null, { timeout: 60_000 });
  await page.waitForTimeout(500);
  const r = await page.evaluate(() => {
    const { engine, drive } = window.__ctx;
    engine.camera.updateMatrixWorld();
    const car = drive.car3d.getWorldPosition(drive.car3d.position.clone());
    const eye = engine.camera.getWorldPosition(car.clone());
    const p = car.clone().project(engine.camera);
    const fwd = { x: Math.sin(drive.car3d.rotation.y), z: Math.cos(drive.car3d.rotation.y) };
    return { x: p.x, y: p.y, z: p.z, behind: (eye.x - car.x) * fwd.x + (eye.z - car.z) * fwd.z, up: eye.y - car.y, rx: engine.rig.rotation.x, rz: engine.rig.rotation.z };
  });
  expect(Math.abs(r.x)).toBeLessThan(0.3);
  expect(r.y).toBeLessThan(0.2); expect(r.y).toBeGreaterThan(-0.8);
  expect(r.z).toBeLessThan(1);
  expect(r.behind).toBeLessThan(-5);
  expect(r.up).toBeGreaterThan(2);
  expect(Math.abs(r.rx) + Math.abs(r.rz)).toBeLessThan(1e-6);           // the rig never rolls or pitches (the camera pitches)
  await page.screenshot({ path: 'test-results/shots/race-chase.png' });
});

// The field: five rival drivers on the grid with the student, real cars that never pass through each other.
test('race: five rivals on the grid, the lap is a race (a place), no car ever inside another', async ({ page }) => {
  test.setTimeout(360_000);
  const errors = [];
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', e => errors.push(String(e)));
  await page.goto('/?test&only=race&auto&fresh&seed=42');
  await expect(page.locator('#enter')).toBeEnabled({ timeout: 120_000 });
  await page.click('#enter');
  await page.waitForFunction(() => window.__ctx?.field, null, { timeout: 60_000 });
  // every frame: the deepest overlap between any two cars (student + rivals), after the step resolved it
  await page.evaluate(async () => {
    const { contact } = await import('/src/game/carCollide.js');
    const c = window.__ctx; window.__overlap = 0;
    c.engine.onFrame(() => {
      if (!c.field || !c.drive) return;
      const cars = [c.drive.car, ...c.field.field.map(r => r.car)];
      for (let i = 0; i < cars.length; i++) for (let j = i + 1; j < cars.length; j++) { const k = contact(cars[i], cars[j]); if (k) window.__overlap = Math.max(window.__overlap, k.depth); }
    });
  });
  const onGrid = await page.evaluate(() => window.__ctx.engine.scene.children.length && ['violet', 'blue', 'bumper', 'yellow', 'red']
    .every(id => window.__ctx.engine.scene.getObjectByName(`rival_${id}`)));
  expect(onGrid).toBe(true);
  await page.waitForFunction(() => window.__gameDone === true, null, { timeout: 330_000 });
  const r = await page.evaluate(() => ({ race: window.__ctx.game.s.race, overlap: window.__overlap,
    moved: window.__ctx.field.field.map(f => Math.round(f.progress)) }));
  expect(errors).toEqual([]);
  expect(r.race.of).toBe(6);
  expect(r.race.place).toBeGreaterThanOrEqual(1);
  expect(r.race.place).toBeLessThanOrEqual(6);
  for (const m of r.moved) expect(m).toBeGreaterThan(1000);           // every rival really raced
  expect(r.overlap).toBeLessThan(0.08);
});

// The 2026-12 teacher review: why do we race, what to do right now, and what it had to do with the laws.
test('race: the purpose before the car, short orders while driving, the link to the laws after it', async ({ page }) => {
  test.setTimeout(600_000);
  const errors = [];
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', e => errors.push(String(e)));
  await page.goto('/?test&auto&fresh&mute&seed=42&only=race');
  await page.click('#enter', { timeout: 120_000 });
  await page.waitForFunction(() => window.__ctx?.coach?.log.length > 0, null, { timeout: 300_000 });
  await expect(page.locator('#raceCoach')).toBeVisible();
  // the order stands clear of the task banner, and the skip button of the lap card
  const box = sel => page.locator(sel).boundingBox();
  const [coach, task, skip, lap] = await Promise.all([box('#raceCoach'), box('#task'), box('#raceSkipBtn'), box('#raceHud .lap')]);
  expect(coach.y).toBeGreaterThanOrEqual(task.y + task.height);
  expect(skip.y).toBeGreaterThanOrEqual(lap.y + lap.height);
  await expect(page.locator('#startLights')).toBeHidden();                 // the order is not on top of them
  await page.waitForFunction(() => window.__ctx.taskLog.includes('race_links'), null, { timeout: 500_000, polling: 'raf' });
  expect(await page.locator('#raceSkipBtn').count()).toBe(0);             // the race is over: nothing to skip
  await page.waitForFunction(() => window.__gameDone === true, null, { timeout: 500_000 });
  const r = await page.evaluate(() => ({ tasks: window.__ctx.taskLog, log: window.__ctx.coach.log, text: window.__ctx.ui.textAudit }));
  expect(r.tasks[0]).toBe('race_why');
  expect(r.tasks.at(-1)).toBe('race_links');
  for (const o of ['gas', 'brake']) expect(r.log).toContain(o);
  expect(r.text).toEqual([]);
  expect(errors).toEqual([]);
});
