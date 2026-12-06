import { bearing, compassX, worldToMinimap, metersLabel } from '../src/core/ui-b.js';
import * as D from '../src/engine/draw.js';
import { WORLD, VIEW, moveTopDown, cameraFor, drawWorld, drawMiniWorld } from '../src/engine/ui-b-world.js';
import { stat } from '../src/engine/ui-b-draw.js';

const GOAL = { x: 760, y: 120 };
const START = { x: 140, y: 420 };
const SPEED = 3.4;
const STRIP = { x: 60, y: 28, w: 200, h: 16, fov: 180 };
const MINI = { x: 216, y: 120, w: 96, h: 54 };
const PX_PER_M = 4;
// 같은 입력: 위 → 오른쪽 → 위 → 오른쪽
const PATH = [[0, 30, 'up'], [30, 130, 'right'], [130, 170, 'up'], [170, 220, 'right']];

export default {
  id: 'ui-minimap-compass',
  keys: ['up', 'right'],
  frames: 230,
  variants: [
    { label: 'OFF', sub: '화면에 보이는 것만', params: { hud: false } },
    { label: 'ON', sub: '위: 나침반 띠, 오른쪽 아래: 미니맵', params: { hud: true } },
  ],
  input: (f) => {
    const seg = PATH.find(([a, b]) => f >= a && f < b);
    return seg ? { [seg[2]]: true } : {};
  },
  init: () => ({ x: START.x, y: START.y, heading: 0 }),
  update(s, inp) { moveTopDown(s, inp, SPEED); },
  trace: (s) => ({ x: Math.round(s.x), y: Math.round(s.y), heading: s.heading, goal: bearing(s, GOAL) }),
  draw(ctx, s, { assets, params }) {
    const cam = cameraFor(s);
    drawWorld(ctx, cam);
    D.sprite(ctx, assets.tower, GOAL.x - cam.x, GOAL.y - cam.y + 30, 60);
    D.sprite(ctx, assets.hero, s.x - cam.x, s.y - cam.y + 10, 24, { flip: s.heading > 180 });
    const goalOn = Math.abs(GOAL.x - cam.x - VIEW.w / 2) < VIEW.w / 2 && Math.abs(GOAL.y - cam.y - VIEW.h / 2) < VIEW.h / 2;
    if (!params.hud) {
      stat(ctx, goalOn ? '탑이 보인다' : '탑 방향: 알 수 없음', 8, 170, goalOn);
      return;
    }
    compass(ctx, s.heading, bearing(s, GOAL));
    // 미니맵: 월드 전체, 주인공, 지금 보이는 범위, 목표
    drawMiniWorld(ctx, MINI);
    ctx.strokeStyle = D.C.white; ctx.lineWidth = 1;
    const v0 = worldToMinimap(cam, WORLD, MINI);
    ctx.strokeRect(v0.x + 0.5, v0.y + 0.5, (VIEW.w / WORLD.w) * MINI.w, (VIEW.h / WORLD.h) * MINI.h);
    const g = worldToMinimap(GOAL, WORLD, MINI);
    ctx.fillStyle = D.C.accent; ctx.beginPath(); ctx.moveTo(g.x, g.y - 5); ctx.lineTo(g.x + 4, g.y); ctx.lineTo(g.x, g.y + 5); ctx.lineTo(g.x - 4, g.y); ctx.closePath(); ctx.fill();
    const h = worldToMinimap(s, WORLD, MINI);
    ctx.fillStyle = D.C.off; ctx.beginPath(); ctx.arc(h.x, h.y, 3, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = D.C.ink; ctx.lineWidth = 2; ctx.strokeRect(MINI.x - 1, MINI.y - 1, MINI.w + 2, MINI.h + 2); ctx.lineWidth = 1;
    stat(ctx, `탑까지 ${metersLabel(s, GOAL, PX_PER_M)}`, 8, 170, true);
  },
};

// 나침반 띠: 가운데가 바라보는 방향, 노란 마름모가 목표
function compass(ctx, heading, goal) {
  const { x, y, w, h, fov } = STRIP;
  ctx.fillStyle = 'rgba(27,31,39,0.75)'; D.roundRect(ctx, x, y, w, h, 4); ctx.fill();
  ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
  for (let b = 0; b < 360; b += 15) {
    const c = compassX(b, heading, w, fov);
    if (c.clamped) continue;
    const name = { 0: '북', 90: '동', 180: '남', 270: '서' }[b];
    if (name) D.text(ctx, name, x + c.x, y + h / 2, { size: 9, color: D.C.white, align: 'center' });
    else { ctx.fillStyle = 'rgba(255,255,255,0.5)'; ctx.fillRect(x + c.x, y + (b % 45 ? 10 : 6), 1, b % 45 ? 4 : 8); }
  }
  ctx.restore();
  const m = compassX(goal, heading, w, fov);
  ctx.fillStyle = D.C.accent;
  const gx = x + Math.max(5, Math.min(w - 5, m.x));
  ctx.beginPath(); ctx.moveTo(gx, y + h + 7); ctx.lineTo(gx + 5, y + h + 1); ctx.lineTo(gx - 5, y + h + 1); ctx.closePath(); ctx.fill();
  D.text(ctx, '탑', gx, y + h + 13, { size: 9, color: D.C.ink, bg: D.C.accent, align: 'center', pad: 2 });
  ctx.fillStyle = D.C.white; ctx.fillRect(x + w / 2 - 1, y - 2, 2, 4);
}
