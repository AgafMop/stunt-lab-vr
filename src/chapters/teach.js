// Teaching at the student's pace — shared by every chapter (2026-12 teacher review):
//   ask()       a question until it is answered right; every wrong answer gets a written explanation and another try
//   explain()   that written explanation, on its own (the older question loops use it too)
//   play()      a demonstration with a pause button; watch() = play, then "go on / show again"
//   steps()     a demonstration in steps: next / back
//   conclude()  the stage's written conclusion; it waits for the student, and stays readable in "מה למדנו"
// ?auto answers everything right; ?auto&wrongfirst answers each question wrong once first.
import * as THREE from 'three';
import { board } from './kit.js';
import { choose } from './stripKit.js';
import { LAWS, NOTES } from '../game/script.js';

const _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion();
const VD = 1.2;                                              // A_board is 1.2 m from the chair
const quiet = p => p.catch(() => {});                        // a line that is not awaited must not outlive the chapter loudly

/** Buttons in a row on `g` (first = right). items: [value, label, style?]. Resolves the value; ?auto presses `auto`. */
export async function buttons(ctx, scope, g, items, { y = 0, w = 0.3, auto = items[0][0], glow = true } = {}) {
  let pick; const picked = new Promise(r => { pick = r; });
  const bs = items.map(([v, label, style = 'primary']) => scope.add(ctx.ui.button3d(label, () => { ctx.audio.sfx('click'); pick(v); }, { w, h: 0.09, viewDist: VD, style })));
  bs.forEach((b, i) => { b.mesh.position.set(((items.length - 1) / 2 - i) * (w + 0.05), y, 0.01); g.add(b.mesh); });
  const off = glow ? ctx.attention?.(bs[0].mesh) ?? (() => {}) : () => {}; scope.add(off);
  if (ctx.auto) setTimeout(() => ctx.input.select(bs[items.findIndex(([v]) => v === auto)].mesh), Number(ctx.params?.get('dwell')) || 300);   // ?dwell=ms: the look tests
  const v = await scope.guard(picked);
  off(); for (const b of bs) b.dispose();
  return v;
}

/** A card with a heading and a text. */
function textCard(ctx, scope, { name, title, text, color, w = 0.94, h = 0.4 }) {
  const { ui } = ctx;
  return scope.add(ui.panel({ w, h, name, viewDist: VD, draw(c, W, H) {
    ui.rr(c, 6, 6, W - 12, H - 12, 28); c.fillStyle = ui.C.bg; c.fill(); c.lineWidth = 6; c.strokeStyle = color; c.stroke();
    const mp = ui.minPx(900, VD), top = 58;
    c.fillStyle = color; ui.fitText(c, title, { x: 30, y: 16, w: W - 60, h: top - 8, maxPx: 40, minPx: mp, font: ui.FONT, weight: 800, align: 'right' });
    c.fillStyle = ui.C.ink; ui.fitText(c, text, { x: 30, y: top + 14, w: W - 60, h: H - top - 34, maxPx: 38, minPx: mp, font: ui.FONT, weight: 600, align: 'right' });
  } }));
}

/** A text to read is open: the desktop notebook card in the corner steps aside (ui/resultsBoard.js). */
function reading(ctx, scope, on) { ctx.reading = !!on; if (on) scope.add(() => { ctx.reading = false; }); }

