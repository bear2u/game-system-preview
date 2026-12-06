import * as D from '../src/engine/draw.js';
import { createRewardBox, FIXED_REWARD } from '../src/core/fun-a.js';
import { card, ground, coin, GOLD, GEM } from '../src/engine/fun-a-ui.js';

const GROUND = 140;
const OPENS = Array.from({ length: 9 }, (_, i) => 18 + i * 30);
const CHEST_X = 112;
const MAXV = 30;

export default {
  id: 'fun-variable-reward',
  keys: ['열기'],
  frames: 300,
  variants: [
    { label: 'OFF', sub: '고정 보상: 늘 10골드', params: { variable: false } },
    { label: 'ON', sub: '가변 보상: 종류·양이 매번 다름', params: { variable: true } },
  ],
  input: (f) => ({ 열기: OPENS.some((o) => f >= o && f < o + 4) }),
  init: ({ params }) => ({ box: createRewardBox({ variable: params.variable, rand: D.rng(24) }), got: [], prev: false, since: 99, last: null, f: 0 }),
  update(s, inp, { frame }) {
    s.f = frame;
    s.since++;
    if (inp.열기 && !s.prev) {
      s.last = s.box.open();
      s.got.push(s.last);
      s.since = 0;
    }
    s.prev = inp.열기;
  },
  trace: (s) => ({ n: s.got.length, sum: s.got.reduce((a, r) => a + r.value, 0) }),
  draw(ctx, s, { assets, params }) {
    D.background(ctx, { pit: false });
    ground(ctx, 320, GROUND);
    D.sprite(ctx, assets.hero, 62, GROUND + 1, 42);
    // 상자: 연 직후에는 뚜껑이 튀고, 잠시 뒤 새 상자로 바뀐다
    const k = Math.max(0, 1 - s.since / 12);
    D.sprite(ctx, assets.crate, CHEST_X, GROUND + 1 - k * 6, 28, { flash: k * 0.7, sy: 1 - k * 0.15 });
    // 다음 상자 예고: 고정이면 이미 아는 값, 가변이면 물음표
    if (s.since > 14) {
      if (params.variable) D.text(ctx, '?', CHEST_X, GROUND - 40, { size: 16, color: D.C.white, bg: GEM, align: 'center', weight: 900 });
      else D.text(ctx, `${FIXED_REWARD.amount}골드`, CHEST_X, GROUND - 40, { size: 9, color: D.C.white, bg: '#8b93a7', align: 'center' });
    }
    // 나온 보상: 위로 떠오른다
    if (s.last && s.since < 26) {
      const y = GROUND - 36 - s.since * 1.4;
      const r = s.last;
      if (r.kind === '골드') {
        const n = r.amount / 5;
        for (let i = 0; i < n; i++) coin(ctx, CHEST_X - (n - 1) * 6 + i * 12, y);
      } else {
        for (let i = 0; i < r.amount; i++) D.sprite(ctx, assets.gem, CHEST_X - (r.amount - 1) * 9 + i * 18, y + 8, 18);
      }
      const big = r.value >= 20;
      D.text(ctx, `${r.kind} ${r.amount}${r.kind === '골드' ? '' : '개'}`, CHEST_X, y - 16, { size: big ? 12 : 10, color: D.C.white, bg: big ? GEM : D.C.ink, align: 'center' });
    }
    // 오른쪽: 상자마다 받은 가치 막대
    const gx = 176, gy = 36, gw = 136, gh = 80;
    card(ctx, gx - 6, gy - 8, gw + 12, gh + 34);
    D.text(ctx, '상자별 가치 (골드 환산)', gx, gy, { size: 8 });
    const bw = 12;
    const baseY = gy + gh;
    s.got.forEach((r, i) => {
      const h = (r.value / MAXV) * (gh - 14);
      ctx.fillStyle = r.kind === '골드' ? GOLD : GEM;
      ctx.fillRect(gx + i * (bw + 3), baseY - h, bw, h);
    });
    // 평균선 10
    const ay = baseY - (FIXED_REWARD.value / MAXV) * (gh - 14);
    ctx.strokeStyle = 'rgba(27,31,39,0.5)'; ctx.setLineDash([3, 2]);
    ctx.beginPath(); ctx.moveTo(gx, ay); ctx.lineTo(gx + gw, ay); ctx.stroke(); ctx.setLineDash([]);
    ctx.fillStyle = 'rgba(27,31,39,0.3)'; ctx.fillRect(gx, baseY, gw, 1);
    const n = s.got.length;
    const avg = n ? s.got.reduce((a, r) => a + r.value, 0) / n : 0;
    D.text(ctx, `${n}개 · 평균 ${avg.toFixed(1)}골드`, gx, baseY + 12, { size: 9, color: D.C.white, bg: params.variable ? D.C.on : D.C.off });
  },
};
