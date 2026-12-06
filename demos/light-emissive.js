import * as D from '../src/engine/draw.js';
import { tag, step, pixelImage, blit, tintedSprite } from '../src/engine/light-c-ui.js';
import { emissiveLight } from '../src/core/light-c.js';

// 밤의 골목 2D 격자 80×40칸, 칸 4px, 화면 y 20부터
const W = 80, H = 40, CELL = 4, TOP = 20;
const AMBIENT = 0.16, SIGN_ON = 40, SPEED = 1.1;
const NEON = [1, 0.25, 0.7], LAVA = [1, 0.5, 0.1];
const GROUND = 34; // 바닥 첫 줄
const solid = new Uint8Array(W * H);
const fill = (x0, y0, x1, y1) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) solid[y * W + x] = 1; };
fill(0, 0, W - 1, 1); // 천장
fill(0, GROUND, W - 1, H - 1); // 바닥
fill(40, 2, 43, 22); // 천장에 매달린 기둥
const isLava = (x, y) => x >= 58 && x <= 70 && y === GROUND;
const NEON_CELLS = []; // 네온 간판 테두리
for (let x = 10; x <= 28; x++) { NEON_CELLS.push({ x, y: 10 }); NEON_CELLS.push({ x, y: 16 }); }
for (let y = 11; y <= 15; y++) { NEON_CELLS.push({ x: 10, y }); NEON_CELLS.push({ x: 28, y }); }
const lavaCells = [];
for (let x = 58; x <= 70; x++) lavaCells.push({ x, y: GROUND, c: LAVA, e: 0.12 });
const neonCells = NEON_CELLS.map((p) => ({ ...p, c: NEON, e: 0.045 }));
const isNeon = new Set(NEON_CELLS.map((p) => p.y * W + p.x));

// 발광 표면이 주변에 주는 빛 (간판 꺼짐/켜짐 두 경우). 모듈에서 한 번만 계산
const LIGHT = {
  off: emissiveLight(solid, W, H, lavaCells, { range: 6 }),
  on: emissiveLight(solid, W, H, [...lavaCells, ...neonCells], { range: 6 }),
};
const heroX = (f) => 24 + Math.max(0, Math.min(230, (f - 20) * SPEED));

export default {
  id: 'light-emissive',
  keys: ['right'],
  frames: 230,
  variants: [
    { label: 'OFF', sub: '물체만 밝게 칠함: 주변은 그대로 어두움', params: { spill: false } },
    { label: 'ON', sub: '발광 표면: 주변 벽과 사람에 빛이 닿음', params: { spill: true } },
  ],
  input: (f) => ({ right: f >= 20 && f < 200 }),
  init: ({ params }) => sense({ x: heroX(0), sign: false }, params),
  update(s, inp, { frame, params }) {
    if (inp.right) s.x = Math.min(222, s.x + SPEED);
    const was = s.sign;
    s.sign = frame >= SIGN_ON;
    if (s.sign && !was) D.popup(s, '간판 켜짐', 76, 52, D.C.accent, 60);
    sense(s, params);
  },
  trace: (s) => ({ x: Math.round(s.x), got: s.got.map((v) => +v.toFixed(2)) }),
  draw(ctx, s, { params, assets }) {
    ctx.fillStyle = '#0b0d14'; ctx.fillRect(0, 0, D.PANEL_W, D.PANEL_H);
    const key = `${params.spill ? 'spill' : 'flat'}-${s.sign ? 1 : 0}`;
    const E = params.spill ? (s.sign ? LIGHT.on : LIGHT.off) : null;
    blit(ctx, pixelImage(`emissive-${key}`, W, H, (x, y) => {
      const i = y * W + x;
      if (isLava(x, y)) return [255, 140, 40];
      if (isNeon.has(i)) return s.sign ? [255, 90, 190] : [90, 50, 80];
      const base = solid[i] ? [150, 120, 100] : [120, 125, 150]; // 벽돌/뒷벽 바탕색
      return base.map((b, k) => Math.round(b * Math.min(1.2, AMBIENT + (E ? step(E[i * 3 + k], 10) : 0))));
    }), 0, TOP, CELL);
    // 간판 글자
    D.text(ctx, '네온', (19 + 0.5) * CELL, TOP + 13.5 * CELL, { size: 12, color: s.sign ? '#ff9fdc' : '#5b4058', align: 'center', weight: 800 });
    // 주인공: 서 있는 칸이 받는 빛으로 물들인다
    const rgb = s.got.map((v) => Math.min(1, v * 1.6));
    tintedSprite(ctx, assets.hero, s.x, TOP + GROUND * CELL + 1, 40, rgb);
    const sum = (s.got[0] + s.got[1] + s.got[2]) / 3;
    const lit = sum > AMBIENT + 0.05;
    const lx = Math.max(60, Math.min(D.PANEL_W - 60, s.x));
    D.text(ctx, `받는 빛 ${(sum * 100).toFixed(0)}`, lx, TOP + GROUND * CELL - 50, { size: 9, color: D.C.white, bg: lit ? D.C.on : D.C.off, align: 'center' });
    D.drawPopups(ctx, s);
    tag(ctx, '주변광 16 · 2D 격자 80×40', 36);
  },
};

// 주인공 가슴 높이 칸이 받는 빛 (주변광 + 발광 표면)
function sense(s, params) {
  const cx = Math.floor(s.x / CELL), cy = GROUND - 5;
  const E = s.sign ? LIGHT.on : LIGHT.off;
  s.got = [0, 1, 2].map((k) => AMBIENT + (params.spill ? E[(cy * W + cx) * 3 + k] : 0));
  return s;
}
