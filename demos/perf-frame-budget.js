import { vsyncTimeline, budgetReport, VSYNC } from '../src/core/perf-a.js';
import * as D from '../src/engine/draw.js';
import { simTag, frameGraph, costBars, runScene, freshAt, freshLamp, contentTime, card, PAPER } from '../src/engine/perf-a-ui.js';

const FRAMES = 150;
const COLORS = { 입력: '#8b93a7', 로직: '#3e63dd', AI: '#8e4ec6', 물리: '#ffb224', 렌더: '#12a594', 오디오: '#e54666' };
const parts = (ai, phys) => [
  { name: '입력', ms: 0.5 }, { name: '로직', ms: 3 }, { name: 'AI', ms: ai }, { name: '물리', ms: phys }, { name: '렌더', ms: 4.5 }, { name: '오디오', ms: 1 },
];
export const BUDGET = { off: parts(7.5, 4.5), on: parts(3.5, 3) };

export default {
  id: 'perf-frame-budget',
  keys: [],
  frames: FRAMES,
  speed: () => 0.5,
  variants: [
    { label: 'OFF', sub: '항목별 시간을 정하지 않음', params: { parts: BUDGET.off } },
    { label: 'ON', sub: 'AI·물리에 시간 상한을 둠', params: { parts: BUDGET.on } },
  ],
  input: () => ({}),
  init: ({ params }) => {
    const rep = budgetReport(params.parts);
    return { rep, tl: vsyncTimeline(Array(FRAMES).fill(rep.total)) };
  },
  update() {},
  trace: (s) => ({ total: s.rep.total, refreshes: s.rep.refreshes }),
  draw(ctx, s, { params, frame, assets }) {
    ctx.fillStyle = PAPER; ctx.fillRect(0, 0, 320, 180);
    simTag(ctx, '60Hz 화면 · 비용 모델 (시뮬레이션)', 30);
    runScene(ctx, { x: 6, y: 38, w: 308, h: 50, t: contentTime(s.tl, frame), assets });
    freshLamp(ctx, 12, 46, freshAt(s.tl, frame));
    // 항목별 비용 막대: 16.7ms 예산선 넘으면 빨간 테두리
    const bx = 8, by = 98, bh = 18, k = 12.6;
    card(ctx, 4, 92, 312, 44);
    let x = bx;
    for (const p of params.parts) {
      const w = p.ms * k;
      ctx.fillStyle = COLORS[p.name]; ctx.fillRect(x, by, w - 1, bh);
      if (w >= 26) D.text(ctx, `${p.name} ${p.ms}`, x + w / 2, by + bh / 2, { size: 8, color: D.C.white, align: 'center' });
      x += w;
    }
    const lim = bx + VSYNC * k;
    if (!s.rep.fits) { ctx.fillStyle = 'rgba(229,72,77,0.25)'; ctx.fillRect(lim, by - 2, x - lim, bh + 4); }
    ctx.fillStyle = D.C.ink; ctx.fillRect(lim - 1, by - 4, 2, bh + 8);
    D.text(ctx, '예산 16.7ms', lim, by + bh + 9, { size: 8, align: 'center' });
    const fps = Math.round(1000 / (s.rep.refreshes * VSYNC));
    D.text(ctx, `합계 ${s.rep.total}ms ${s.rep.fits ? '(예산 안)' : `(+${s.rep.over.toFixed(1)}ms 초과)`}`, bx, by + bh + 9, { size: 9, color: s.rep.fits ? D.C.on : D.C.off });
    D.text(ctx, `${(s.rep.refreshes * VSYNC).toFixed(1)}ms마다 새 화면 · ${fps}fps`, 308, 46, { size: 9, align: 'right', color: D.C.white, bg: s.rep.fits ? D.C.on : D.C.off });
    frameGraph(ctx, { x: 4, y: 140, w: 312, h: 37, bars: costBars(s.tl), now: frame, total: FRAMES, maxMs: 25 });
  },
};
