import { vsyncRun, submitMs, materialBatches, VSYNC } from '../src/core/perf-a.js';
import * as D from '../src/engine/draw.js';
import { simTag, frameGraph, costBars, runScene, freshAt, freshLamp, contentTime, card, MUTED, PAPER } from '../src/engine/perf-a-ui.js';

const FRAMES = 150;
export const DC = { start: 40, grow: 3, max: 460, cost: { base: 5, perCall: 0.035, perObject: 0.004 } };
export const MATS = [
  { name: '돌', color: '#8b93a7' }, { name: '풀', color: '#30a46c' }, { name: '보석', color: '#8e4ec6' }, { name: '상자', color: '#c9813a' },
];
const rand = D.rng(11);
const OBJ = Array.from({ length: DC.max }, (_, k) => ({ m: Math.floor(rand() * MATS.length), col: k % 60, row: Math.floor(k / 60) }));
const countAt = (r) => Math.min(DC.max, DC.start + DC.grow * 10 * Math.floor(r / 10)); // 10번째 새로고침마다 30개씩 늘어난다

// 그 새로고침에 시작한 프레임이 내는 드로우 콜 수
export function callsAt(r, batched) {
  const n = countAt(r);
  return batched ? materialBatches(OBJ.slice(0, n).map((o) => o.m)) : n;
}
export const frameCost = (r, batched) => submitMs({ calls: callsAt(r, batched), objects: batched ? countAt(r) : 0 }, DC.cost);

export default {
  id: 'perf-draw-calls',
  keys: [],
  frames: FRAMES,
  speed: () => 0.5,
  variants: [
    { label: 'OFF', sub: '물체마다 한 번씩 부탁', params: { batched: false } },
    { label: 'ON', sub: '같은 재질끼리 묶어 부탁', params: { batched: true } },
  ],
  input: () => ({}),
  init: ({ params }) => ({ tl: vsyncRun(FRAMES, (r) => frameCost(r, params.batched)) }),
  update() {},
  trace: (s) => {
    const last = s.tl[s.tl.length - 1];
    return { n: countAt(last.start), cost: +last.cost.toFixed(2), slowFrom: s.tl.find((f) => f.refreshes > 1)?.start ?? null };
  },
  draw(ctx, s, { frame, params, assets }) {
    ctx.fillStyle = PAPER; ctx.fillRect(0, 0, 320, 180);
    simTag(ctx, '부탁 1번 = CPU 0.035ms (시뮬레이션)', 30);
    const n = countAt(frame);
    runScene(ctx, { x: 6, y: 38, w: 308, h: 58, t: contentTime(s.tl, frame), assets, speed: 0.1, back: (c) => {
      for (const o of OBJ.slice(0, n)) { c.fillStyle = MATS[o.m].color; c.fillRect(10 + o.col * 5, 50 + o.row * 4, 4, 3); }
    } });
    freshLamp(ctx, 12, 46, freshAt(s.tl, frame));
    card(ctx, 4, 100, 312, 32);
    const calls = callsAt(frame, params.batched);
    const ms = frameCost(frame, params.batched);
    const over = ms > VSYNC;
    D.text(ctx, `물체 ${n}개`, 10, 109, { size: 9, color: MUTED });
    D.text(ctx, `드로우 콜 ${calls}번`, 10, 123, { size: 10, color: D.C.white, bg: params.batched ? D.C.on : D.C.off });
    D.text(ctx, `CPU ${ms.toFixed(1)}ms → ${over ? '30fps' : '60fps'}`, 308, 123, { size: 10, align: 'right', color: D.C.white, bg: over ? D.C.off : D.C.on });
    if (params.batched) {
      MATS.forEach((m, i) => { ctx.fillStyle = m.color; ctx.fillRect(120 + i * 44, 104, 8, 8); D.text(ctx, m.name, 131 + i * 44, 108, { size: 8, color: MUTED }); });
    }
    frameGraph(ctx, { x: 4, y: 136, w: 312, h: 41, bars: costBars(s.tl), now: frame, total: FRAMES, maxMs: 25, title: '프레임 작업 시간 (CPU)' });
  },
};
