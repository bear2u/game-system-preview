import { freeTimeline, mean, percentile, lowOnePercentFps, VSYNC } from '../src/core/perf-a.js';
import * as D from '../src/engine/draw.js';
import { simTag, frameGraph, runScene, freshAt, freshLamp, contentTime, card, PAPER } from '../src/engine/perf-a-ui.js';

const FRAMES = 160;
// 게임 프레임 180개의 작업 시간(ms). 둘 다 합계가 같다 (평균 14.57ms).
const N = 180, BASE = 13, SPIKE = 47, EVERY = 30;
export const PCT = {
  off: Array.from({ length: N }, (_, i) => BASE + (i % EVERY === EVERY / 2 ? SPIKE : 0)),
  on: Array(N).fill(BASE + SPIKE / EVERY),
};

export default {
  id: 'perf-percentile',
  keys: [],
  frames: FRAMES,
  variants: [
    { label: 'OFF', sub: '경로 계산을 30프레임마다 몰아서', params: { costs: PCT.off } },
    { label: 'ON', sub: '같은 일을 매 프레임 조금씩', params: { costs: PCT.on } },
  ],
  input: () => ({}),
  init: ({ params }) => ({ tl: freeTimeline(params.costs) }),
  update() {},
  trace: (s) => {
    const ms = s.tl.map((f) => f.cost);
    return { mean: +mean(ms).toFixed(2), p99: +percentile(ms, 99).toFixed(1), low1: +lowOnePercentFps(ms).toFixed(1) };
  },
  draw(ctx, s, { frame, assets }) {
    ctx.fillStyle = PAPER; ctx.fillRect(0, 0, 320, 180);
    simTag(ctx, '수직 동기 끔 · 비용 모델 (시뮬레이션)', 30);
    runScene(ctx, { x: 6, y: 38, w: 308, h: 46, t: contentTime(s.tl, frame), assets, speed: 0.09 });
    freshLamp(ctx, 12, 46, freshAt(s.tl, frame));
    // 지금까지 끝난 프레임만으로 잰 통계
    const done = s.tl.filter((f) => f.shown <= frame).map((f) => f.cost);
    card(ctx, 4, 88, 312, 32);
    let marks = [];
    if (done.length) {
      const avg = mean(done), p99 = percentile(done, 99), low = lowOnePercentFps(done);
      const bad = p99 > VSYNC;
      D.text(ctx, `평균 ${avg.toFixed(1)}ms (${Math.round(1000 / avg)}fps) · ${done.length}프레임`, 10, 97, { size: 9 });
      D.text(ctx, `p99 ${p99.toFixed(1)}ms · 하위 1% ${Math.round(low)}fps`, 10, 111, { size: 10, color: D.C.white, bg: bad ? D.C.off : D.C.on });
      marks = [{ ms: avg, color: D.C.info, label: '평균', at: 0.3 }, { ms: p99, color: bad ? D.C.off : '#1f7a50', label: 'p99', at: 0.6 }];
    }
    const bars = s.tl.map((f) => ({ from: f.start, to: f.start + f.cost / VSYNC, ms: f.cost }));
    frameGraph(ctx, { x: 4, y: 124, w: 312, h: 53, bars, now: frame, total: FRAMES, maxMs: 64, marks, title: '프레임 작업 시간' });
  },
};
