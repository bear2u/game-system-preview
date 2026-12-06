import * as D from '../src/engine/draw.js';
import { tag } from '../src/engine/sky-ui.js';
import { oceanSpectrum, oceanHeights } from '../src/core/sky.js';

// 바다 옆모습 160m를 64점으로. 1m = 2px(가로), 2.5px(세로, 과장). 수면 기준 y=104.
const N = 64, LEN = 160, SEA = 104, SY = 2.5;
const WAVES = oceanSpectrum({ n: N, length: LEN, seed: 5, maxAmp: 3 });
const ONE = [{ ...WAVES[3], amp: 2.5 }]; // 4번째 파(40m) 하나만

function heights(waves, t) { return oceanHeights(waves, N, LEN, t); }

export default {
  id: 'sky-fft-ocean',
  keys: [],
  frames: 180,
  variants: [
    { label: 'OFF', sub: '사인파 1개: 같은 물결이 반복', params: { waves: ONE } },
    { label: 'ON', sub: '스펙트럼의 파 31개를 역 FFT로 합성', params: { waves: WAVES } },
  ],
  init: ({ params }) => ({ h: heights(params.waves, 0), t: 0 }),
  update(s, inp, { frame, params }) { s.t = frame / 60; s.h = heights(params.waves, s.t); },
  draw(ctx, s, { params }) {
    ctx.fillStyle = '#bfe3f7'; ctx.fillRect(0, 0, 320, 180);
    // 수면 (64점 + 처음 점으로 이어 붙임)
    const y = (j) => SEA - s.h[j % N] * SY;
    ctx.fillStyle = '#2f76b5';
    ctx.beginPath(); ctx.moveTo(0, 180);
    for (let j = 0; j <= N; j++) ctx.lineTo((j * 320) / N, y(j));
    ctx.lineTo(320, 180); ctx.fill();
    ctx.strokeStyle = '#dff1ff'; ctx.lineWidth = 2;
    ctx.beginPath();
    for (let j = 0; j <= N; j++) (j ? ctx.lineTo((j * 320) / N, y(j)) : ctx.moveTo(0, y(0)));
    ctx.stroke(); ctx.lineWidth = 1;
    ctx.fillStyle = '#1f5a8f'; ctx.fillRect(0, 140, 320, 40);
    // 부표 (가운데 점의 높이)
    const by = y(N / 2);
    ctx.fillStyle = '#e5484d'; ctx.fillRect(157, by - 14, 6, 10);
    ctx.fillStyle = '#ffffff'; ctx.fillRect(157, by - 8, 6, 3);
    ctx.fillStyle = '#333'; ctx.fillRect(159, by - 20, 2, 6);
    // 스펙트럼: 파마다 크기 막대 (왼쪽 = 긴 파)
    const x0 = 8, y0 = 66;
    D.text(ctx, '파 크기 (왼쪽 = 긴 파)', x0, 30, { size: 8, color: D.C.white, bg: 'rgba(27,31,39,0.7)' });
    for (const w of WAVES) {
      const mine = params.waves.find((v) => v.m === w.m);
      const hgt = mine ? (mine.amp / 3) * 24 : 0;
      ctx.fillStyle = mine ? D.C.accent : 'rgba(27,31,39,0.15)';
      ctx.fillRect(x0 + (w.m - 1) * 4, y0 - Math.max(1, hgt), 3, Math.max(1, hgt));
    }
    ctx.fillStyle = 'rgba(27,31,39,0.5)'; ctx.fillRect(x0, y0, 124, 1);
    const n = params.waves.length;
    D.text(ctx, n > 1 ? `파 ${n}개 → 64점 역 FFT 1번` : '파 1개 = 같은 모양만 반복', 312, 30, { size: 9, color: D.C.white, bg: n > 1 ? D.C.on : D.C.off, align: 'right' });
    const hb = s.h[N / 2];
    D.text(ctx, `부표 높이 ${hb >= 0 ? '+' : ''}${hb.toFixed(1)}m`, 312, 46, { size: 9, color: D.C.white, bg: 'rgba(27,31,39,0.7)', align: 'right' });
    tag(ctx, '(시뮬레이션) 깊은 물 분산 ω=√(gk)');
  },
};
