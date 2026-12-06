import * as D from '../src/engine/draw.js';
import { panel, ball, pixels, tag, card } from '../src/engine/mat-a-draw.js';
import { thinFilmRGB, fresnel } from '../src/core/mat-a.js';

// 비눗방울(굴절률 1.33). 막 두께는 위가 얇고(물이 흘러내림) 아래가 두꺼우며 천천히 소용돌이친다.
// OFF: 막을 한 겹 유리처럼(프레넬 반사만) — 무색. ON: 박막 간섭 — 두께와 보는 각도마다 다른 무지갯빛.
const CX = 96, CY = 88, RES = 44, S = 2, GAIN = 9;
const HOLD = 12, STEPS = 16; // 소용돌이는 열여섯 자리를 12프레임씩
const thick = (n, k) => {
  const ph = k / STEPS * Math.PI * 2;
  return 260 - n[1] * 200 + 70 * Math.sin(n[0] * 3 + ph) * Math.cos(n[1] * 2 - ph);
};
const SKY = [0.9, 0.95, 1.0];
function bubble(n, k, on) {
  const cos = n[2], d = thick(n, k);
  if (!on) { const f = fresnel(cos, 0.02) * 1.6; return SKY.map((c) => c * f + 0.04); }
  return thinFilmRGB(d, cos).map((r, i) => r * GAIN * SKY[i] + 0.04);
}

export default {
  id: 'mat-thin-film',
  keys: [],
  frames: HOLD * STEPS,
  variants: [
    { label: 'OFF', sub: '보통 반사: 무색 유리막', params: { on: false } },
    { label: 'ON', sub: '박막 간섭: 두께·각도마다 무지갯빛', params: { on: true } },
  ],
  init: () => ({ k: 0 }),
  update(s, inp, { frame }) { s.k = Math.floor(frame / HOLD) % STEPS; },
  trace: (s) => ({ k: s.k, top: Math.round(thick([0, 0.9, 0.43], s.k)), bottom: Math.round(thick([0, -0.9, 0.43], s.k)) }),
  draw(ctx, s, { params }) {
    panel(ctx, 320, '#1f2530');
    ball(ctx, CX, CY, RES, S, (n) => bubble(n, s.k, params.on), 16);
    ctx.strokeStyle = 'rgba(255,255,255,0.25)'; ctx.beginPath(); ctx.arc(CX, CY, RES, 0, 7); ctx.stroke();
    D.text(ctx, `위 ${Math.round(thick([0, 0.9, 0.43], s.k))}nm`, CX, CY - RES - 8, { size: 8, color: '#c9cfdb', align: 'center' });
    D.text(ctx, `아래 ${Math.round(thick([0, -0.9, 0.43], s.k))}nm`, CX, CY + RES + 8, { size: 8, color: '#c9cfdb', align: 'center' });
    // 오른쪽: 막 두께 0 → 600nm 일 때 정면에서 보이는 색 띠, 60도에서 보이는 색 띠
    const bx = 196, bw = 112;
    for (const [row, cos, label] of [[0, 1, '정면'], [1, 0.5, '60도']]) {
      const y = 62 + row * 34;
      pixels(ctx, bx, y, bw / 2, 7, 2, (x) => {
        const d = (x / (bw / 2)) * 600;
        return params.on ? thinFilmRGB(d, cos).map((r) => r * GAIN) : SKY.map((c) => c * fresnel(cos, 0.02) * 1.6);
      }, 16);
      D.text(ctx, label, bx - 4, y + 7, { size: 8, color: '#c9cfdb', align: 'right' });
    }
    D.text(ctx, '막 두께 0 → 600nm', bx + bw / 2, 128, { size: 8, color: '#c9cfdb', align: 'center' });
    card(ctx, params.on ? '같은 두께도 각도 따라 색이 밀림' : '두께·각도와 상관없이 무색', 250, 146, params.on ? D.C.on : D.C.off, 8);
    tag(ctx, '개념 · 빨강 610 / 초록 540 / 파랑 465nm 세 파장으로 계산', 320, 172);
  },
};
