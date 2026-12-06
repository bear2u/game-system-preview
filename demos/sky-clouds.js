import * as D from '../src/engine/draw.js';
import { lowres, tag, q } from '../src/engine/sky-ui.js';
import { cloudLight } from '../src/core/sky.js';

// 구름 하나를 64×30칸(칸 3px) 밀도로 만든다. 해는 구름 둘레를 왼쪽 위 → 오른쪽 위로 돈다.
const CELL = 3, GW = 64, GH = 30, OX = 64, OY = 44;
const SIGMA = 0.07;
const BLOBS = [[18, 18, 8, 1], [30, 13, 11, 1.2], [44, 16, 9, 1], [24, 21, 7, 0.8], [38, 21, 8, 0.9], [52, 21, 6, 0.7], [11, 22, 5, 0.6]];
const DENS = new Float32Array(GW * GH);
for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) {
  let d = 0;
  for (const [cx, cy, r, a] of BLOBS) d += a * Math.exp(-((x - cx) ** 2 + (y - cy) ** 2) / (r * r));
  if (y > 23) d *= Math.max(0, 1 - (y - 23) / 3); // 밑면은 평평하게
  DENS[y * GW + x] = d > 0.35 ? d : 0;
}
const CX = OX + (GW * CELL) / 2, CY = OY + (GH * CELL) / 2;

// 해 각도: 6프레임마다 바뀐다
const sunAt = (f) => {
  const k = Math.floor(Math.min(f, 228) / 6) * 6 / 228;
  const a = (-160 + 140 * k) * (Math.PI / 180);
  return { a, x: CX + Math.cos(a) * 130, y: CY + Math.sin(a) * 70, dir: { x: Math.cos(a), y: Math.sin(a) } };
};

const LIGHT = new Map(); // 해 각도별 결과를 한 번만 계산
function lightFor(sun) {
  if (!LIGHT.has(sun.a)) {
    const out = new Float32Array(GW * GH);
    for (let i = 0; i < GW * GH; i++) if (DENS[i]) out[i] = cloudLight(DENS, GW, GH, i % GW, Math.floor(i / GW), sun.dir, SIGMA);
    LIGHT.set(sun.a, out);
  }
  return LIGHT.get(sun.a);
}
const BOTTOM = 23 * GW + 30, TOP = 4 * GW + 30;

export default {
  id: 'sky-clouds',
  keys: [],
  frames: 240,
  variants: [
    { label: '개념', color: D.C.off, sub: '평면 구름: 해가 돌아도 그대로', params: { volume: false } },
    { label: '개념', color: D.C.on, sub: '부피 구름: 칸마다 해 쪽으로 밀도 합산', params: { volume: true } },
  ],
  init: () => ({ sun: sunAt(0) }),
  update(s, inp, { frame }) { s.sun = sunAt(frame); const l = lightFor(s.sun); s.top = l[TOP]; s.bottom = l[BOTTOM]; },
  draw(ctx, s, { params, index }) {
    const g = ctx.createLinearGradient(0, 0, 0, 180);
    g.addColorStop(0, '#5aa6e0'); g.addColorStop(1, '#bfe0f5');
    ctx.fillStyle = g; ctx.fillRect(0, 0, 320, 180);
    ctx.fillStyle = '#fff1b0'; ctx.beginPath(); ctx.arc(s.sun.x, s.sun.y, 9, 0, 7); ctx.fill();
    const light = lightFor(s.sun);
    lowres(ctx, `cloud${index}`, GW, GH, (x, y) => {
      const i = y * GW + x, d = DENS[i];
      if (!d) return [0, 0, 0, 0];
      const alpha = Math.round(q(1 - Math.exp(-d * 2.5), 4) * 255);
      if (!params.volume) return [246, 248, 252, alpha];
      const b = 0.25 + 0.8 * q(light[i], 8);
      return [Math.min(255, 120 + 140 * b), Math.min(255, 128 + 132 * b), Math.min(255, 150 + 110 * b), alpha];
    }, { x: OX, y: OY, scale: CELL });
    if (params.volume) {
      D.text(ctx, `윗면 받는 빛 ${Math.round(light[TOP] * 100)}% · 밑면 ${Math.round(light[BOTTOM] * 100)}%`, 8, 150, { size: 10, color: D.C.white, bg: D.C.on });
    } else {
      D.text(ctx, '어디나 같은 흰색 (두께 정보 없음)', 8, 150, { size: 10, color: D.C.white, bg: D.C.off });
    }
    tag(ctx, '개념 그림 · 2D 단면');
  },
};
