import { placeCrumbs, nearestVisible } from '../src/core/fun-c.js';
import * as D from '../src/engine/draw.js';
import { card, dot } from '../src/engine/fun-c-ui.js';

const START = { x: 24, y: 152 };
const DOOR = { x: 294, y: 40 };
const VIEW = 56; // 가상의 플레이어가 둘러보는 거리
const SPEED = 2;
const ROUTE = [START, { x: 110, y: 152 }, { x: 110, y: 74 }, { x: 236, y: 74 }, DOOR];
const CRUMBS = placeCrumbs(ROUTE, 22).filter((c) => Math.hypot(c.x - DOOR.x, c.y - DOOR.y) > 12);
// 단서가 없을 때 가상의 플레이어가 둘러보는 순서 (두 패널 같음)
const WANDER = [{ x: 150, y: 160 }, { x: 296, y: 160 }, { x: 196, y: 116 }, { x: 34, y: 40 }, { x: 160, y: 26 }, { x: 250, y: 30 }];
const TREES = [[262, 24], [270, 86], [312, 70], [200, 40], [60, 100], [176, 136]];

export default {
  id: 'fun-breadcrumb',
  keys: [],
  frames: 260,
  variants: [
    { label: 'OFF', sub: '단서 없음', params: { crumbs: false } },
    { label: 'ON', sub: '문까지 동전을 22px 간격으로', params: { crumbs: true } },
  ],
  init: ({ params }) => ({ p: { ...START }, crumbs: params.crumbs ? CRUMBS.map((c) => ({ ...c })) : [], got: 0, wander: 0, pause: 0, arrived: null, face: 1, steps: [] }),
  update(s, inp, { frame }) {
    if (s.arrived !== null) return;
    if (s.pause > 0) { s.pause--; return; }
    // 보이는 단서가 있으면 단서로, 없고 문이 보이면 문으로, 둘 다 없으면 둘러보기
    const doorSeen = Math.hypot(DOOR.x - s.p.x, DOOR.y - s.p.y) <= VIEW;
    const crumb = nearestVisible(s.p, s.crumbs, VIEW);
    const target = crumb || (doorSeen ? DOOR : WANDER[Math.min(s.wander, WANDER.length - 1)]);
    const dx = target.x - s.p.x, dy = target.y - s.p.y, d = Math.hypot(dx, dy);
    if (d <= SPEED) {
      s.p = { x: target.x, y: target.y };
      if (target === DOOR) { s.arrived = frame; D.popup(s, `문 도착 ${(frame / 60).toFixed(1)}초`, 240, 64, D.C.on, 300); }
      else if (target === crumb) { s.crumbs = s.crumbs.filter((c) => c !== crumb); s.got++; }
      else { s.wander++; s.pause = 16; D.popup(s, '막다른 곳?', Math.min(280, Math.max(40, s.p.x)), s.p.y - 22, D.C.off, 30); }
    } else {
      s.p.x += (dx / d) * SPEED; s.p.y += (dy / d) * SPEED;
      if (Math.abs(dx) > 0.5) s.face = Math.sign(dx);
    }
    if (frame % 6 === 0) s.steps.push({ x: s.p.x, y: s.p.y });
  },
  trace: (s) => `${Math.round(s.p.x)},${Math.round(s.p.y)} got=${s.got} arrived=${s.arrived}`,
  draw(ctx, s, { assets, params, frame }) {
    ctx.fillStyle = '#a7d98d'; ctx.fillRect(0, 0, D.PANEL_W, D.PANEL_H);
    ctx.fillStyle = '#97cd7c';
    for (const [x, y, w] of [[30, 60, 50], [140, 20, 40], [220, 130, 60], [90, 120, 30]]) { D.roundRect(ctx, x, y, w, 18, 9); ctx.fill(); }
    // 숨은 문
    ctx.fillStyle = '#6b4329'; D.roundRect(ctx, DOOR.x - 9, DOOR.y - 16, 18, 24, 8); ctx.fill();
    ctx.fillStyle = '#ffd34d'; ctx.fillRect(DOOR.x + 3, DOOR.y - 3, 2, 2);
    D.text(ctx, '문', DOOR.x, DOOR.y + 16, { size: 9, color: D.C.white, bg: '#6b4329', align: 'center' });
    for (const [x, y] of TREES) D.sprite(ctx, assets.tree, x, y + 14, 34);
    D.trail(ctx, s.steps, 'rgba(27,31,39,0.3)');
    for (const c of s.crumbs) { dot(ctx, c.x, c.y, 4, '#b8860b'); dot(ctx, c.x, c.y, 3, '#ffd34d'); }
    // 둘러보는 거리
    ctx.save(); ctx.strokeStyle = 'rgba(27,31,39,0.35)'; ctx.setLineDash([3, 3]);
    ctx.beginPath(); ctx.arc(s.p.x, s.p.y, VIEW, 0, 7); ctx.stroke(); ctx.restore();
    D.sprite(ctx, assets.hero, s.p.x, s.p.y + 9, 22, { flip: s.face < 0 });
    card(ctx, 8, 24, 136, 32);
    const t = ((s.arrived ?? frame) / 60).toFixed(1);
    D.text(ctx, s.arrived !== null ? `문 찾음: ${t}초` : `문 찾는 중: ${t}초`, 14, 34, { size: 10, weight: 800, color: s.arrived !== null ? D.C.on : D.C.off });
    D.text(ctx, params.crumbs ? `주운 동전 ${s.got}/${CRUMBS.length} · 막다른 곳 ${s.wander}` : `막다른 곳 ${s.wander}번`, 14, 48, { size: 9 });
    D.text(ctx, '가상의 플레이어', 8, 66, { size: 9, color: D.C.white, bg: 'rgba(27,31,39,0.6)' });
    D.drawPopups(ctx, s);
  },
};
