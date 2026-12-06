import * as D from '../src/engine/draw.js';
import { tag, step, mix } from '../src/engine/light-c-ui.js';
import { floorShadow } from '../src/core/light-c.js';

const LIGHT_Y = 30, FLOOR = 146, PLANK_W = 50;
const LIT = [255, 226, 150], DARK = [44, 48, 62];
// 가림판 높이: 바닥 가까이(116) 머물다 → 광원 쪽(62)으로 올라가 머물다 → 다시 내려옴
const plankY = (f) => {
  const k = (f % 240);
  const e = (u) => (u < 0.5 ? 2 * u * u : 1 - 2 * (1 - u) * (1 - u));
  if (k < 40) return 116;
  if (k < 110) return 116 - 54 * e((k - 40) / 70);
  if (k < 160) return 62;
  return 62 + 54 * e(Math.min(1, (k - 160) / 70));
};

export default {
  id: 'light-area',
  keys: [],
  frames: 240,
  variants: [
    { label: 'OFF', sub: '점광원: 한 점에서 빛이 나옴', params: { w: 0 } },
    { label: 'ON', sub: '면광원: 폭 60px 형광등', params: { w: 60 } },
  ],
  init: ({ params }) => measure({ f: 0 }, params),
  update(s, inp, { frame, params }) { s.f = frame; measure(s, params); },
  trace: (s) => ({ y: Math.round(s.plank.y), pen: s.shadow.penumbra }),
  draw(ctx, s, { params }) {
    ctx.fillStyle = '#1d2230'; ctx.fillRect(0, 0, D.PANEL_W, D.PANEL_H);
    ctx.fillStyle = '#262c3c'; ctx.fillRect(0, 22, D.PANEL_W, FLOOR - 22);
    const L = s.light, P = s.plank;
    // 경계 광선: 광원 양끝 → 가림판 양끝 → 바닥
    const toFloor = (lx, px) => lx + (px - lx) * (FLOOR - LIGHT_Y) / (P.y - LIGHT_Y);
    const l0 = L.x - L.w / 2, l1 = L.x + L.w / 2;
    ctx.lineWidth = 1;
    ctx.setLineDash([3, 3]);
    for (const [lx, px, col] of [[l1, P.x0, '#ffd34d'], [l0, P.x1, '#ffd34d'], [l0, P.x0, 'rgba(255,211,77,0.55)'], [l1, P.x1, 'rgba(255,211,77,0.55)']]) {
      ctx.strokeStyle = col; ctx.beginPath(); ctx.moveTo(lx, LIGHT_Y); ctx.lineTo(toFloor(lx, px), FLOOR); ctx.stroke();
    }
    ctx.setLineDash([]);
    // 바닥: 칸마다 빛이 닿는 비율
    s.shadow.vis.forEach((v, x) => { ctx.fillStyle = mix(DARK, LIT, step(v, 8)); ctx.fillRect(x, FLOOR, 1, 22); });
    ctx.fillStyle = '#141824'; ctx.fillRect(0, FLOOR + 22, D.PANEL_W, D.PANEL_H - FLOOR - 22);
    // 광원
    ctx.fillStyle = '#3a4152'; ctx.fillRect(0, 18, D.PANEL_W, 6);
    ctx.fillStyle = '#fff4c2';
    if (L.w > 0) { D.roundRect(ctx, l0, LIGHT_Y - 3, L.w, 6, 3); ctx.fill(); }
    else { ctx.beginPath(); ctx.arc(L.x, LIGHT_Y, 4, 0, 7); ctx.fill(); }
    // 가림판
    ctx.fillStyle = D.C.dirt; ctx.fillRect(P.x0, P.y - 3, PLANK_W, 6);
    ctx.fillStyle = D.C.dirtDark; ctx.fillRect(P.x0, P.y + 1, PLANK_W, 2);
    // 반그림자 표시 (오른쪽 가장자리)
    const pen = s.shadow.penumbra;
    const r0 = toFloor(l1, P.x1), r1 = toFloor(l0, P.x1);
    const good = pen > 0;
    if (good) {
      ctx.fillStyle = D.C.on; ctx.fillRect(r0, FLOOR + 24, r1 - r0, 3);
    } else {
      ctx.fillStyle = D.C.off; ctx.fillRect(r0 - 1, FLOOR + 22, 3, 8);
    }
    const lx = Math.min(D.PANEL_W - 60, Math.max(60, (r0 + r1) / 2));
    D.text(ctx, `반그림자 폭 ${Math.round(pen)}px`, lx, FLOOR - 12, { size: 10, color: D.C.white, bg: good ? D.C.on : D.C.off, align: 'center' });
    D.text(ctx, `가림판 높이 ${Math.round(FLOOR - P.y)}px`, 8, 40, { size: 9, color: D.C.white, bg: 'rgba(27,31,39,0.8)' });
    tag(ctx, '2D 단면 (시뮬레이션)', 40);
  },
};

function measure(s, params) {
  s.light = { x: 160, y: LIGHT_Y, w: params.w };
  const y = plankY(s.f);
  s.plank = { x0: 112, x1: 112 + PLANK_W, y };
  s.shadow = floorShadow(s.light, s.plank, FLOOR, 0, D.PANEL_W);
  return s;
}
