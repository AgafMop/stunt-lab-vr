// Boot: engine → input → lab → locomotion → UI/audio/game → chapters in order.
// URL flags:  ?test  audits + window.__ctx     ?auto   the game plays itself fast (e2e)     ?only=<chapter>  run one chapter
//             ?seed=N  fixed data              ?fresh  ignore the save                    ?demo  teacher "next stage" (M / B / Y)
//             ?animspeed=1  auto choices at real animation speed                         ?nogame  engine only
import * as THREE from 'three';
import { createEngine } from './core/engine.js';
import { createInput } from './core/input.js';
import { createLocomotion } from './core/locomotion.js';
import { createUI } from './core/ui3d.js';
import { createAudio } from './core/audio.js';
import { loadStuntSet } from './lab/stuntScene.js';
import { createGame } from './game/state.js';
import { createStorage } from './game/storage.js';
import { CHAPTERS, SAVE_KEY, METER } from './game/config.js';
import { createScope, Abort } from './chapters/kit.js';
import { createDriveSession } from './core/driveSession.js';
import { makeRng, cleanRuns } from './game/model.js';
import * as chEnd from './chapters/ch_end.js';
import * as chRace from './chapters/ch_race.js';
import * as chCliff from './chapters/ch_cliff.js';
import * as chStrip from './chapters/ch_strip.js';
import * as chIntro from './chapters/ch_intro.js';
import * as chBelt from './chapters/ch_belt.js';
import * as chForce from './chapters/ch_force.js';
import * as chTyre from './chapters/ch_tyre.js';
import * as chIce from './chapters/ch_ice.js';
import * as chPlan from './chapters/ch_plan.js';
import * as chGraph from './chapters/ch_graph.js';
import * as chSurfaces from './chapters/ch_surfaces.js';
import * as chStunt from './chapters/ch_stunt.js';
import * as chRoad from './chapters/ch_road.js';
import { createIntroVideo, primeIntroVideo } from './lab/introCinema.js';
import { createGuide } from './ui/guide.js';
import { createLawCard } from './ui/lawCard.js';
import { createRaceHud } from './ui/raceHud.js';
import { createBumper, loadBumperModel } from './world/bumper.js';
import { enablePcQuality } from './world/pcQuality.js';
import { DECK_Y } from './world/layout.js';

const CH = { intro: chIntro, race: chRace, cliff: chCliff, belt: chBelt, force: chForce, tyre: chTyre, ice: chIce, plan: chPlan, strip: chStrip, graph: chGraph, surfaces: chSurfaces, stunt: chStunt, road: chRoad, end: chEnd };
const CH_NAMES = { intro: 'פתיחה', race: 'מבחן הקבלה', cliff: 'מבחן הצוק', belt: 'החוק הראשון: למה חגורה?', force: 'החוק השני: כוח ומסה', tyre: 'החוק השלישי: צמיג וכביש', ice: 'בלימה על קרח', plan: 'תכנון המחקר', strip: 'הניסוי המרכזי', graph: 'הגרף והגילוי', surfaces: 'המשטחים', stunt: 'הצילום הגדול', road: 'מהסט לכביש', end: 'סיכום' };

const params = new URLSearchParams(location.search);
const TEST = params.has('test');
const AUTO = params.has('auto');

const engine = createEngine(document.body);
const input = createInput(engine);
const ui = createUI(engine, input, { audit: TEST });
const audio = createAudio(ui, { fast: AUTO });
const seed = Number(params.get('seed')) || (Date.now() % 100000);
const storage = createStorage();
const game = createGame({ seed, storage });
const ctx = { engine, input, ui, audio, game, storage, ready: false, params, auto: AUTO, seed, demo: params.has('demo') };
ctx.animSpeed = Number(params.get('animspeed')) || (AUTO ? 8 : 1);

