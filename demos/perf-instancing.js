import { vsyncTimeline, submitMs, instancedDraws, VSYNC } from '../src/core/perf-a.js';
import * as D from '../src/engine/draw.js';
import { simTag, frameGraph, costBars, runScene, freshAt, freshLamp, contentTime, card, MUTED, PAPER } from '../src/engine/perf-a-ui.js';

const FRAMES = 150;
export const INST = { n: 500, cost: { base: 6, perCall: 0.025, perObject: 0.002 } };
const rand = D.rng(23);
// 같은 나무 메시 500그루. 그루마다 위치·크기·색만 다르다.
export const TREES = Array.from({ length: INST.n }, () => ({ mesh: '나무', x: 10 + rand() * 300, y: 52 + rand() * 30, s: 0.7 + rand() * 0.6, g: Math.floor(rand() * 3) }))
  .sort((a, b) => a.y - b.y);
const GREENS = ['#2f8f4e', '#3fa860', '#58b96f'];

export function plan(instanced) {
  if (!instanced) return { calls: TREES.length, objects: 0, ms: submitMs({ calls: TREES.length }, INST.cost) };
  const draws = instancedDraws(TREES, (t) => t.mesh);
  return { calls: draws.length, rows: draws[0].instances.length, ms: submitMs({ calls: draws.length, objects: TREES.length }, INST.cost) };
}

export default {
  id: 'perf-instancing',
  keys: [],
  frames: FRAMES,
  speed: () => 0.5,
  variants: [
    { label: 'OFF', sub: '나무 한 그루마다 따로 그림', params: { instanced: false } },
    { label: 'ON', sub: '같은 나무를 한 번에 (인스턴싱)', params: { instanced: true } },
  ],
  input: () => ({}),
  init: ({ params }) => {
    const p = plan(params.instanced);
    return { p, tl: vsyncTimeline(Array(FRAMES).fill(p.ms)) };
  },
  update() {},
  trace: (s) => ({ calls: s.p.calls, ms: +s.p.ms.toFixed(2) }),
  draw(ctx, s, { frame, params, assets }) {
    ctx.fillStyle = PAPER; ctx.fillRect(0, 0, 320, 180);
    simTag(ctx, '부탁 1번 = CPU 0.025ms (시뮬레이션)', 30);
    runScene(ctx, { x: 6, y: 38, w: 308, h: 54, t: contentTime(s.tl, frame), assets, back: (c) => {
      for (const t of TREES) { c.fillStyle = GREENS[t.g]; c.beginPath(); c.moveTo(t.x, t.y - 7 * t.s); c.lineTo(t.x + 3.5 * t.s, t.y); c.lineTo(t.x - 3.5 * t.s, t.y); c.fill(); }
    } });
    freshLamp(ctx, 12, 46, freshAt(s.tl, frame));
    card(ctx, 4, 96, 312, 45);
    D.text(ctx, 'CPU → GPU 부탁 목록', 10, 102, { size: 8, color: MUTED });
    if (!params.instanced) {
      // 칸 하나 = "나무 1그루 그려줘" 부탁 하나
      for (let i = 0; i < s.p.calls; i++) { ctx.fillStyle = i % 2 ? '#e5484d' : '#c93c41'; ctx.fillRect(10 + (i % 100) * 3, 107 + Math.floor(i / 100) * 3.5, 2, 2.5); }
      D.text(ctx, '"나무 1그루 그려줘" × 500번', 160, 102, { size: 8, color: D.C.off });
    } else {
      ctx.fillStyle = D.C.on; D.roundRect(ctx, 10, 107, 112, 19, 3); ctx.fill();
      D.text(ctx, '나무 메시 × 500 그려줘', 66, 116, { size: 9, color: D.C.white, align: 'center' });
      D.text(ctx, '+ 첨부:', 128, 116, { size: 8, color: MUTED });
      // 인스턴스 표: 한 줄에 한 그루 (위치·크기·색)
      ctx.fillStyle = 'rgba(27,31,39,0.06)'; ctx.fillRect(160, 104, 148, 21);
      ['x', 'y', '크기', '색'].forEach((h, i) => D.text(ctx, h, 172 + i * 34, 109, { size: 8, color: MUTED, align: 'center' }));
      TREES.slice(0, 2).forEach((t, r) => [t.x.toFixed(0), t.y.toFixed(0), t.s.toFixed(1), String(t.g)].forEach((v, i) => D.text(ctx, v, 172 + i * 34, 116 + r * 6, { size: 7, align: 'center' })));
      D.text(ctx, `인스턴스 표 (${s.p.rows}줄)`, 306, 102, { size: 8, align: 'right', color: MUTED });
    }
    const over = s.p.ms > VSYNC;
    D.text(ctx, `드로우 콜 ${s.p.calls}번`, 10, 134, { size: 9, color: D.C.white, bg: over ? D.C.off : D.C.on });
    D.text(ctx, `CPU ${s.p.ms.toFixed(1)}ms → ${over ? '30fps' : '60fps'}`, 308, 134, { size: 9, align: 'right', color: D.C.white, bg: over ? D.C.off : D.C.on });
    frameGraph(ctx, { x: 4, y: 145, w: 312, h: 32, bars: costBars(s.tl), now: frame, total: FRAMES, maxMs: 25, title: '프레임 작업 시간 (CPU)' });
  },
};
