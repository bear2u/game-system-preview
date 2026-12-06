import { photonLatency, stageAt } from '../src/core/net-b.js';
import * as D from '../src/engine/draw.js';
import { plain, chip, card } from '../src/engine/net-b-ui.js';

const PRESS = 12; // 이 프레임에 버튼을 누른다. 1프레임 = 1ms로 늘려 보여 준다.
const SCALE_MS = 140;
const X0 = 12, X1 = 308;
const mx = (t) => X0 + ((X1 - X0) * t) / SCALE_MS;
const SCOL = ['#8e4ec6', '#3e63dd', '#0d9488', '#f76b15'];
export const CHAINS = {
  tv: [{ name: '입력 장치', ms: 8 }, { name: '게임 계산', ms: 33 }, { name: '네트워크', ms: 40 }, { name: '화면', ms: 50 }],
  tuned: [{ name: '입력 장치', ms: 2 }, { name: '게임 계산', ms: 33 }, { name: '네트워크', ms: 40 }, { name: '화면', ms: 12 }],
};

export default {
  id: 'net-photon-latency',
  keys: ['공격'],
  frames: 180,
  variants: [
    { label: '개념', color: D.C.off, sub: '무선 패드 + TV 화질 후처리', params: { chain: 'tv' } },
    { label: '개념', color: D.C.on, sub: '유선 패드 + TV 게임 모드', params: { chain: 'tuned' } },
  ],
  input: (f) => ({ 공격: f >= PRESS && f < PRESS + 8 }),
  init: ({ params }) => {
    const stages = CHAINS[params.chain];
    return { stages, ...photonLatency(stages), f: 0 };
  },
  update(s, inp, { frame }) { s.f = frame; },
  trace: (s) => ({ f: s.f, total: s.total, slowest: s.slowest, at: stageAt(s.stages, s.f - PRESS) }),
  draw(ctx, s, { assets }) {
    plain(ctx);
    const t = s.f - PRESS;
    const at = stageAt(s.stages, t);
    D.text(ctx, '버튼부터 화면 빛까지 (1ms를 1프레임으로 늘림)', 8, 30, { size: 9, color: D.C.white, bg: D.C.ink });
    // 구간 막대 (두 화면 같은 눈금)
    let acc = 0;
    s.stages.forEach((st, i) => {
      const a = mx(acc), b = mx(acc + st.ms);
      const slow = st.name === s.slowest;
      chip(ctx, a, 50, b - a - 1, 22, SCOL[i], '', { r: 2, stroke: slow ? D.C.off : null, lw: 3 });
      const mid = (a + b) / 2;
      if (b - a > 44) D.text(ctx, st.name, mid, 61, { size: 8, color: D.C.white, align: 'center' });
      D.text(ctx, `${st.ms}ms`, Math.max(mid, X0 + 10), 80, { size: 8, color: slow ? D.C.off : SCOL[i], align: 'center' });
      if (b - a <= 44) D.text(ctx, st.name, Math.max(mid, X0 + 18), 44, { size: 8, color: SCOL[i], align: 'center' });
      acc += st.ms;
    });
    // 신호 점
    if (t >= 0) {
      const x = mx(Math.min(t, s.total));
      ctx.fillStyle = D.C.white; ctx.strokeStyle = D.C.ink; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(x, 61, 5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    }
    // 패드와 화면
    card(ctx, 14, 96, 70, 40, '#2c3340');
    ctx.fillStyle = t >= 0 && t < 20 ? D.C.accent : '#5b6170';
    ctx.beginPath(); ctx.arc(64, 116, 8, 0, Math.PI * 2); ctx.fill();
    D.text(ctx, '공격', 32, 116, { size: 9, color: D.C.white });
    card(ctx, 190, 92, 110, 50, '#1b1f27');
    ctx.fillStyle = '#8fd3ff'; ctx.fillRect(196, 98, 98, 38);
    const shown = at >= s.stages.length;
    D.sprite(ctx, assets.hero, 230, 134, 32, { flash: shown && t - s.total < 10 ? 1 : 0, rot: shown ? -0.3 : 0 });
    if (shown) D.text(ctx, '공격!', 268, 110, { size: 10, color: D.C.white, bg: D.C.on, align: 'center' });
    const now = t < 0 ? '누르기 전' : shown ? `${s.total}ms에 화면에 보임` : `누른 뒤 ${t}ms · ${s.stages[at].name} 지나는 중`;
    D.text(ctx, now, 96, 150, { size: 9, color: D.C.ink });
    const slowMs = s.stages.find((x) => x.name === s.slowest).ms;
    D.text(ctx, `합계 ${s.total}ms · 가장 큰 구간: ${s.slowest} ${slowMs}ms`, 8, 168, { size: 10, color: D.C.white, bg: s.total > 100 ? D.C.off : D.C.on });
  },
};