if (TEST) {
  // motion audit: a visible tracked object must not jump (an isolated ≥ 6 cm one-frame step) unless the screen is faded
  ctx.motionAudit = []; const tracked = new Map(), seenJump = new Set(), P = new THREE.Vector3();
  ctx.track = (o, name) => { if (o && !tracked.has(o)) tracked.set(o, { name, last: null, vis: false }); };
  const shown = o => { for (let p = o; p; p = p.parent) if (!p.visible) return false; return !!o.parent; };
  engine.onAfterRender(() => {
    const dark = engine.fadeLevel() >= 0.9;
    for (const [o, t] of tracked) {
      const vis = shown(o); o.getWorldPosition(P);
      const d = vis && t.vis && t.last && !dark ? P.distanceTo(t.last) : 0;
      if (t.spike && d < 0.004) {
        const key = `${t.name}|${game.s.chapter}`;
        if (!seenJump.has(key)) { seenJump.add(key); ctx.motionAudit.push({ name: t.name, chapter: game.s.chapter, dist: Math.round(t.spike * 100) / 100 }); }
      }
      t.spike = d >= 0.06 && (t.prevD ?? 0) < 0.004 ? d : 0;
      t.prevD = d;
      t.last = (t.last || new THREE.Vector3()).copy(P); t.vis = vis;
      // the desktop results card must never cover a strip car (on screen, in front of the camera)
      const r = t.name === 'stripCar' && vis && !dark ? ctx.results?.deskRect?.() : null;
      if (r) {
        const q = P.clone(); q.y += 0.7; q.project(engine.camera);
        const sx = (q.x + 1) / 2 * innerWidth, sy = (1 - q.y) / 2 * innerHeight;
        if (q.z < 1 && sx > r.x - 30 && sx < r.x + r.w + 30 && sy > r.y - 20 && sy < r.y + r.h + 20) {
          (ctx.boardOverlap ||= []).push({ chapter: game.s.chapter, sx: Math.round(sx), sy: Math.round(sy) });
        }
      }
    }
  });
  // UI overlap audit: no two text panels may cover each other in what the eye (XR: the headset's eye) sees. Every 0.3 s:
  // each visible panel → its screen rectangle; a pair overlapping by > 4 % of the smaller one is logged once per chapter.
  // A panel lying on a bigger panel of the same group (a card on its board's backing) is part of that board, not a clash.
  ctx.uiOverlaps = []; const seenOv = new Set(); let ovT = 0;
  const corner = new THREE.Vector3(), eyeAt = new THREE.Vector3();
  const rectOf = (m, cam) => {
    const { width: w, height: h } = m.geometry.parameters; let x0 = 1, x1 = -1, y0 = 1, y1 = -1;
    for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      corner.set(sx * w / 2, sy * h / 2, 0).applyMatrix4(m.matrixWorld).applyMatrix4(cam.matrixWorldInverse);
      if (corner.z > -0.05) return null;                                        // behind the eye
      corner.applyMatrix4(cam.projectionMatrix);
      x0 = Math.min(x0, corner.x); x1 = Math.max(x1, corner.x); y0 = Math.min(y0, corner.y); y1 = Math.max(y1, corner.y);
    }
    const r = { x0: Math.max(-1, x0), x1: Math.min(1, x1), y0: Math.max(-1, y0), y1: Math.min(1, y1) };
    return r.x1 > r.x0 && r.y1 > r.y0 ? r : null;
  };
  const shownChain = o => { let p = o; for (; p.parent; p = p.parent) if (!p.visible) return false; return p.visible && p === engine.scene; };
  const area = r => (r.x1 - r.x0) * (r.y1 - r.y0);
  const ancestor = (a, b) => { for (let p = b.parent; p; p = p.parent) if (p === a) return true; return false; };
  engine.onAfterRender(() => {
    const now = performance.now(); if (now - ovT < 300) return; ovT = now;
    const cam = engine.isXR() ? (engine.renderer.xr.getCamera().cameras?.[0] ?? engine.camera) : engine.camera;
    const list = [];
    for (const m of ui.panels) {
      const hiddenOk = m.userData.auditHidden && engine.isXR() && m.parent && (m.parent === engine.scene || shownChain(m.parent));
      if (!hiddenOk && (!shownChain(m) || m.material.opacity < 0.05)) continue;
      m.updateWorldMatrix(true, false);
      const r = rectOf(m, cam); if (r) list.push({ m, r });
    }
    for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
      const A = list[i], B = list[j];
      if (ancestor(A.m, B.m) || ancestor(B.m, A.m)) continue;
      const ix = Math.min(A.r.x1, B.r.x1) - Math.max(A.r.x0, B.r.x0), iy = Math.min(A.r.y1, B.r.y1) - Math.max(A.r.y0, B.r.y0);
      if (ix <= 0 || iy <= 0) continue;
      const small = Math.min(area(A.r), area(B.r)), frac = ix * iy / small;
      if (frac < 0.04) continue;
      const [big, sm] = area(A.r) >= area(B.r) ? [A, B] : [B, A];
      if (frac > 0.98 && big.m.parent === sm.m.parent && sm.m.position.z > big.m.position.z) continue;   // on its backing
      const names = [A.m.userData.panel, B.m.userData.panel].sort();
      const key = `${game.s.chapter}|${names.join('|')}`;
      if (seenOv.has(key)) continue; seenOv.add(key);
      ctx.uiOverlaps.push({ chapter: game.s.chapter, task: ctx.taskLog?.at(-1) ?? null, film: ctx.introPhase === 'video', a: names[0], b: names[1], frac: +frac.toFixed(2), xr: engine.isXR(),
        fade: +engine.fadeLevel().toFixed(2), dist: [A, B].map(o => +o.m.getWorldPosition(corner).distanceTo(eyeAt.setFromMatrixPosition(cam.matrixWorld)).toFixed(1)) });   // m from the eye
    }
  });
  window.__ctx = ctx;
}
if (TEST) {
  // every select made in code (?auto) must be one the student could make: the pointer ray at the target's centre has to
  // reach it, not an old card or another button. A console error fails the test that meets it.
  ctx.clickBlocked = [];
  const select = input.select;
  input.select = obj => {
    const hit = input.probe(obj);
    if (hit && hit !== obj) {
      const name = o => o.userData.panel || o.name || o.type;
      ctx.clickBlocked.push({ want: name(obj), got: name(hit), chapter: game.s.chapter });
      console.error(`click blocked: ${name(obj)} is behind ${name(hit)}`);
    }
    return select(obj);
  };
}
const saved = !params.has('only') && !params.has('fresh') ? storage.get(SAVE_KEY) : null;

