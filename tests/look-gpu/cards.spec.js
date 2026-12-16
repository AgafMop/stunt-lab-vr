// The two race cards, and the explanation / conclusion with the notebook on the screen → .superpowers/look-gpu/cards-*.png
import { test } from '@playwright/test';
test('look-gpu: cards', async ({ page }) => {
  await page.goto('/?test&world=full&quality=pc&pcstay&mute&fresh&seed=42&nogame');
  await page.click('#enter', { timeout: 120_000 }); await page.waitForTimeout(1500);
  for (const n of ['why', 'links', 'surfaces', 'graph']) {
    await page.evaluate(async n => {
      const c = window.__ctx, T = await import('/src/chapters/teach.js'), { createScope } = await import('/src/chapters/kit.js'), S = await import('/src/game/script.js'), { createResultsBoard } = await import('/src/ui/resultsBoard.js');
      c.scopeX?.cleanup(); const s = c.scopeX = createScope(c);
      if (n === 'why') T.pointsCard(c, s, { name: 'raceWhy', task: 'race_why', ...S.RACE_WHY, button: 'לרכב!' });
      if (n === 'links') T.pointsCard(c, s, { name: 'raceLinks', task: 'race_links', ...S.RACE_LINKS, button: 'המשך' });
      if (n === 'surfaces') { const r = createResultsBoard(c); s.add(() => r.dispose()); T.explain(c, s, S.WHY.surf_rank); }
      if (n === 'graph') T.conclude(c, s, 'graph');
    }, n);
    await page.waitForTimeout(900); await page.screenshot({ path: `.superpowers/look-gpu/cards-${n}.png` });
  }
  // every explanation and conclusion fits its card
  const bad = await page.evaluate(async () => {
    const c = window.__ctx, T = await import('/src/chapters/teach.js'), { createScope } = await import('/src/chapters/kit.js'), S = await import('/src/game/script.js');
    for (const t of Object.values(S.WHY)) { const s = createScope(c); T.explain(c, s, t).catch(() => {}); await new Promise(r => setTimeout(r, 30)); s.abort(); s.cleanup(); }
    for (const id of [...Object.keys(S.LAWS), ...Object.keys(S.NOTES)]) { const s = createScope(c); T.conclude(c, s, id).catch(() => {}); if (S.LAWS[id]) c.law.show(id); await new Promise(r => setTimeout(r, 30)); s.abort(); s.cleanup(); }
    return c.ui.textAudit;
  });
  console.log('text audit', JSON.stringify(bad));
});
