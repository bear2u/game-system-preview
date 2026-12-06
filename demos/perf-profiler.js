import { topSections } from '../src/core/perf-c.js';
import * as D from '../src/engine/draw.js';
import { card, tag, BUDGET, MUTED } from '../src/engine/perf-c-ui.js';

// 한 프레임의 구간별 시간(ms, 가상의 측정값)
const SECTIONS = [
  { name: '그림자', ms: 3.5, color: '#6e56cf' },
  { name: '불투명', ms: 5, color: '#3e63dd' },
  { name: '파티클', ms: 10, color: '#e5484d' },
  { name: '후처리', ms: 2.5, color: '#12a594' },
  { name: 'AI', ms: 1.5, color: '#ffb224' },
  { name: '물리', ms: 1.5, color: '#8b93a7' },
];
const X0 = 12, PX = 10, BAR_Y = 40;
const ASK = 40, FIX = 80, FIX_LEN = 24;
const ease = (k) => 1 - (1 - Math.max(0, Math.min(1, k))) ** 3;

export default {
  id: 'perf-profiler',
  keys: [],
  frames: 200,
  variants: [
    { label: 'OFF', sub: '감으로 고침: "AI가 느린 것 같은데?"', params: { target: 'AI', to: 0.5, measured: false } },
    { label: 'ON', sub: 'GPU 타이머로 재고 1등부터', params: { target: '파티클', to: 2.5, measured: true } },
  ],
  init: () => ({ secs: SECTIONS.map((s) => ({ ...s })), f: 0, before: SECTIONS.reduce((a, s) => a + s.ms, 0) }),
  update(s, inp, { frame, params }) {
    s.f = frame;
    const k = ease((frame - FIX) / FIX_LEN);
    s.secs = SECTIONS.map((x) => (x.name === params.target ? { ...x, ms: x.ms + (params.to - x.ms) * k } : { ...x }));
  },
  trace: (s) => ({ total: +s.secs.reduce((a, x) => a + x.ms, 0).toFixed(1) }),
  draw(ctx, s, { params }) {
    ctx.fillStyle = '#eef1f6'; ctx.fillRect(0, 0, 320, 180);
    const total = s.secs.reduce((a, x) => a + x.ms, 0);
    // 프레임 막대: 구간을 이어 붙인다
    D.text(ctx, '한 프레임 (1칸 = 1ms)', X0, 28, { size: 9, color: MUTED });
    let x = X0;
    for (const sec of s.secs) {
      const w = sec.ms * PX;
      ctx.fillStyle = sec.color; ctx.fillRect(x, BAR_Y, w - 1, 20);
      if (w > 22) D.text(ctx, sec.name, x + w / 2, BAR_Y + 10, { size: 8, color: D.C.white, align: 'center' });
      if (sec.name === params.target && s.f >= ASK) { ctx.strokeStyle = D.C.ink; ctx.lineWidth = 2; ctx.strokeRect(x - 1, BAR_Y - 2, w + 1, 24); ctx.lineWidth = 1; }
      x += w;
    }
    const bx = X0 + BUDGET * PX;
    ctx.strokeStyle = D.C.on; ctx.setLineDash([3, 2]); ctx.beginPath(); ctx.moveTo(bx, BAR_Y - 6); ctx.lineTo(bx, BAR_Y + 26); ctx.stroke(); ctx.setLineDash([]);
    D.text(ctx, '예산 16.7ms', bx, BAR_Y + 32, { size: 8, color: D.C.on, align: 'center' });
    // 가운데: 어디를 고칠지 정하는 방법
    card(ctx, 10, 86, 300, 58);
    if (!params.measured) {
      D.text(ctx, '재지 않고 짐작', 18, 96, { size: 9, color: MUTED });
      if (s.f >= ASK) D.text(ctx, '"적이 많으니 AI가 느린 것 같은데?" → AI를 1/3로', 18, 116, { size: 10 });
      if (s.f >= FIX + FIX_LEN) D.text(ctx, `AI 1.5ms → 0.5ms: 줄인 시간 1.0ms뿐`, 18, 133, { size: 10, color: D.C.off });
    } else {
      D.text(ctx, 'GPU 타이머 측정 상위 3개', 18, 96, { size: 9, color: MUTED });
      const top = topSections(SECTIONS, 3);
      top.forEach((t, i) => {
        if (s.f < ASK + i * 10) return;
        const y = 110 + i * 14;
        ctx.fillStyle = t.color; ctx.fillRect(18, y - 4, 8, 8);
        D.text(ctx, `${i + 1}. ${t.name}`, 30, y, { size: 10, weight: i === 0 ? 800 : 700 });
        D.text(ctx, `${t.ms}ms · ${t.pct}%`, 150, y, { size: 10, align: 'right', color: i === 0 ? D.C.off : D.C.ink });
      });
      if (s.f >= FIX + FIX_LEN) {
        D.text(ctx, '1등 파티클 겹침 줄이기', 300, 110, { size: 9, color: D.C.on, align: 'right' });
        D.text(ctx, '10ms → 2.5ms', 300, 124, { size: 10, color: D.C.on, align: 'right' });
      }
    }
    const ok = total <= BUDGET;
    const msg = s.f < FIX ? `프레임 ${total.toFixed(1)}ms · 예산 초과` : `프레임 ${s.before.toFixed(1)}ms → ${total.toFixed(1)}ms`;
    D.text(ctx, msg, 160, 164, { size: 11, color: D.C.white, bg: ok ? D.C.on : D.C.off, align: 'center' });
    tag(ctx, 320, '측정값은 가상 (시뮬레이션)', 28);
  },
};
