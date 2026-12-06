import * as D from '../src/engine/draw.js';
import { panelBg, gridCanvas, blit, shadeCell, tag, sub, dot, LAMP } from '../src/engine/light-b-ui.js';
import { gridRoom, lampDirect, surfaceRadiance, gatherAt, ssgiAt, cellPoint } from '../src/core/light-b.js';

// 2D 방(80×45칸)의 왼쪽 벽에 빨간 커튼. 카메라 화면(흰 사각형, 44칸 폭)이 오른쪽으로 갔다 돌아온다.
// 월드: 장면 전체에서 광선 32개로 간접광을 모음. SSGI: 화면 안에 있는 것만 쓰므로, 광선이 화면 밖으로 나가면 빛 0.
const CELL = 4, RAYS = 32, GAIN = 3, VIEW_W = 44;
const room = gridRoom({
  w: 80, h: 45,
  materials: [null, [0.75, 0.74, 0.7], [0.55, 0.4, 0.26], [0.9, 0.12, 0.08]],
  rects: [
    { x: 0, y: 0, w: 80, h: 3, m: 1 }, { x: 0, y: 41, w: 80, h: 4, m: 2 },
    { x: 0, y: 0, w: 3, h: 45, m: 1 }, { x: 77, y: 0, w: 3, h: 45, m: 1 },
    { x: 3, y: 6, w: 2, h: 35, m: 3 }, // 빨간 커튼
  ],
});
const LAMP_POS = { x: 14, y: 12 };
const E = lampDirect(room, { ...LAMP_POS, power: 6 });
const Lr = surfaceRadiance(room, E);
const P = { x: 17.5, y: 33.5 }; // 붉은 빛을 재는 점
// 화면 왼쪽 끝 x0: 0 → 14 → 0 (칸 단위로 끊어 이동)
const x0At = (f) => {
  const u = f < 30 ? 0 : f < 100 ? (f - 30) / 70 : f < 130 ? 1 : f < 200 ? 1 - (f - 130) / 70 : 0;
  return Math.round(u * 14);
};
// 커튼이 내보낸 빛만 남긴 배열: P에 비친 '커튼 빛'을 따로 잰다
const Lc = Lr.map((v, k) => (room.solid[Math.floor(k / 3)] === 3 ? v : 0));
const red = (c) => c[0];
const WORLD = new Array(room.w * room.h);
for (let i = 0; i < room.w * room.h; i++) {
  if (room.solid[i] && !room.normal[i]) { WORLD[i] = [0, 0, 0]; continue; }
  const p = cellPoint(room, i);
  WORLD[i] = gatherAt(room, Lr, p.x, p.y, room.normal[i], RAYS, 0.5, i);
}
const P_WORLD = red(gatherAt(room, Lc, P.x, P.y, null, 128));

export default {
  id: 'light-ssgi',
  keys: [],
  frames: 220,
  variants: [
    { label: '월드', color: D.C.info, params: { ss: false } },
    { label: 'SSGI', color: D.C.accent, params: { ss: true } },
  ],
  init: ({ params }) => {
    const s = { x0: 0, version: 0 };
    compute(s, params);
    return s;
  },
  update(s, inp, { frame, params }) {
    const x0 = x0At(frame);
    if (x0 !== s.x0) { s.x0 = x0; compute(s, params); }
  },
  trace: (s) => ({ x0: s.x0, pRed: (s.pRed * 1000).toFixed(1), world: (P_WORLD * 1000).toFixed(1) }),
  draw(ctx, s, { params, variant }) {
    panelBg(ctx);
    const v = view(s.x0);
    const cv = gridCanvas(s, room.w, room.h, s.version, (i) => {
      const x = i % room.w;
      const inside = x >= v.x0 && x < v.x1;
      if (params.ss && !inside) return shadeCell(room, i, [0, 0, 0]);
      const c = params.ss ? s.ind[i] : WORLD[i];
      return shadeCell(room, i, c.map((q) => q * GAIN), 40, 10);
    });
    blit(ctx, cv, 0, 0, CELL);
    // 화면 사각형
    ctx.strokeStyle = D.C.white; ctx.lineWidth = 2;
    ctx.strokeRect(v.x0 * CELL + 1, 1, (v.x1 - v.x0) * CELL - 2, 178);
    ctx.lineWidth = 1;
    D.text(ctx, '카메라 화면', v.x0 * CELL + ((v.x1 - v.x0) * CELL) / 2, 30, { size: 9, color: D.C.ink, bg: D.C.white, align: 'center' });
    if (params.ss && v.x0 >= 9) D.text(ctx, '화면 밖', (v.x0 * CELL) / 2, 90, { size: 9, color: D.C.white, align: 'center' });
    dot(ctx, LAMP_POS.x * CELL, LAMP_POS.y * CELL, 5, LAMP, D.C.ink);
    dot(ctx, P.x * CELL, P.y * CELL, 4, D.C.white, D.C.ink);
    D.text(ctx, 'P', P.x * CELL + 8, P.y * CELL - 6, { size: 9, color: D.C.white });
    sub(ctx, variant.label, params.ss ? '화면에 보이는 것만 씀' : '장면 전체에서 광선');
    const val = params.ss ? s.pRed : P_WORLD;
    const lost = val < P_WORLD * 0.5;
    D.text(ctx, `P에 비친 커튼 빛 ${(val * 1000).toFixed(1)}`, 8, 166, { size: 10, color: D.C.white, bg: lost ? D.C.off : D.C.on });
    tag(ctx, '2D 개념 그림 · 간접광만 ×3', 320, 150);
  },
};

function view(x0) { return { x0, x1: x0 + VIEW_W, y0: 0, y1: room.h }; }

// SSGI: 화면 안 칸만, 화면 안에서 맞은 빛만으로 간접광
function compute(s, params) {
  const v = view(s.x0);
  if (params.ss) {
    s.ind = new Array(room.w * room.h);
    for (let i = 0; i < room.w * room.h; i++) {
      const x = i % room.w;
      if ((room.solid[i] && !room.normal[i]) || x < v.x0 || x >= v.x1) { s.ind[i] = [0, 0, 0]; continue; }
      const p = cellPoint(room, i);
      s.ind[i] = ssgiAt(room, Lr, p.x, p.y, room.normal[i], RAYS, v, 0.5, i);
    }
    s.pRed = red(ssgiAt(room, Lc, P.x, P.y, null, 128, v));
  } else {
    s.pRed = P_WORLD;
  }
  s.version++;
}
