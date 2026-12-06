import { asapTimeline, vsyncTimeline, displayIntervals, VSYNC } from '../src/core/perf-a.js';
import * as D from '../src/engine/draw.js';
import { simTag, frameGraph, intervalBars, freshAt, freshLamp, contentTime, refreshStrip, card, PAPER } from '../src/engine/perf-a-ui.js';

const FRAMES = 150;
export const PACING = { cost: 24, n: 120 };
const TRACK = { x: 20, w: 280, y: 66 };

// 공이 일정한 속도로 왕복한다. 위치는 화면에 떠 있는 그림이 계산된 시각으로 정한다.
function ballX(t) {
  const d = (t * 0.3) % (TRACK.w * 2);
  return TRACK.x + (d < TRACK.w ? d : TRACK.w * 2 - d);
}

export default {
  id: 'perf-frame-pacing',
  keys: [],
  frames: FRAMES,
  speed: () => 0.5,
  variants: [
    { label: 'OFF', sub: '계산 끝나는 대로 바로 내보냄', params: { paced: false } },
    { label: 'ON', sub: '33.3ms마다 고르게 내보냄', params: { paced: true } },
  ],
  input: () => ({}),
  init: ({ params }) => {
    const tl = params.paced ? vsyncTimeline(Array(PACING.n).fill(PACING.cost)) : asapTimeline(PACING.cost, PACING.n);
    const shown = tl.filter((f) => f.shown <= FRAMES);
    const iv = displayIntervals(shown);
    const avg = iv.reduce((a, b) => a + b, 0) / iv.length;
    const bars = intervalBars(shown).map((b, i, a) => ({ ...b, color: i > 0 && Math.abs(b.ms - a[i - 1].ms) > 1 ? D.C.off : D.C.on }));
    return { tl, bars, avgFps: 1000 / avg, min: Math.min(...iv), max: Math.max(...iv) };
  },
  update() {},
  trace: (s) => ({ avgFps: +s.avgFps.toFixed(1), min: +s.min.toFixed(1), max: +s.max.toFixed(1) }),
  draw(ctx, s, { frame }) {
    ctx.fillStyle = PAPER; ctx.fillRect(0, 0, 320, 180);
    simTag(ctx, '한 프레임 계산 24ms (시뮬레이션)', 30);
    card(ctx, 4, 38, 312, 42, '#cdeeff');
    ctx.fillStyle = 'rgba(27,31,39,0.15)'; ctx.fillRect(TRACK.x, TRACK.y + 9, TRACK.w, 2);
    const bx = ballX(contentTime(s.tl, frame));
    ctx.fillStyle = D.C.accent; ctx.beginPath(); ctx.arc(bx, TRACK.y, 8, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = D.C.ink; ctx.lineWidth = 1.5; ctx.stroke(); ctx.lineWidth = 1;
    freshLamp(ctx, 12, 48, freshAt(s.tl, frame));
    const steady = s.max - s.min < 1;
    D.text(ctx, `평균 ${Math.round(s.avgFps)}fps`, 312, 48, { size: 9, align: 'right', color: D.C.white, bg: D.C.ink });
    refreshStrip(ctx, 8, 92, s.tl, frame, 16, 15);
    D.text(ctx, steady ? `간격 ${s.min.toFixed(1)}ms 일정` : `간격 ${s.min.toFixed(1)}↔${s.max.toFixed(1)}ms`, 312, 99, { size: 9, align: 'right', color: D.C.white, bg: steady ? D.C.on : D.C.off });
    frameGraph(ctx, { x: 4, y: 112, w: 312, h: 65, bars: s.bars, now: frame, total: FRAMES, maxMs: 40, lines: [VSYNC, 2 * VSYNC], title: '새 그림이 나온 간격' });
  },
};
