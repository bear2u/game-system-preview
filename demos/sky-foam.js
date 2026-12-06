import * as D from '../src/engine/draw.js';
import { oceanSpectrum, oceanHeights, updateFoam, slopeAt } from '../src/core/sky.js';

// 거친 바다 옆모습 160m를 64점(2.5m 간격)으로. 1m = 2px(가로) · 2px(세로). 수면 기준 y=110.
const N = 64, LEN = 160, DX = LEN / N, SEA = 110, SY = 2;
const WAVES = oceanSpectrum({ n: N, length: LEN, seed: 9, maxAmp: 4 });
const THRESHOLD = 1.15, DECAY = 0.93;

const step = (s, t, foamOn) => {
  s.h = oceanHeights(WAVES, N, LEN, t);
  if (foamOn) updateFoam(s.foam, s.h, DX, { threshold: THRESHOLD, decay: DECAY });
  s.steep = s.h.filter((_, j) => Math.abs(slopeAt(s.h, j, DX)) > THRESHOLD).length;
};

export default {
  id: 'sky-foam',
  keys: [],
  frames: 180,
  variants: [
    { label: 'OFF', sub: '거품 없음: 물결만', params: { foam: false } },
    { label: 'ON', sub: '경사가 가파른 곳에 흰 거품', params: { foam: true } },
  ],
  init: ({ params }) => { const s = { foam: new Array(N).fill(0) }; step(s, 0, params.foam); return s; },
  update(s, inp, { frame, params }) { step(s, frame / 60, params.foam); },
  draw(ctx, s, { params }) {
    ctx.fillStyle = '#9fb8c8'; ctx.fillRect(0, 0, 320, 180);
    const px = (j) => (j * 320) / N;
    const y = (j) => SEA - s.h[j % N] * SY;
    ctx.fillStyle = '#2a5f86';
    ctx.beginPath(); ctx.moveTo(0, 180);
    for (let j = 0; j <= N; j++) ctx.lineTo(px(j), y(j));
    ctx.lineTo(320, 180); ctx.fill();
    ctx.fillStyle = '#1d4766'; ctx.fillRect(0, 146, 320, 34);
    if (params.foam) {
      // 거품: 수면을 따라 굵은 흰 띠. 남은 양을 4단계로 (GIF 색 수를 줄인다)
      ctx.lineCap = 'round';
      for (let j = 0; j < N; j++) {
        const a = Math.round(((s.foam[j] + s.foam[(j + 1) % N]) / 2) * 4) / 4;
        if (a <= 0) continue;
        ctx.strokeStyle = `rgba(255,255,255,${a})`; ctx.lineWidth = 2 + a * 4;
        ctx.beginPath(); ctx.moveTo(px(j), y(j) + 1); ctx.lineTo(px(j + 1), y(j + 1) + 1); ctx.stroke();
      }
      ctx.lineCap = 'butt'; ctx.lineWidth = 1;
    }
    // 가파른 점 표시 (두 패널 공통: 같은 바다라는 것을 보여 준다)
    ctx.fillStyle = D.C.off;
    for (let j = 0; j < N; j++) if (Math.abs(slopeAt(s.h, j, DX)) > THRESHOLD) ctx.fillRect(px(j) - 1, 160, 3, 3);
    D.text(ctx, '빨간 점 = 경사 > 1.15', 8, 172, { size: 8, color: D.C.white, bg: 'rgba(27,31,39,0.7)' });
    const msg = params.foam ? `가파른 점 ${s.steep}/64 → 거품, 이후 매 프레임 ×${DECAY}` : `가파른 점 ${s.steep}/64인데도 거품 없음`;
    D.text(ctx, msg, 8, 32, { size: 10, color: D.C.white, bg: params.foam ? D.C.on : D.C.off });
  },
};