// teacher demo (?demo): "next stage" ends the current chapter at once; skipFill() records what it would have produced
if (ctx.demo) {
  ctx.demoSkip = () => { if (ctx.scope && !ctx.scope.aborted) { audio.sfx('click'); ctx.scope.skip(); } };
  const b = document.createElement('button');
  b.className = 'btn alt'; b.type = 'button'; b.id = 'demoSkip'; b.textContent = '⏭ לשלב הבא';
  b.style.cssText = 'position:fixed;bottom:14px;left:14px;z-index:7;font-size:15px;padding:8px 16px';
  b.addEventListener('click', e => { e.stopPropagation(); ctx.demoSkip(); });
  document.body.append(b);
  addEventListener('keydown', e => { if (e.code === 'KeyM') ctx.demoSkip(); });
  let latch = false;
  engine.onFrame(() => {
    const ses = engine.renderer.xr.getSession?.(); if (!ses) return;
    const down = [...ses.inputSources].some(src => src.gamepad?.buttons[5]?.pressed);   // B (right) / Y (left)
    if (down && !latch) ctx.demoSkip();
    latch = down;
  });
}

// ?test&auto&tour: a screenshot of every new board (kit.js board/boardAtStation bump ctx.tourPending) → window.__tour
if (TEST && params.has('tour')) {
  window.__tour = []; let seen = 0, wait = 0;
  const select = input.select.bind(input); let q = Promise.resolve();      // auto clicks wait so each board stays on screen
  input.select = m => (q = q.then(() => new Promise(r => setTimeout(r, 1500))).then(() => select(m)));
  engine.onAfterRender(() => {
    if ((ctx.tourPending || 0) === seen) return;
    if (++wait < 2) return;
    wait = 0; seen = ctx.tourPending;
    window.__tour.push({ chapter: game.s.chapter, img: engine.renderer.domElement.toDataURL('image/jpeg', 0.8) });
  });
}