/** A heading, a few points and one button, waiting for the student (the race's "why" and "what happened"). */
export async function pointsCard(ctx, scope, { name, task, title, intro = null, points, end = null, button }) {
  const { ui } = ctx;
  ctx.task?.set(task);
  const g = board(ctx, scope, 'A_board');
  const lines = [...(intro ? [[intro, '#EEF2F8']] : []), ...points.map(p => ['• ' + p, '#EEF2F8']), ...(end ? [[end, '#9FB0C8']] : [])];
  const card = scope.add(ui.panel({ w: 0.96, h: 0.46, name, viewDist: VD, draw(c, W, H) {
    ui.rr(c, 6, 6, W - 12, H - 12, 28); c.fillStyle = ui.C.bg; c.fill(); c.lineWidth = 6; c.strokeStyle = '#FFB347'; c.stroke();
    const mp = ui.minPx(900, VD), lh = (H - 84) / lines.length;
    c.fillStyle = '#FFB347'; ui.fitText(c, title, { x: 30, y: 14, w: W - 60, h: 52, maxPx: 42, minPx: mp, font: ui.FONT, weight: 800, align: 'right' });
    lines.forEach(([t, col], i) => { c.fillStyle = col; ui.fitText(c, t, { x: 30, y: 70 + i * lh, w: W - 60, h: lh - 4, maxPx: 34, minPx: mp, font: ui.FONT, weight: 600, align: 'right' }); });
  } }));
  card.mesh.position.set(0, 0.04, 0); g.add(card.mesh);
  await buttons(ctx, scope, g, [['ok', button]], { y: -0.26 });
  card.dispose(); g.removeFromParent();
}

/** Why the answer was wrong, in writing, until the student presses "try again". hide: a board that makes room for it;
 *  say: a recorded line that goes with it. */
export async function explain(ctx, scope, text, { hide = null, say = null, title = 'לא מדויק. הנה הסיבה:', button = 'נסו שוב' } = {}) {
  (ctx.explained ||= []).push(text);                          // the tests read it
  ctx.audio.sfx('no');
  const was = hide?.visible; if (hide) hide.visible = false;
  reading(ctx, scope, 1);
  const g = board(ctx, scope, 'A_board');
  const card = textCard(ctx, scope, { name: 'explain', title, text, color: '#FFB347', h: 0.34 });
  card.mesh.position.set(0, 0.08, 0); g.add(card.mesh);
  if (say) quiet(scope.say(say));
  await buttons(ctx, scope, g, [['again', button]], { y: -0.16 });
  card.dispose(); g.removeFromParent();
  reading(ctx, scope, 0);
  if (hide) hide.visible = was;
}

/** One question until it is right. items: [value, label]; why: { value: text }; decision: counts for the stars.
 *  Resolves the number of tries. free: no right answer (a guess) — resolves the value. */
export async function ask(ctx, scope, { id, question, items, right, why = {}, free = false, decision = true, w = null, say = null }) {
  const { ui, game } = ctx;
  ctx.task?.set(id);
  if (say) quiet(scope.say(say));
  const g = board(ctx, scope, 'A_board');
  const q = scope.add(ui.panel({ w: 0.94, h: 0.17, name: 'question', viewDist: VD, draw(c, W, H) {
    ui.rr(c, 4, 4, W - 8, H - 8, 22); c.fillStyle = 'rgba(14,20,30,0.97)'; c.fill(); c.lineWidth = 4; c.strokeStyle = '#3a4c6a'; c.stroke();
    c.fillStyle = '#EEF2F8'; ui.fitText(c, question, { x: 22, y: 8, w: W - 44, h: H - 16, maxPx: 38, minPx: ui.minPx(900, VD), font: ui.FONT, weight: 700 });
  } }));
  q.mesh.position.set(0, 0.13, 0.01); g.add(q.mesh);
  let tries = 0, v;
  for (;;) {
    tries++;
    v = await choose(ctx, scope, g, items, free ? items[0][0] : right, { w: w ?? (items.length > 2 ? 0.3 : 0.4), h: 0.12, y: -0.05 });
    if (free || v === right) break;
    await explain(ctx, scope, why[v], { hide: g });
  }
  ctx.audio.sfx(free ? 'click' : 'ok');
  q.dispose(); g.removeFromParent();
  if (free) return v;
  (game.s.flags.lawTries ??= {})[id] = tries;
  if (decision) game.markDecision(tries === 1);
  return tries;
}

