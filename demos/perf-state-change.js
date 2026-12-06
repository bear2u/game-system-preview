import { vsyncTimeline, submitMs, countStateChanges, sortByMaterial, VSYNC } from '../src/core/perf-a.js';
import * as D from '../src/engine/draw.js';
import { simTag, frameGraph, costBars, runScene, freshAt, freshLamp, contentTime, card, MUTED, PAPER } from '../src/engine/perf-a-ui.js';

const FRAMES = 150;
export const SC = { n: 240, cost: { base: 6, perCall: 0.02, perChange: 0.04 } };
const MATS = [
  { name: '돌', color: '#8b93a7' }, { name: '풀', color: '#30a46c' }, { name: '보석', color: '#8e4ec6' }, { name: '상자', color: '#c9813a' },
];
const rand = D.rng(5);
// 맵에 놓인 순서 (재질이 뒤섞여 있다)
export const PLACED = Array.from({ length: SC.n }, () => ({ m: Math.floor(rand() * MATS.length), x: 12 + rand() * 296, y: 48 + rand() * 30 }));

export function drawOrder(sorted) {
  return sorted ? sortByMaterial(PLACED, (o) => o.m) : PLACED;
}
export function frameCostFor(sorted) {
  const order = drawOrder(sorted);
  return submitMs({ calls: order.length, changes: countStateChanges(order.map((o) => o.m)) }, SC.cost);
}

function shape(ctx, o) {
  ctx.fillStyle = MATS[o.m].color;
  if (o.m === 0) { ctx.beginPath(); ctx.arc(o.x, o.y, 2.5, 0, Math.PI * 2); ctx.fill(); }
  else if (o.m === 1) { ctx.beginPath(); ctx.moveTo(o.x, o.y - 3); ctx.lineTo(o.x + 3, o.y + 2); ctx.lineTo(o.x - 3, o.y + 2); ctx.fill(); }
  else if (o.m === 2) { ctx.beginPath(); ctx.moveTo(o.x, o.y - 3); ctx.lineTo(o.x + 2.5, o.y); ctx.lineTo(o.x, o.y + 3); ctx.lineTo(o.x - 2.5, o.y); ctx.fill(); }
  else ctx.fillRect(o.x - 2.5, o.y - 2.5, 5, 5);
}

export default {
  id: 'perf-state-change',
  keys: [],
  frames: FRAMES,
  speed: () => 0.5,
  variants: [
    { label: 'OFF', sub: '놓인 순서대로 그림', params: { sorted: false } },
    { label: 'ON', sub: '같은 재질끼리 정렬해서 그림', params: { sorted: true } },
  ],
  input: () => ({}),
  init: ({ params }) => {
    const order = drawOrder(params.sorted);
    const cost = frameCostFor(params.sorted);
    return { order, cost, changes: countStateChanges(order.map((o) => o.m)), tl: vsyncTimeline(Array(FRAMES).fill(cost)) };
  },
  update() {},
  trace: (s) => ({ changes: s.changes, cost: +s.cost.toFixed(2) }),
  draw(ctx, s, { frame, params, assets }) {
    ctx.fillStyle = PAPER; ctx.fillRect(0, 0, 320, 180);
    simTag(ctx, '설정 바꾸기 1번 = 0.04ms (시뮬레이션)', 30);
    runScene(ctx, { x: 6, y: 38, w: 308, h: 54, t: contentTime(s.tl, frame), assets, back: (c) => PLACED.forEach((o) => shape(c, o)) });
    freshLamp(ctx, 12, 46, freshAt(s.tl, frame));
    card(ctx, 4, 96, 312, 44);
    D.text(ctx, '그리는 순서 (칸 하나 = 물체 하나, 위 눈금 = 재질 바꿈)', 10, 102, { size: 8, color: MUTED });
    const per = 120, cw = 2.5;
    s.order.forEach((o, i) => {
      const x = 10 + (i % per) * cw, y = 106 + Math.floor(i / per) * 10;
      ctx.fillStyle = MATS[o.m].color; ctx.fillRect(x, y + 2, cw, 6);
      if (i === 0 || o.m !== s.order[i - 1].m) { ctx.fillStyle = D.C.ink; ctx.fillRect(x, y, 1, 2); }
    });
    const over = s.cost > VSYNC;
    D.text(ctx, `드로우 콜 ${s.order.length}번 · 상태 변경 ${s.changes}번`, 10, 132, { size: 9, color: D.C.white, bg: s.changes > MATS.length ? D.C.off : D.C.on });
    D.text(ctx, `CPU ${s.cost.toFixed(1)}ms → ${over ? '30fps' : '60fps'}`, 308, 132, { size: 9, align: 'right', color: D.C.white, bg: over ? D.C.off : D.C.on });
    frameGraph(ctx, { x: 4, y: 144, w: 312, h: 33, bars: costBars(s.tl), now: frame, total: FRAMES, maxMs: 25, title: '프레임 작업 시간 (CPU)' });
  },
};