const $ = id => document.getElementById(id);

async function boot() {
  ctx.lab = await loadStuntSet(engine);
  { const g = createGuide(ctx); ctx.task = g.task; ctx.attention = g.attention; ctx.taskLog = []; }
  ctx.law = createLawCard(ctx);
  ctx.raceHud = createRaceHud(engine);
  // the PC showcase tier (desktop): bloom, film grade, 4096 shadows. Never in ?test (unless ?quality=pc), never in XR.
  const q = params.get('quality');
  if (q === 'pc' || (!TEST && q !== 'quest')) {
    ctx.pc = enablePcQuality(engine, ctx.lab, { skip: () => ctx.introPhase === 'video', showFps: params.has('fps'), hold: params.has('pcstay') });
    const sun = ctx.lab.sun;
    const setShadow = n => { if (sun?.shadow) { sun.shadow.mapSize.set(n, n); sun.shadow.map?.dispose(); sun.shadow.map = null; } };
    engine.renderer.xr.addEventListener('sessionstart', () => setShadow(2048));     // the headset keeps the lean path
    engine.renderer.xr.addEventListener('sessionend', () => setShadow(4096));
  }
  // Bumper stands on the tower deck behind-right of the chair (≈118° from straight ahead), turned to the student: the
  // strip spans ≈ −85°…+83° below the eyes, so anywhere further forward he would hide part of it or the cliff end
  await loadBumperModel({ env: ctx.lab.env });                // assets/bumper.glb (the procedural Bumper if it fails)
  ctx.bumper = createBumper(engine, audio);
  ctx.bumper.position.set(1.5, DECK_Y, -0.6); ctx.bumper.rotation.y = Math.atan2(-1.5, -0.8);
  ctx.lab.tower.add(ctx.bumper);
  ctx.bumper.traverse(o => { o.castShadow = false; });       // the cockpit lap stays inside the triangle budget
  { const cam = new THREE.Vector3(); ctx.bumper.userData.lookAt(() => engine.camera.getWorldPosition(cam)); }
  if (wantsFilm()) ctx.introVideo = createIntroVideo();   // preload while the set loads
  ctx.loco = createLocomotion(engine, input, { room: { x0: -1.7, x1: 1.7, z0: -1.7, z1: 1.7 }, blocks: [[-0.7, 0.7, -0.75, -0.15]] });
  for (const id of ['tower', 'pit']) if (ctx.lab.stationNodes[id]) ctx.loco.addStation(id, ctx.lab.stationNodes[id], ctx.lab.discs[id]);
  await ctx.loco.goTo('tower', { fade: false });
  await ui.fontsReady;
  $('enter').disabled = false; $('enter').textContent = 'כניסה במחשב';
  if (saved?.chapter && CH[saved.chapter] && saved.chapter !== CHAPTERS[0]) {
    $('resumeNote').hidden = false;
    $('resumeNote').firstChild.textContent = `נמצאה שמירה: ממשיכים מהפרק „${CH_NAMES[saved.chapter]}”. `;
  }
  if (navigator.xr && await navigator.xr.isSessionSupported('immersive-vr').catch(() => false)) $('enterVR').hidden = false;
}

