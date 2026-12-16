// The written law, on the screen for the whole activity, and "what we learned" for later (2026-12 teacher review: the
// laws went by too fast and could not be read again).
//   desktop — DOM: the law card on the left; a "מה למדנו" button (bottom-left) opens every conclusion so far
//   headset — the law card is the mirror image of the task card (44° right, 9° up: beside the boards, under the
//             subtitles' band); what was learned hangs further right (90°), past the results board
import * as THREE from 'three';
import { LAWS, NOTES } from '../game/script.js';
import { DECK_Y } from '../world/layout.js';

const CSS = `
#lawCard { position:fixed; left:14px; top:86px; z-index:6; width:min(300px, 24vw); background:rgba(10,14,22,.93); border:2px solid #3CC4BC; border-radius:14px; padding:12px 16px; color:#EEF2F8; text-align:right; pointer-events:none; }
#lawCard b { display:block; color:#3CC4BC; font-size:16px; margin-bottom:4px; } #lawCard p { margin:0; font-size:18px; line-height:1.5; font-weight:600; }
#learnedBtn { position:fixed; left:14px; bottom:62px; z-index:7; font-size:15px; padding:8px 16px; }
#learnedCard { position:fixed; left:14px; bottom:112px; z-index:8; width:min(440px, calc(100vw - 28px)); max-height:62vh; overflow:auto; background:rgba(10,14,22,.97); border:2px solid #3CC4BC; border-radius:14px; padding:14px 18px; color:#EEF2F8; text-align:right; }
#learnedCard h2 { margin:0 0 8px; font-size:20px; color:#3CC4BC; } #learnedCard h3 { margin:12px 0 2px; font-size:16px; color:#FFB347; } #learnedCard p { margin:0 0 4px; font-size:16px; line-height:1.5; }`;

const entry = id => LAWS[id] ?? NOTES[id];

export function createLawCard(ctx) {
  const { engine, ui, game } = ctx;
  let law = null;
  // ---- desktop ----
  const style = document.createElement('style'); style.textContent = CSS; document.head.append(style);
  const el = (tag, id) => { const e = document.createElement(tag); e.id = id; e.hidden = true; document.body.append(e); return e; };
  const card = el('div', 'lawCard'), btn = el('button', 'learnedBtn'), list = el('div', 'learnedCard');
  card.setAttribute('role', 'note');
  btn.type = 'button'; btn.className = 'btn alt'; btn.textContent = 'מה למדנו'; btn.setAttribute('aria-expanded', 'false');
  const open = v => { list.hidden = !v; btn.setAttribute('aria-expanded', String(v)); };
  btn.addEventListener('click', e => { e.stopPropagation(); btn.blur(); open(list.hidden); });
  const add = (parent, tag, text) => { const e = document.createElement(tag); e.textContent = text; parent.append(e); };
  // ---- headset ----
  const eye = new THREE.Vector3(0, DECK_Y + 1.17, -1.4);
  const homeAt = (deg, up, dist) => {
    const g = new THREE.Group(), a = deg * Math.PI / 180, e = up * Math.PI / 180;
    g.position.set(Math.sin(a) * Math.cos(e) * dist, eye.y + Math.sin(e) * dist, eye.z - Math.cos(a) * Math.cos(e) * dist);
    ctx.lab.root.add(g); g.lookAt(eye); return g;
  };
  const frame = (c, W, H) => { ui.rr(c, 4, 4, W - 8, H - 8, 26); c.fillStyle = 'rgba(10,14,22,0.94)'; c.fill(); c.lineWidth = 5; c.strokeStyle = '#3CC4BC'; c.stroke(); };
  const mp = ui.minPx(900, 1.25);
  const p = ui.panel({ w: 0.62, h: 0.32, ppm: 900, viewDist: 1.25, name: 'lawCard', draw(c, W, H) {
    if (!law) return; frame(c, W, H);
    c.fillStyle = '#3CC4BC'; ui.fitText(c, LAWS[law].title, { x: 24, y: 10, w: W - 48, h: H * 0.2, maxPx: H * 0.14, minPx: mp, font: ui.FONT, align: 'right' });
    c.fillStyle = '#EEF2F8'; ui.fitText(c, LAWS[law].text, { x: 24, y: H * 0.23, w: W - 48, h: H * 0.72, maxPx: H * 0.125, minPx: mp, font: ui.FONT, weight: 600, align: 'right' });
  } });
  const learned = () => (game.s.learned ?? []).filter(entry);
  const q = ui.panel({ w: 0.86, h: 0.44, ppm: 900, viewDist: 1.25, name: 'learned', draw(c, W, H) {
    const ids = learned(); if (!ids.length) return; frame(c, W, H);
    c.fillStyle = '#3CC4BC'; ui.fitText(c, 'מה למדנו', { x: 24, y: 10, w: W - 48, h: 44, maxPx: 36, minPx: mp, font: ui.FONT, align: 'right' });
    ids.forEach((id, i) => { c.fillStyle = '#EEF2F8'; ui.fitText(c, entry(id).short, { x: 24, y: 58 + i * 46, w: W - 48, h: 44, maxPx: 30, minPx: mp, font: ui.FONT, weight: 600, align: 'right' }); });
  } });
  p.mesh.visible = q.mesh.visible = false;
  homeAt(44, 9, 1.25).add(p.mesh); homeAt(92, 9, 1.25).add(q.mesh);

  const refresh = () => {
    card.replaceChildren(); if (law) { add(card, 'b', LAWS[law].title); add(card, 'p', LAWS[law].text); }
    list.replaceChildren(); add(list, 'h2', 'מה למדנו');
    for (const id of learned()) { add(list, 'h3', entry(id).title); if (LAWS[id]) add(list, 'p', LAWS[id].text); add(list, 'p', entry(id).conclusion); }
    p.redraw(); q.redraw();
  };
  game.on('chapter', refresh);
  engine.onFrame(() => {
    const xr = engine.isXR(), away = ctx.loco?.following || ctx.drive || ctx.introPhase === 'video';   // in a car / the film: nothing on the tower
    card.hidden = xr || !law; p.mesh.visible = xr && !!law && !away;
    const any = learned().length > 0 && !away && !!ctx.started;
    btn.hidden = xr || !any; if (btn.hidden && !list.hidden) open(false);
    q.mesh.visible = xr && any;
  });
  return {
    show(id) { law = id; refresh(); },
    hide() { law = null; refresh(); },
    /** The stage's written conclusion goes into "what we learned" (saved with the game). */
    learn(id) { game.s.learned ??= []; if (!game.s.learned.includes(id)) game.s.learned.push(id); game.save(); refresh(); },
  };
}
