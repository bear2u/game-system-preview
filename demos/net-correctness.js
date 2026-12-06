import { interleavings, runChest } from '../src/core/net-b.js';
import * as D from '../src/engine/draw.js';
import { plain, chip } from '../src/engine/net-b-ui.js';

const ROW = 22; // 한 줄을 드러내는 간격(프레임)
const COL = { A: '#3e63dd', B: '#8e4ec6' };
const NAME = { check: '확인', take: '꺼냄', checkTake: '확인+꺼냄' };
const split = (who) => [{ who, op: 'check' }, { who, op: 'take' }];
const whole = (who) => [{ who, op: 'checkTake' }];

export default {
  id: 'net-correctness',
  keys: [],
  frames: 200,
  variants: [
    { label: '개념', color: D.C.off, sub: '확인하고 나서 따로 꺼냄 (두 단계)', params: { steps: split } },
    { label: '개념', color: D.C.on, sub: '확인과 꺼내기를 한 단계로', params: { steps: whole } },
  ],
  input: () => ({}),
  init: ({ params }) => {
    const orders = interleavings(params.steps('A'), params.steps('B'));
    return { orders, results: orders.map((o) => runChest(o, 1)), f: 0 };
  },
  update(s, inp, { frame }) { s.f = frame; },
  trace: (s) => ({ f: s.f, bad: s.results.filter((r) => !r.ok).length, n: s.results.length }),
  draw(ctx, s) {
    plain(ctx);
    D.text(ctx, '약속: 상자 속 보석 1개는 한 명만 받는다', 8, 32, { size: 10, color: D.C.white, bg: D.C.ink });
    D.text(ctx, '가능한 순서를 모두 돌려 대조', 312, 32, { size: 8, color: '#5b6170', align: 'right' });
    let bad = 0, shown = 0;
    s.orders.forEach((o, k) => {
      const t = s.f - 12 - k * ROW;
      if (t < 0) return;
      const y = 48 + k * 17;
      D.text(ctx, `${k + 1}`, 10, y + 7, { size: 9, color: '#5b6170' });
      const w = o.length === 4 ? 40 : 84;
      o.forEach((st, i) => {
        if (t < i * 3) return;
        chip(ctx, 22 + i * (w + 3), y, w, 14, COL[st.who], `${st.who} ${NAME[st.op]}`, { size: 8, r: 3 });
      });
      if (t < o.length * 3 + 4) return;
      const r = s.results[k];
      shown++;
      if (!r.ok) bad++;
      D.text(ctx, `보석 ${r.given}개 나옴 · ${r.ok ? '지킴' : '어김'}`, 202, y + 7, { size: 9, color: D.C.white, bg: r.ok ? D.C.on : D.C.off });
    });
    const done = shown === s.orders.length;
    D.text(ctx, `규칙을 어긴 순서 ${bad}/${s.orders.length}${done ? '' : ' …'}`, 8, 166, { size: 10, color: D.C.white, bg: done ? (bad ? D.C.off : D.C.on) : D.C.ink });
    if (done) D.text(ctx, bad ? '운 좋은 순서에서만 맞음' : '어떤 순서로 와도 맞음', 312, 166, { size: 9, color: bad ? D.C.off : D.C.on, align: 'right' });
  },
};
