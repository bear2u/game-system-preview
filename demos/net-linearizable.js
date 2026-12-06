import { linearize } from '../src/core/net-b.js';
import * as D from '../src/engine/draw.js';
import { plain, chip } from '../src/engine/net-b-ui.js';

const T_END = 130; // 기록 시간축(프레임)
const X0 = 70, X1 = 306;
const tx = (t) => X0 + ((X1 - X0) * t) / T_END;
const COL = { A: '#3e63dd', B: '#8e4ec6', C: '#0d9488' };
// 경매 최고가 하나(처음 300골드). A가 500을 쓰는 동안 C가 읽고, A가 끝난 뒤 B가 읽는다.
export const history = (bRead) => [
  { who: 'A', kind: 'w', value: 500, start: 20, end: 60 },
  { who: 'C', kind: 'r', value: 300, start: 30, end: 50 },
  { who: 'B', kind: 'r', value: bRead, start: 80, end: 110 },
];
const ROW_Y = { A: 50, C: 74, B: 98 };

// 한 줄 순서가 있으면 각 연산 구간 안에 순서대로 점을 찍는다
function points(ops, order) {
  let prev = -Infinity;
  return order.map((i) => { const p = Math.min(ops[i].end, Math.max(ops[i].start + 4, prev + 6)); prev = p; return { i, p }; });
}

export default {
  id: 'net-linearizable',
  keys: [],
  frames: 200,
  variants: [
    { label: '개념', color: D.C.off, sub: 'B는 아직 옛 값인 복제 서버에서 읽음', params: { bRead: 300 } },
    { label: '개념', color: D.C.on, sub: '읽기도 최신 값을 가진 서버에서', params: { bRead: 500 } },
  ],
  input: () => ({}),
  init: ({ params }) => {
    const ops = history(params.bRead);
    return { ops, order: linearize(ops, 300), f: 0 };
  },
  update(s, inp, { frame }) { s.f = frame; },
  trace: (s) => ({ f: s.f, order: s.order && s.order.map((i) => s.ops[i].who) }),
  draw(ctx, s) {
    plain(ctx);
    D.text(ctx, '경매 최고가 하나 (처음 300골드) · 시간 →', 8, 32, { size: 9, color: D.C.white, bg: D.C.ink });
    const now = Math.min(T_END, Math.floor(s.f * 1.6)); // 판정을 오래 보이게 시간 줄을 1.6배 빨리 그린다
    for (const o of s.ops) {
      const y = ROW_Y[o.who];
      D.text(ctx, `플레이어 ${o.who}`, 8, y + 8, { size: 9, color: D.C.ink });
      if (now < o.start) continue;
      const e = Math.min(now, o.end);
      const done = now >= o.end;
      const label = o.kind === 'w' ? `쓰기 ${o.value}` : done ? `읽기 → ${o.value}` : '읽는 중';
      const wide = tx(o.end) - tx(o.start) > 50;
      chip(ctx, tx(o.start), y, Math.max(4, tx(e) - tx(o.start)), 16, COL[o.who], wide && tx(e) - tx(o.start) > 50 ? label : '', { size: 9, r: 3 });
      if (!wide && done) D.text(ctx, label, tx(o.end) + 4, y + 8, { size: 9, color: COL[o.who] });
    }
    ctx.fillStyle = D.C.ink; ctx.fillRect(tx(now), 44, 1.5, 76);
    if (s.f * 1.6 < T_END + 8) return;
    // 판정
    if (s.order) {
      const pts = points(s.ops, s.order);
      pts.forEach(({ i, p }) => {
        const y = ROW_Y[s.ops[i].who];
        ctx.fillStyle = D.C.ink;
        ctx.beginPath(); ctx.arc(tx(p), y + 16, 4, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = 'rgba(27,31,39,0.5)'; ctx.setLineDash([2, 2]);
        ctx.beginPath(); ctx.moveTo(tx(p), y + 20); ctx.lineTo(tx(p), 128); ctx.stroke(); ctx.setLineDash([]);
      });
      const str = s.order.map((i) => `${s.ops[i].who} ${s.ops[i].kind === 'w' ? '쓰기' : '읽기'} ${s.ops[i].value}`).join(' → ');
      D.text(ctx, `한 줄 순서: ${str}`, 8, 140, { size: 9, color: D.C.white, bg: D.C.on });
      D.text(ctx, '각자 본 값이 이 한 줄 순서로 설명됨 · 선형화 가능', 8, 166, { size: 10, color: D.C.white, bg: D.C.on });
    } else {
      const a = s.ops[0], b = s.ops[2];
      ctx.strokeStyle = D.C.off; ctx.lineWidth = 2; ctx.setLineDash([4, 3]);
      ctx.beginPath(); ctx.moveTo(tx(a.end), ROW_Y.A + 16); ctx.lineTo(tx(b.start), ROW_Y.B); ctx.stroke(); ctx.setLineDash([]);
      D.text(ctx, 'A 쓰기가 끝난 뒤 B가 시작했는데 300을 봄', 8, 140, { size: 9, color: D.C.white, bg: D.C.off });
      D.text(ctx, 'B를 A 앞에 놓으면 시간 순서를 어김 · 선형화 불가', 8, 166, { size: 10, color: D.C.white, bg: D.C.off });
    }
  },
};