/** Load the opening film only when the intro chapter will run and play it. */
function wantsFilm() {
  if (params.has('nogame') || params.has('fx') || (AUTO && !params.has('film'))) return false;
  const only = params.get('only');
  if (only) return only === 'intro';
  return !(saved?.chapter && CH[saved.chapter] && saved.chapter !== 'intro');
}

async function start(vr) {
  $('boot').hidden = true;
  audio.unlock();                 // inside the click: browsers only allow sound after a gesture
  if (!ctx.started) primeIntroVideo(ctx.introVideo);
  if (vr) {
    try {
      const session = await navigator.xr.requestSession('immersive-vr', { optionalFeatures: ['local-floor', 'bounded-floor'] });
      await engine.renderer.xr.setSession(session);
      session.addEventListener('end', () => { $('boot').hidden = false; });
      await ctx.loco.calibrated();          // seated height first: boards and cards are placed from the calibrated head
    } catch (e) { console.warn('VR session refused', e); $('boot').hidden = false; return; }
  } else if (!ctx.started) {
    $('hint').hidden = false;
    $('hint').textContent = 'גוררים כדי להסתכל · לחיצה כפולה לנעילת עכבר · W A S D';
    setTimeout(() => { $('hint').hidden = true; }, 6000);
  }
  if (ctx.started) return;        // re-entering VR after the headset slept: never start a second game
  ctx.started = true;
  if (params.has('fresh')) {        // "start over" is for this start only: a later refresh must find the save
    const u = new URL(location.href); u.searchParams.delete('fresh'); history.replaceState(null, '', u);
  }
  ui.wristMeter(game, { label: METER.label, max: METER.start, low: METER.low });
  ctx.ready = true;
  if (params.has('nogame')) return;
  if (params.get('fx') === 'drive') { driveSandbox().catch(err => console.error(err)); return; }
  runGame().catch(err => console.error(err));
}

/** ?fx=drive — drive the race car freely (no chapter). ?ride=on starts in the cockpit; desktop default = chase. */
async function driveSandbox() {
  ctx.drive = createDriveSession(ctx);
  await ctx.drive.view.setMode(params.get('ride') === 'on' || engine.isXR() ? 'cockpit' : 'chase');
  ctx.drive.start();
}

async function runGame() {
  const only = params.get('only');
  let list = only ? [only] : CHAPTERS.filter(id => CH[id]);
  if (!only && saved?.chapter && CH[saved.chapter] && game.loadSave()) {
    list = list.slice(list.indexOf(saved.chapter));
    game.spend(0);                // refresh the meter with the saved value
  }
  if (only) seedFor(only);
  for (const id of list) await runChapter(id);
  window.__gameDone = true;
}

/** State a chapter expects when run alone (?only=<id>): everything the earlier chapters would have recorded. */
function seedFor(id) {
  for (const prev of CHAPTERS.slice(0, CHAPTERS.indexOf(id))) skipFill(prev);
}

