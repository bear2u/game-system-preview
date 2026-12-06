import * as D from '../src/engine/draw.js';
import { lowres, tag, q } from '../src/engine/sky-ui.js';
import { froxelLight } from '../src/core/sky.js';

// 안개 낀 밤 골목 단면(왼쪽 벽에 등불). 안개를 40×23칸(칸 8px, 프록셀)으로 나눠 칸마다 등불 빛을 계산한다.
const CELL = 8, GW = 40, GH = 23, GROUND = 150;
const LAMP = { x: 30, y: 124 }; // 왼쪽 벽에 달린 등불
const BOX = { x: 236, y: 120, w: 30, h: 30 };
const heroAt = (f) => 70 + Math.min(1, f / 230) * 130;

function buildMask(hx) {
  const m = new Float32Array(GW * GH);
  const fill = (x0, y0, x1, y1) => {
    for (let j = Math.floor(y0 / CELL); j < Math.ceil(y1 / CELL); j++) for (let i = Math.floor(x0 / CELL); i < Math.ceil(x1 / CELL); i++) if (i >= 0 && j >= 0 && i < GW && j < GH) m[j * GW + i] = 1;
  };
  fill(0, 0, 16, GROUND); // 벽
  fill(hx - 6, GROUND - 36, hx + 6, GROUND); // 걷는 사람
  fill(BOX.x, BOX.y, BOX.x + BOX.w, BOX.y + BOX.h); // 상자
  fill(0, GROUND, 320, 184); // 땅
  return m;
}

function compute(s) {
  s.L = froxelLight(buildMask(s.hx), GW, GH, LAMP.x / CELL, LAMP.y / CELL + 0.5, { density: 1, intensity: 1, radius: 9 });
  s.lit = 0;
  for (let i = 0; i < GW * GH; i++) if (s.L[i] > 0.08) s.lit++;
}

export default {
  id: 'sky-volumetric-fog',
  keys: [],
  frames: 240,
  variants: [
    { label: 'OFF', sub: '화면에 회색을 덧칠한 포그', params: { volumetric: false } },
    { label: 'ON', sub: '프록셀마다 등불 빛 계산', params: { volumetric: true } },
  ],
  init: () => { const s = { hx: heroAt(0) }; compute(s); return s; },
  update(s, inp, { frame }) {
    const hx = Math.round(heroAt(frame) / 2) * 2;
    if (hx !== s.hx) { s.hx = hx; compute(s); }
  },
  draw(ctx, s, { params, index, assets }) {
    ctx.fillStyle = '#151b28'; ctx.fillRect(0, 0, 320, 180);
    ctx.fillStyle = '#262b33'; ctx.fillRect(0, GROUND, 320, 30);
    if (params.volumetric) {
      lowres(ctx, `froxel${index}`, GW, GH, (i, j) => {
        const v = q(Math.min(1, s.L[j * GW + i] * 1.1), 8);
        return [255, 226, 170, Math.round((0.08 + 0.8 * v) * 255)];
      }, { scale: CELL, smooth: true });
    }
    // 벽과 등불
    ctx.fillStyle = '#3a3f4a'; ctx.fillRect(0, 0, 16, GROUND);
    ctx.fillStyle = '#4a4f5c'; ctx.fillRect(16, LAMP.y - 2, 10, 4);
    ctx.fillStyle = '#fff3c4'; ctx.beginPath(); ctx.arc(LAMP.x, LAMP.y, 5, 0, 7); ctx.fill();
    // 상자, 사람
    ctx.fillStyle = '#6b4f35'; ctx.fillRect(BOX.x, BOX.y, BOX.w, BOX.h);
    if (assets.hero) D.sprite(ctx, assets.hero, s.hx, GROUND + 1, 38);
    if (!params.volumetric) {
      ctx.fillStyle = 'rgba(170,180,200,0.32)'; ctx.fillRect(0, 0, 320, 180);
      D.text(ctx, '안개가 등불·그림자와 상관없이 고름', 8, 166, { size: 10, color: D.C.white, bg: D.C.off });
    } else {
      D.text(ctx, `안개 칸 ${GW * GH}개 중 ${s.lit}칸이 등불 빛을 흩음`, 8, 166, { size: 10, color: D.C.white, bg: D.C.on });
      tag(ctx, '(시뮬레이션) 2D 단면', 30);
    }
  },
};
