import { indirectFrame } from '../src/core/perf-a.js';
import * as D from '../src/engine/draw.js';
import { simTag, card, MUTED, PAPER } from '../src/engine/perf-a-ui.js';

const MS_PER_FRAME = 0.1; // 그림 1프레임 = 0.1ms
export const ID = { cost: { submit: 1, cull: 2, readback: 3, draw: 6 }, count: 137 };
const KIND = { submit: ['부탁', '#3e63dd'], cull: ['고르기', '#8e4ec6'], wait: ['기다림', '#e5484d'], draw: ['그리기', '#30a46c'] };

function arrow(ctx, x1, y1, x2, y2, color, label) {
  ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
  const a = Math.atan2(y2 - y1, x2 - x1);
  ctx.beginPath(); ctx.moveTo(x2, y2); ctx.lineTo(x2 - 7 * Math.cos(a - 0.4), y2 - 7 * Math.sin(a - 0.4)); ctx.lineTo(x2 - 7 * Math.cos(a + 0.4), y2 - 7 * Math.sin(a + 0.4)); ctx.fill();
  ctx.lineWidth = 1;
  if (label) D.text(ctx, label, (x1 + x2) / 2, (y1 + y2) / 2 - 7, { size: 8, color: D.C.white, bg: color, align: 'center' });
}
function box(ctx, x, y, w, h, title, busy) {
  card(ctx, x, y, w, h, busy ? '#ffffff' : 'rgba(255,255,255,0.6)');
  ctx.strokeStyle = busy ? D.C.ink : '#c3c8d2'; ctx.lineWidth = 1.5; D.roundRect(ctx, x, y, w, h, 5); ctx.stroke(); ctx.lineWidth = 1;
  D.text(ctx, title, x + w / 2, y + 10, { size: 10, align: 'center' });
}

export default {
  id: 'perf-indirect-draw',
  keys: [],
  frames: 150,
  variants: [
    { label: '개념', color: D.C.off, sub: 'CPU가 개수를 받아서 그리기 부탁', params: { indirect: false } },
    { label: '개념', color: D.C.on, sub: 'GPU가 메모를 보고 바로 그림 (간접)', params: { indirect: true } },
  ],
  input: () => ({}),
  init: ({ params }) => ({ r: indirectFrame(ID.cost, params.indirect) }),
  update() {},
  trace: (s) => ({ total: s.r.total, cpuWait: s.r.cpuWait, gpuIdle: s.r.gpuIdle }),
  draw(ctx, s, { frame, params }) {
    ctx.fillStyle = PAPER; ctx.fillRect(0, 0, 320, 180);
    simTag(ctx, '한 프레임 안을 늘려서 봄 (개념)', 30);
    const t = frame * MS_PER_FRAME;
    const now = (lane) => s.r.segs.find((g) => g.lane === lane && t >= g.from && t < g.to);
    const cpuNow = now('cpu'), gpuNow = now('gpu');
    const cullDone = s.r.segs.find((g) => g.kind === 'cull').to <= t;
    // 위: CPU · 메모 · GPU
    box(ctx, 8, 40, 70, 46, 'CPU', cpuNow && cpuNow.kind !== 'wait');
    box(ctx, 242, 40, 70, 46, 'GPU', gpuNow && gpuNow.kind !== 'wait');
    for (const [b, x] of [[cpuNow, 43], [gpuNow, 277]]) if (b) D.text(ctx, KIND[b.kind][0], x, 72, { size: 8, align: 'center', color: D.C.white, bg: KIND[b.kind][1] });
    if (params.indirect && !cpuNow && t < s.r.total) D.text(ctx, '다른 일 가능', 43, 72, { size: 8, align: 'center', color: D.C.on });
    if (params.indirect) {
      card(ctx, 112, 62, 96, 26, '#fff8e6');
      D.text(ctx, '메모(간접 인자 버퍼)', 160, 69, { size: 7, color: MUTED, align: 'center' });
      D.text(ctx, `그릴 개수: ${cullDone ? ID.count : '?'}`, 160, 80, { size: 9, align: 'center', color: cullDone ? D.C.ink : MUTED });
      if (cpuNow?.kind === 'submit') arrow(ctx, 80, 50, 238, 50, '#3e63dd', '고르기 + 메모 보고 그리기');
      if (gpuNow?.kind === 'cull') arrow(ctx, 240, 74, 210, 74, '#8e4ec6');
      if (gpuNow?.kind === 'draw') arrow(ctx, 210, 70, 240, 70, '#30a46c');
    } else {
      const wait = s.r.segs.filter((g) => g.kind === 'wait' && g.lane === 'cpu')[0];
      const back = t >= s.r.segs.find((g) => g.kind === 'cull').to && t < wait.to;
      if (cpuNow?.kind === 'submit' && t < 1) arrow(ctx, 80, 50, 238, 50, '#3e63dd', '보이는 것 골라줘');
      if (back) arrow(ctx, 238, 70, 82, 70, '#e5484d', `개수 ${ID.count} 돌려보냄`);
      if (cpuNow?.kind === 'submit' && t >= 1) arrow(ctx, 80, 50, 238, 50, '#3e63dd', `${ID.count}개 그려줘`);
    }
    // 아래: 시간 줄
    card(ctx, 4, 94, 312, 56);
    const X = 36, PX = 20;
    D.text(ctx, 'CPU', 10, 109, { size: 9 }); D.text(ctx, 'GPU', 10, 131, { size: 9 });
    for (const g of s.r.segs) {
      if (g.from >= t) continue;
      const y = g.lane === 'cpu' ? 102 : 124, x0 = X + g.from * PX, x1 = X + Math.min(g.to, t) * PX;
      ctx.fillStyle = KIND[g.kind][1]; ctx.globalAlpha = g.kind === 'wait' ? 0.35 : 1; ctx.fillRect(x0, y, x1 - x0 - 0.5, 14); ctx.globalAlpha = 1;
      if (x1 - x0 > 36) D.text(ctx, KIND[g.kind][0], (x0 + x1) / 2, y + 7, { size: 8, align: 'center', color: g.kind === 'wait' ? D.C.off : D.C.white });
    }
    ctx.fillStyle = 'rgba(27,31,39,0.5)'; ctx.fillRect(X + Math.min(t, 13.5) * PX, 98, 1, 46);
    D.text(ctx, `${Math.min(t, s.r.total).toFixed(1)}ms`, 308, 142, { size: 8, align: 'right', color: MUTED });
    if (t >= s.r.total) {
      const ok = s.r.cpuWait === 0;
      D.text(ctx, `한 프레임 ${s.r.total}ms · CPU 기다림 ${s.r.cpuWait}ms · GPU 놂 ${s.r.gpuIdle}ms`, 160, 165, { size: 10, align: 'center', color: D.C.white, bg: ok ? D.C.on : D.C.off });
    }
  },
};
