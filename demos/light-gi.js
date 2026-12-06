import * as D from '../src/engine/draw.js';
import { CELL, roomImage, blit, tag, sunArrow, rays, roomSolution, probeRays } from '../src/engine/light-a-grid.js';
import { march } from '../src/core/light-a.js';

// 탐침이 지나가는 길(칸 좌표): 창문 아래 그늘 → 햇빛 줄기 → 천장 밑 → 깔개 옆 → 칸막이 뒤 방(탁자 위)
const PATH = [[8, 33], [18, 26], [36, 13], [44, 32], [60, 28], [70, 14]];
// 구간마다 20프레임 이동 + 14프레임 멈춤
const MOVE = 20, HOLD = 14;
const at = (f) => {
  const g = Math.max(0, f - 10);
  const k = Math.min(PATH.length - 2, Math.floor(g / (MOVE + HOLD)));
  const u = Math.min(1, (g - k * (MOVE + HOLD)) / MOVE);
  const e = u < 0.5 ? 2 * u * u : 1 - 2 * (1 - u) * (1 - u);
  return { x: PATH[k][0] + (PATH[k + 1][0] - PATH[k][0]) * e, y: PATH[k][1] + (PATH[k + 1][1] - PATH[k][1]) * e };
};
const fmt = (v) => (v * 100).toFixed(v >= 0.1 ? 0 : 1);

export default {
  id: 'light-gi',
  keys: [],
  frames: 190,
  variants: [
    { label: 'OFF', sub: '직접광만: 해가 안 닿으면 까맘', params: { bounces: 0 } },
    { label: 'ON', sub: '전역 조명: 바닥에 한 번 튕긴 빛까지', params: { bounces: 1 } },
  ],
  init: ({ params }) => {
    const s = { p: at(0) };
    roomSolution();
    return measure(s, params);
  },
  update(s, inp, { frame, params }) {
    s.p = at(frame);
    measure(s, params);
  },
  trace: (s) => ({ x: +s.p.x.toFixed(1), y: +s.p.y.toFixed(1), direct: fmt(s.direct), ind: fmt(s.ind) }),
  draw(ctx, s, { params }) {
    const { room, gi, L } = roomSolution();
    blit(ctx, roomImage(`gi${params.bounces}`, room, gi.steps[params.bounces]));
    sunArrow(ctx, room);
    const px = s.p.x * CELL, py = s.p.y * CELL;
    // 해 쪽 광선 하나 (직접광 판정)
    const sx = room.sun.x, sy = room.sun.y;
    const j = march(room, s.p.x, s.p.y, sx, sy);
    const len = j < 0 ? 400 : Math.hypot((j % room.w) + 0.5 - s.p.x, Math.floor(j / room.w) + 0.5 - s.p.y) * CELL;
    const hitsSun = [{ x: px + sx * len, y: py + sy * len, col: j < 0 ? '#ffd34d' : D.C.off }];
    if (params.bounces > 0) {
      const hits = probeRays(room, L[0], s.p.x, s.p.y, 16, 0.37).map((h) => ({ ...h, col: h.L > 0.05 ? 'rgba(255,140,90,0.95)' : 'rgba(27,31,39,0.35)' }));
      rays(ctx, px, py, hits);
    }
    rays(ctx, px, py, hitsSun, 2);
    const total = s.direct + s.ind;
    const msg = params.bounces > 0 ? `밝기 = 직접 ${fmt(s.direct)} + 간접 ${fmt(s.ind)}` : `밝기 = 직접 ${fmt(s.direct)} (간접 없음)`;
    D.text(ctx, msg, 8, 166, { size: 10, color: D.C.white, bg: total < 0.01 ? D.C.off : params.bounces ? D.C.on : D.C.ink });
    tag(ctx, '햇빛=100 · 2D 격자 80×45 시뮬레이션', 166, 320);
  },
};

// 탐침 위치의 밝기 (가까운 칸 값)
function measure(s, params) {
  const { room, gi } = roomSolution();
  const i = room.idx(Math.floor(s.p.x), Math.floor(s.p.y));
  s.direct = gi.direct[i];
  const t = gi.steps[params.bounces];
  s.ind = (t[i * 3] + t[i * 3 + 1] + t[i * 3 + 2]) / 3 - s.direct;
  return s;
}