/** The stage's written conclusion: "go on", or "show again" when there is something to replay. */
export async function conclude(ctx, scope, id, { replay = null, task = 'law_read' } = {}) {
  const e = LAWS[id] ?? NOTES[id];
  ctx.law?.learn(id);
  for (;;) {
    reading(ctx, scope, 1);
    ctx.task?.set(task);
    const g = board(ctx, scope, 'A_board');
    const card = textCard(ctx, scope, { name: 'conclusion', title: `המסקנה: ${e.title}`, text: e.conclusion, color: '#7CFF9B', h: 0.4 });
    card.mesh.position.set(0, 0.06, 0); g.add(card.mesh);
    const v = await buttons(ctx, scope, g, [['next', 'המשך'], ...(replay ? [['again', 'הצג שוב', 'alt']] : [])], { y: -0.21 });
    card.dispose(); g.removeFromParent(); reading(ctx, scope, 0);
    if (v === 'next') return;
    await replay();
  }
}

/** Where a demonstration's own controls live: at the eyes' height, over the horizon — the demonstration is below it. */
function controls(ctx, scope) {
  const g = board(ctx, scope, 'A_board', [0, 0.11, 0]); g.name = 'demoControls';
  return g;
}

/** Run tick(t, dt) from `from` to `to` (seconds of the demonstration); rate: its speed, or rate(t).
 *  A button (Space on the keyboard) stops and continues it. */
export async function play(ctx, scope, { from = 0, to, rate = 1, tick }) {
  const { engine } = ctx, d = ctx.demo_ ??= { plays: 0 };
  Object.assign(d, { t: from, to, running: true, paused: false }); d.plays++;
  const LABEL = { go: '⏸ עצרו', stop: '▶ המשיכו' };
  let b3 = null, g = null, el = null;
  const draw = () => {
    if (el) el.textContent = d.paused ? LABEL.stop : LABEL.go;
    if (g) { b3?.dispose(); b3 = ctx.ui.button3d(d.paused ? LABEL.stop : LABEL.go, toggle, { w: 0.28, h: 0.09, viewDist: VD, style: 'alt' }); g.add(b3.mesh); }
  };
  const toggle = () => { d.paused = !d.paused; ctx.audio.sfx('click'); setTimeout(draw, 0); };   // not inside its own click
  const key = e => { if (e.code === 'Space' && !e.repeat) { e.preventDefault(); toggle(); } };
  if (engine.isXR()) g = controls(ctx, scope);
  else {
    el = document.createElement('button'); el.id = 'demoPause'; el.type = 'button'; el.className = 'btn alt';
    el.style.cssText = 'position:fixed;right:18px;bottom:18px;z-index:7;font-size:17px;padding:10px 22px';
    el.addEventListener('click', e => { e.stopPropagation(); el.blur(); toggle(); });
    document.body.append(el); addEventListener('keydown', key);
  }
  const clean = () => { el?.remove(); removeEventListener('keydown', key); b3?.dispose(); b3 = null; g?.removeFromParent(); g = null; el = null; d.running = false; };
  scope.add(clean); draw(); tick(from, 0);
  await scope.guard(new Promise(res => {
    const off = engine.onFrame(dt => {
      const h = d.paused ? 0 : Math.min(dt, 0.1) * ctx.animSpeed * (typeof rate === 'function' ? rate(d.t) : rate);
      d.t = Math.min(to, d.t + h); tick(d.t, h);
      if (d.t >= to) { off(); res(); }
    });
    scope.add(off);
  }));
  clean();
}

/** A demonstration, then "go on / show again" while its last picture stays. */
export async function watch(ctx, scope, run) {
  for (;;) {
    ctx.task?.set('law_watch');
    await run();
    ctx.task?.set('law_read');
    const g = controls(ctx, scope);
    const v = await buttons(ctx, scope, g, [['next', 'המשך'], ['again', 'הצג שוב', 'alt']]);
    g.removeFromParent();
    if (v === 'next') return;
  }
}

