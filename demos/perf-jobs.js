import { scheduleJobs, runInFinishOrder } from '../src/core/perf-c.js';
import * as D from '../src/engine/draw.js';
import { card, tag, BUDGET, MUTED } from '../src/engine/perf-c-ui.js';

const N = 32, LANES = ['메인', '코어 2', '코어 3', '코어 4'];
const X0 = 46, PX = 10, LY = 34, LH = 15; // 시간 축: 1ms = 10px
const CYCLE = 100, SWEEP = 80, SPAN_MS = 26;
const costs = (() => { const r = D.rng(11); return Array.from({ length: N }, () => +(0.3 + r() * 0.9).toFixed(2)); })();

export default {
  id: 'perf-jobs',
  keys: [],
  frames: 200,
  variants: [
    { label: 'OFF', sub: '적 AI 32개를 메인 스레드 혼자', params: { workers: 1 } },
    { label: 'ON', sub: '잡 32개로 나눠 코어 4개에', params: { workers: 4 } },
  ],
  init: ({ params }) => {
    const plan = scheduleJobs(costs, params.workers);
    const run = runInFinishOrder(plan.spans, (job) => job);
    return { plan, run, now: 0, done: 0 };
  },
  update(s, inp, { frame }) {
    const k = frame % CYCLE;
    s.now = Math.min(SPAN_MS, (k / SWEEP) * SPAN_MS); // 한 프레임 안의 시간을 느리게 훑는다
    s.done = s.plan.spans.filter((p) => p.end <= s.now).length;
  },
  trace: (s) => ({ now: +s.now.toFixed(1), done: s.done, ms: +s.plan.makespan.toFixed(1) }),
  draw(ctx, s, { params }) {
    ctx.fillStyle = '#eef1f6'; ctx.fillRect(0, 0, 320, 180);
    card(ctx, 4, 22, 312, 82);
    LANES.forEach((name, i) => {
      const y = LY + i * LH;
      D.text(ctx, name, 10, y + 6, { size: 9, color: i < params.workers ? D.C.ink : MUTED });
      ctx.fillStyle = 'rgba(27,31,39,0.06)'; ctx.fillRect(X0, y, SPAN_MS * PX, LH - 3);
      if (i >= params.workers) D.text(ctx, '놀고 있음', X0 + 4, y + 6, { size: 8, color: MUTED });
    });
    for (const p of s.plan.spans) {
      if (p.start >= s.now) continue;
      const w = (Math.min(p.end, s.now) - p.start) * PX;
      ctx.fillStyle = p.job % 2 ? '#3e63dd' : '#7b96f0';
      ctx.fillRect(X0 + p.start * PX, LY + p.worker * LH, Math.max(1, w - 0.5), LH - 3);
    }
    // 16.7ms 예산선과 현재 시각
    const bx = X0 + BUDGET * PX;
    ctx.strokeStyle = D.C.off; ctx.setLineDash([3, 2]); ctx.beginPath(); ctx.moveTo(bx, LY - 10); ctx.lineTo(bx, LY + 4 * LH); ctx.stroke(); ctx.setLineDash([]);
    D.text(ctx, '예산 16.7ms', bx + 3, LY - 6, { size: 8, color: D.C.off });
    ctx.fillStyle = D.C.ink; ctx.fillRect(X0 + s.now * PX, LY - 4, 1.5, 4 * LH + 2);
    D.text(ctx, `${s.now.toFixed(1)}ms`, X0 + s.now * PX, LY + 4 * LH + 3, { size: 8, align: 'center' });
    // 적 32마리: 결과는 끝난 순서와 상관없이 자기 번호 자리에 들어간다
    D.text(ctx, '적 AI 결과 (번호 자리에 저장)', 8, 112, { size: 9, color: MUTED });
    const doneSet = new Set(s.run.finishOrder.slice(0, s.done));
    for (let i = 0; i < N; i++) {
      const x = 12 + (i % 16) * 19, y = 127 + Math.floor(i / 16) * 17;
      ctx.fillStyle = doneSet.has(i) ? D.C.on : '#c3c8d2';
      ctx.beginPath(); ctx.arc(x + 6, y, 7, 0, 7); ctx.fill();
      D.text(ctx, String(i), x + 6, y, { size: 7, color: D.C.white, align: 'center' });
    }
    const ms = s.plan.makespan, over = ms > BUDGET;
    D.text(ctx, `AI 계산 ${ms.toFixed(1)}ms ${over ? '· 예산 초과' : '· 예산 안'}`, 160, 166, { size: 10, color: D.C.white, bg: over ? D.C.off : D.C.on, align: 'center' });
    tag(ctx, 320, '잡 비용은 가상 (시뮬레이션)', 12);
  },
};
