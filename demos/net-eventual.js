import { createReplicaSim, lwwMerge, overwrite } from '../src/core/net-b.js';
import * as D from '../src/engine/draw.js';
import { tag, card, sec } from '../src/engine/net-b-ui.js';

// 용사 점수가 서버 1, 2, 3에 차례로 기록되고, 다른 서버에는 지연(0.33~1.58초) 뒤 전해진다.
export const RANK = {
  count: 3, initial: 100,
  writes: [{ at: 15, origin: 0, value: 120 }, { at: 45, origin: 1, value: 150 }, { at: 75, origin: 2, value: 180 }],
  delays: [[0, 20, 95], [80, 0, 25], [30, 45, 0]],
};
const STOP = 75; // 마지막 변경
const CX = [55, 160, 265];
const VCOL = { 100: '#9aa1ae', 120: '#8e4ec6', 150: '#f76b15', 180: '#3e63dd' };

export default {
  id: 'net-eventual',
  keys: [],
  frames: 200,
  variants: [
    { label: 'OFF', sub: '받은 순서대로 덮어씀', params: { lww: false } },
    { label: 'ON', sub: '버전이 더 새로우면만 바꿈', params: { lww: true } },
  ],
  input: () => ({}),
  init: ({ params }) => ({ sim: createReplicaSim({ ...RANK, merge: params.lww ? lwwMerge : overwrite }), agreedAt: null }),
  update(s, inp, { frame }) {
    s.sim.step();
    RANK.writes.forEach((w) => {
      if (w.at === frame) D.popup(s, `서버 ${w.origin + 1}에 ${w.value}점 기록`, CX[w.origin], 50, VCOL[w.value], 40);
    });
    if (frame >= STOP && s.sim.agreed && s.agreedAt === null) s.agreedAt = frame;
  },
  trace: (s) => ({ f: s.sim.frame, v: s.sim.replicas.map((r) => r.value), agreedAt: s.agreedAt }),
  draw(ctx, s, { params }) {
    D.background(ctx, { pit: false, hills: false });
    tag(ctx, '복제 서버 3대 · 지연 0.3~1.6초 (시뮬레이션)', 30);
    const f = s.sim.frame;
    const stopped = f > STOP;
    s.sim.replicas.forEach((r, i) => {
      const ok = stopped && s.sim.agreed;
      card(ctx, CX[i] - 45, 62, 90, 52, 'rgba(255,255,255,0.95)', ok ? D.C.on : VCOL[r.value]);
      D.text(ctx, `서버 ${i + 1} 랭킹`, CX[i], 72, { size: 9, color: D.C.ink, align: 'center' });
      D.text(ctx, `용사 ${r.value}점`, CX[i], 90, { size: 14, color: VCOL[r.value], align: 'center', weight: 800 });
      D.text(ctx, `버전 ${r.ver}`, CX[i], 106, { size: 8, color: '#5b6170', align: 'center' });
    });
    // 날아가는 변경 소식
    for (const fl of s.sim.flights) {
      if (fl.from === fl.to || f < fl.sent || f >= fl.at) continue;
      const t = (f - fl.sent) / (fl.at - fl.sent);
      const x = CX[fl.from] + (CX[fl.to] - CX[fl.from]) * t;
      const y = 126 + Math.sin(t * Math.PI) * 10 * (fl.to > fl.from ? 1 : -0.6);
      ctx.fillStyle = VCOL[fl.upd.value];
      ctx.beginPath(); ctx.arc(x, y, 5, 0, Math.PI * 2); ctx.fill();
    }
    const kinds = new Set(s.sim.replicas.map((r) => r.value)).size;
    let msg, bg;
    if (!stopped) { msg = `변경 중 · 지금 서로 다른 값 ${kinds}가지`; bg = D.C.ink; }
    else if (s.agreedAt !== null) { msg = `변경 멈춘 뒤 ${sec(s.agreedAt - STOP)}s 만에 모두 ${s.sim.replicas[0].value}점`; bg = D.C.on; }
    else { msg = `변경 멈춘 뒤 ${sec(f - STOP)}s · 아직 서로 다른 값 ${kinds}가지`; bg = kinds > 1 && f - STOP > 50 ? D.C.off : D.C.ink; }
    D.text(ctx, msg, 8, 160, { size: 10, color: D.C.white, bg });
    D.drawPopups(ctx, s);
  },
};
