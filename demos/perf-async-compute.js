import { gpuTimeline } from '../src/core/perf-c.js';
import * as D from '../src/engine/draw.js';
import { card, tag, BUDGET, MUTED } from '../src/engine/perf-c-ui.js';

// 그래픽 패스: util은 그 패스가 GPU 연산 장치를 쓰는 비율 (그림자 패스는 깊이만 써서 많이 논다)
const GFX = [{ name: '그림자', ms: 4, util: 0.4 }, { name: '불투명', ms: 6, util: 0.9 }, { name: '후처리', ms: 3, util: 0.6 }];
const CMP = [{ name: '조명', ms: 2 }, { name: '파티클', ms: 2 }]; // 조명 컬링, 파티클 계산
const X0 = 50, PX = 15, SPAN = 18, CYCLE = 100, SWEEP = 80;
const GY = 32, CY = 54, UY = 80, UH = 50;

// 시각 t에 GPU를 얼마나 쓰는지: [그래픽 비율, 컴퓨트 비율]
function usage(tl, t, async) {
  const g = tl.graphics.find((p) => t >= p.start && t < p.end);
  const c = tl.compute.find((p) => t >= p.start && t < p.end);
  const gu = g ? g.util : 0;
  return [gu, c ? (async ? 1 - gu : 1) : 0];
}

export default {
  id: 'perf-async-compute',
  keys: [],
  frames: 200,
  variants: [
    { label: '개념', color: D.C.off, sub: '컴퓨트가 그래픽 뒤에 줄 섬', params: { async: false } },
    { label: '개념', color: D.C.on, sub: '비동기 컴퓨트: 빈 자리에 겹쳐 돎', params: { async: true } },
  ],
  init: ({ params }) => ({ tl: gpuTimeline(GFX, CMP, params.async), now: 0 }),
  update(s, inp, { frame }) { s.now = Math.min(SPAN, ((frame % CYCLE) / SWEEP) * SPAN); },
  trace: (s) => ({ now: +s.now.toFixed(1), total: s.tl.total }),
  draw(ctx, s, { params }) {
    ctx.fillStyle = '#eef1f6'; ctx.fillRect(0, 0, 320, 180);
    card(ctx, 4, 22, 312, 120);
    const X = (t) => X0 + t * PX;
    D.text(ctx, '그래픽 큐', 8, GY + 7, { size: 9 });
    D.text(ctx, '컴퓨트', 8, CY + 7, { size: 9 });
    D.text(ctx, 'GPU 사용', 8, UY + UH / 2, { size: 9 });
    const bar = (p, y, color) => {
      if (p.start >= s.now) return;
      const w = (Math.min(p.end, s.now) - p.start) * PX;
      ctx.fillStyle = color; ctx.fillRect(X(p.start), y, w - 1, 15);
      if (w > 24) D.text(ctx, p.name, X(p.start) + 3, y + 8, { size: 8, color: D.C.white });
    };
    s.tl.graphics.forEach((p) => bar(p, GY, D.C.info));
    s.tl.compute.forEach((p) => bar(p, CY, '#e8822a'));
    // 사용률: 회색은 노는 GPU
    ctx.fillStyle = 'rgba(27,31,39,0.08)'; ctx.fillRect(X0, UY, SPAN * PX, UH);
    for (let px = 0; px < s.now * PX; px++) {
      const t = (px + 0.5) / PX;
      if (t >= s.tl.total) break;
      const [g, c] = usage(s.tl, t, params.async);
      ctx.fillStyle = '#c3c8d2'; ctx.fillRect(X0 + px, UY + UH * (g + c), 1, UH * (1 - g - c));
      ctx.fillStyle = D.C.info; ctx.fillRect(X0 + px, UY + UH * (1 - g), 1, UH * g);
      ctx.fillStyle = '#e8822a'; ctx.fillRect(X0 + px, UY + UH * (1 - g - c), 1, UH * c);
    }
    // 예산선과 현재 시각
    const bx = X(BUDGET);
    ctx.strokeStyle = D.C.off; ctx.setLineDash([3, 2]); ctx.beginPath(); ctx.moveTo(bx, GY - 4); ctx.lineTo(bx, UY + UH); ctx.stroke(); ctx.setLineDash([]);
    D.text(ctx, '16.7ms', bx, UY + UH + 6, { size: 8, color: D.C.off, align: 'center' });
    ctx.fillStyle = D.C.ink; ctx.fillRect(X(s.now), GY - 4, 1.5, UY + UH - GY + 4);
    D.text(ctx, '회색 = 노는 GPU', X0, UY + UH + 6, { size: 8, color: MUTED });
    const done = s.now >= s.tl.total;
    const over = s.tl.total > BUDGET;
    D.text(ctx, done ? `GPU 프레임 ${s.tl.total.toFixed(1)}ms` : `${s.now.toFixed(1)}ms 진행 중`, 160, 162, { size: 11, color: D.C.white, bg: !done ? D.C.ink : over ? D.C.off : D.C.on, align: 'center' });
    tag(ctx, 320, '가상의 패스 비용', 12);
  },
};