/** Steps at the student's pace: show(i) draws step i, its caption above "next / back". */
export async function steps(ctx, scope, captions, show) {
  const { ui } = ctx;
  ctx.task?.set('law_steps');
  for (let i = 0; i < captions.length;) {
    ctx.stepAt = i; show(i);
    const g = controls(ctx, scope);
    const cap = scope.add(ui.panel({ w: 0.94, h: 0.13, name: 'stepCaption', viewDist: VD, draw(c, W, H) {
      ui.rr(c, 4, 4, W - 8, H - 8, 22); c.fillStyle = 'rgba(10,14,22,0.94)'; c.fill(); c.lineWidth = 4; c.strokeStyle = '#FFB347'; c.stroke();
      c.fillStyle = '#EEF2F8'; ui.fitText(c, captions[i], { x: 22, y: 6, w: W - 44, h: H - 12, maxPx: 36, minPx: ui.minPx(900, VD), font: ui.FONT, weight: 700 });
    } }));
    cap.mesh.position.set(0, 0.03, 0); g.add(cap.mesh);
    const v = await buttons(ctx, scope, g, [[1, 'הבא'], ...(i ? [[-1, 'הקודם', 'alt']] : [])], { y: -0.09 });
    cap.dispose(); g.removeFromParent();
    i += v;
  }
}

// ---------- what the demonstrations are drawn with ----------
/** A thick arrow (a real mesh: lines are always 1 px). Points along +x of its group; set(length) — 0 hides it. */
export function forceArrow(color, thick = 0.12) {
  const g = new THREE.Group(); g.name = 'forceArrow';
  const mat = new THREE.MeshBasicMaterial({ color, toneMapped: false });
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(thick, thick, 1, 14), mat), tip = new THREE.Mesh(new THREE.ConeGeometry(thick * 2.3, thick * 4.6, 18), mat);
  shaft.rotation.z = tip.rotation.z = -Math.PI / 2; g.add(shaft, tip);
  /** len > 0: toward +x, < 0: toward −x. */
  g.userData.set = len => {
    const L = Math.abs(len), head = Math.min(thick * 4.6, L * 0.6), body = L - head;
    g.visible = L > 0.01; if (!g.visible) return;
    g.rotation.y = len < 0 ? Math.PI : 0;
    shaft.scale.y = Math.max(0.001, body); shaft.position.x = body / 2;
    tip.scale.setScalar(head / (thick * 4.6)); tip.position.x = body + head / 2;
  };
  g.userData.set(0);
  return g;
}

/** A label in the scene, `dist` m from the student, 1–2 short lines; set(lines) redraws only when they change. */
export function tag(ctx, scope, { w, h, dist, name = 'tag', color = '#FFB347' }) {
  const { ui } = ctx, ppm = Math.round(1100 / dist);
  let key = '', lines = [];
  const p = scope.add(ui.panel({ w, h, ppm, viewDist: dist, name, draw(c, W, H) {
    if (!lines.length) return;
    const pad = H * 0.06, n = lines.length, lh = (H - 4 * pad) / n;
    ui.rr(c, 3, 3, W - 6, H - 6, H * 0.16); c.fillStyle = 'rgba(10,14,22,0.92)'; c.fill(); c.lineWidth = 4; c.strokeStyle = color; c.stroke();
    lines.forEach((t, i) => { c.fillStyle = i ? '#EEF2F8' : color; ui.fitText(c, t, { x: pad * 3, y: 2 * pad + i * lh, w: W - pad * 6, h: lh, maxPx: lh * 0.8, minPx: ui.minPx(ppm, dist), font: ui.FONT, weight: 700 }); });
  } }));
  p.mesh.visible = false;
  return { mesh: p.mesh,
    /** Turn to the student: straight on the screen of a computer, toward the chair in the headset. */
    face() { if (ctx.engine.isXR()) p.mesh.lookAt(0, 7.17, -1.4); else { p.mesh.parent.getWorldQuaternion(_q).invert(); p.mesh.quaternion.copy(_q).multiply(ctx.engine.camera.getWorldQuaternion(_q2)); } },
    set(...l) { const k = l.join('|'); if (k === key) return; key = k; lines = l.filter(Boolean); p.mesh.visible = lines.length > 0; p.redraw(); } };
}