/** Teacher demo / ?only: a skipped chapter leaves the state as if played (results from the same science model). */
function skipFill(id) {
  const rng = makeRng(game.s.seed * 31 + 8);
  if (id === 'race') {
    game.s.flags.view ??= 'cockpit';
    game.s.reaction ??= { simple: [], falseStarts: 0 };
    if (!game.s.reaction.simple.length) game.s.reaction.simple = [0.28, 0.27, 0.29];
    game.s.reaction.mean ??= game.s.reaction.simple.reduce((a, b) => a + b, 0) / game.s.reaction.simple.length;
    game.s.flags.lapDone = true;
  }
  if (id === 'cliff') game.s.cliffTest ??= { verdict: 'skipped' };
  if (id === 'belt') game.s.flags.beltFirst ??= 'belt';
  for (const note of { belt: ['first'], force: ['second'], tyre: ['third', 'net'], ice: ['ice'], graph: ['graph'], surfaces: ['surfaces'] }[id] ?? []) ctx.law?.learn(note);
  if (id === 'plan') game.s.hypothesis ??= { pred: 'x2', graph: 'line' };
  if (id === 'strip') {
    game.s.plan = game.s.plan?.length ? game.s.plan : [30, 40, 60, 80, 110];
    for (const v of game.s.plan) {
      const have = (game.s.trials[v] || []).length;
      for (const r of cleanRuns(v, 'dry', rng, 3).slice(have)) game.addTrial(v, { value: r.distance, kmh: r.kmh, by: 'crew' }, { free: true });
    }
    game.s.flags.rodeAlong ??= false;
  }
  if (id === 'surfaces') {
    game.s.surfaceTrials ??= {};
    for (const sf of ['dry', 'wet', 'sand', 'oil']) game.s.surfaceTrials[sf] ??= cleanRuns(70, sf, rng, 3).map(r => ({ value: r.distance, kmh: r.kmh, valid: true }));
  }
}

async function runChapter(id) {
  for (;;) {
    game.setChapter(id);
    const scope = createScope(ctx); ctx.scope = scope;
    if (TEST) setTimeout(() => {            // per-chapter draw-call / triangle budget
      const { renderer, scene, camera } = engine;
      renderer.info.autoReset = false; renderer.info.reset(); renderer.render(scene, camera);
      (window.__budget ||= {})[id] = { calls: renderer.info.render.calls, tris: renderer.info.render.triangles };
      renderer.info.autoReset = true;
    }, 1500);
    // let a failure animation (ctx.pendingFx) finish before the chapter is torn down
    const offOver = game.on('gameover', () => setTimeout(async () => { await ctx.pendingFx; scope.abort(); }, 0));
    try {
      await CH[id].run(ctx, scope);
      offOver(); scope.cleanup();
      window.__chapterDone = id;
      return;
    } catch (e) {
      offOver(); scope.cleanup();
      if (!(e instanceof Abort)) throw e;
      if (scope.skipped) { audio.stop?.(); skipFill(id); window.__chapterDone = id; return; }
    }
    await gameOverPanel();
    game.restoreCheckpoint();
  }
}

async function gameOverPanel() {
  window.__gameOver = (window.__gameOver || 0) + 1;
  audio.sfx('alarm');
  const p = ui.panel({ w: 0.8, h: 0.34, name: 'gameover', draw(g, W, H) {
    ui.rr(g, 6, 6, W - 12, H - 12, 30); g.fillStyle = 'rgba(40,8,6,0.94)'; g.fill(); g.lineWidth = 8; g.strokeStyle = ui.C.bad; g.stroke();
    g.fillStyle = ui.C.ink; ui.fitText(g, 'נגמר!', { x: 30, y: H * 0.12, w: W - 60, h: H * 0.4, maxPx: H * 0.26, minPx: ui.minPx(900), font: ui.FONT, weight: 800 });
    g.fillStyle = ui.C.muted; ui.fitText(g, 'נחזור לתחילת הפרק ונתקן.', { x: 30, y: H * 0.56, w: W - 60, h: H * 0.3, maxPx: H * 0.13, minPx: ui.minPx(900), font: ui.FONT, weight: 500 });
  } });
  ui.inFront(p.mesh, 1.3, -0.05);
  const btn = ui.button3d('חזרה לנקודת השמירה', () => {}, { w: 0.44, h: 0.1 });
  ui.inFront(btn.mesh, 1.28, 0.22);
  const s = createScope(ctx);
  audio.say('gameover');
  await s.waitSelect(btn.mesh);
  p.dispose(); btn.dispose();
  await engine.fade(1, 400);
  await engine.fade(0, 600);
}

$('enter').addEventListener('click', () => start(false));
$('enterVR').addEventListener('click', () => start(true));
boot().catch(err => { console.error(err); $('enter').textContent = 'שגיאה בטעינה'; });
