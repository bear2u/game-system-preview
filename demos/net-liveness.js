import { runLockQueue } from '../src/core/net-b.js';
import * as D from '../src/engine/draw.js';
import { plain, sec } from '../src/engine/net-b-ui.js';

const FRAMES = 210;
const X0 = 62, X1 = 310;
const tx = (f) => X0 + ((X1 - X0) * f) / FRAMES;
// 길드 창고 잠금: A가 잡고 0.6초에 연결이 끊긴다. B, C는 줄 서서 기다린다.
export const VAULT = [{ who: 'A', at: 12, hold: 30, crashAt: 36 }, { who: 'B', at: 24, hold: 30 }, { who: 'C', at: 48, hold: 30 }];
const LEASE = 60; // ON: 1초 임대

export default {
  id: 'net-liveness',
  keys: [],
  frames: FRAMES,
  variants: [
    { label: '개념', color: D.C.off, sub: '잡은 사람이 놓을 때까지 잠금', params: { lease: Infinity } },
    { label: '개념', color: D.C.on, sub: '1초 임대, 연장 없으면 풀림', params: { lease: LEASE } },
  ],
  input: () => ({}),
  init: ({ params }) => ({ reqs: runLockQueue({ requests: VAULT, lease: params.lease, until: FRAMES }), f: 0 }),
  update(s, inp, { frame }) { s.f = frame; },
  trace: (s) => ({ f: s.f, reqs: s.reqs.map((r) => `${r.who}:${r.grantedAt}/${r.doneAt}/${r.expiredAt}`) }),
  draw(ctx, s, { params }) {
    plain(ctx);
    const now = s.f;
    D.text(ctx, '길드 창고 잠금 요청 (시간 →)', 8, 32, { size: 9, color: D.C.white, bg: D.C.ink });
    // 시간 눈금
    for (let t = 0; t <= 3; t++) {
      const x = tx(t * 60);
      ctx.fillStyle = 'rgba(27,31,39,0.15)'; ctx.fillRect(x, 46, 1, 92);
      D.text(ctx, `${t}초`, x, 142, { size: 8, color: '#5b6170', align: 'center' });
    }
    let answered = 0;
    s.reqs.forEach((r, k) => {
      const y = 52 + k * 28;
      D.text(ctx, `길드원 ${r.who}`, 8, y + 8, { size: 9, color: D.C.ink });
      if (now < r.at) return;
      const bar = (a, b, color) => { if (b > a) { ctx.fillStyle = color; ctx.fillRect(tx(a), y, tx(b) - tx(a), 16); } };
      // 기다림(주황) → 받음(초록)
      const got = r.grantedAt !== null && r.grantedAt <= now;
      bar(r.at, got ? r.grantedAt : now, '#ffb224');
      if (got) {
        answered++;
        const crashed = r.crashAt !== undefined && now >= r.crashAt;
        const end = r.doneAt !== null && r.doneAt <= now ? r.doneAt : crashed ? r.crashAt : now;
        bar(r.grantedAt, end, D.C.on);
        if (crashed) {
          const freed = r.expiredAt !== null && r.expiredAt <= now;
          bar(r.crashAt, freed ? r.expiredAt : now, '#9aa1ae');
          D.text(ctx, '끊김', tx(r.crashAt), y - 5, { size: 8, color: D.C.white, bg: D.C.off, align: 'center' });
          const mid = tx(r.crashAt) + 6;
          D.text(ctx, freed ? '임대 만료로 풀림' : '끊긴 채 잠금을 쥐고 있음', mid, y + 8, { size: 8, color: D.C.white });
        }
      }
      if (!got && now - r.at > 40) D.text(ctx, `응답 없음 ${sec(now - r.at)}s`, Math.min(tx(now) - 2, 306), y + 8, { size: 8, color: D.C.ink, align: 'right' });
      if (r.doneAt !== null && r.doneAt <= now) D.text(ctx, '완료', tx(r.doneAt) + 3, y + 8, { size: 8, color: D.C.on });
    });
    ctx.fillStyle = D.C.ink; ctx.fillRect(tx(now), 46, 1.5, 92);
    // 범례
    [['기다림', '#ffb224'], ['잠금 사용', D.C.on], ['끊긴 뒤', '#9aa1ae']].forEach(([n, c], i) => {
      ctx.fillStyle = c; ctx.fillRect(150 + i * 56, 28, 8, 8);
      D.text(ctx, n, 161 + i * 56, 32, { size: 8, color: D.C.ink });
    });
    const all = answered === s.reqs.length;
    D.text(ctx, `답을 받은 요청 ${answered}/${s.reqs.length}`, 8, 166, { size: 10, color: D.C.white, bg: all ? D.C.on : now > 100 ? D.C.off : D.C.ink });
    if (params.lease !== Infinity) D.text(ctx, '시간이 지나면 결국 모두 처리', 312, 166, { size: 9, color: D.C.on, align: 'right' });
    else if (now > 100) D.text(ctx, 'B, C는 영원히 기다림', 312, 166, { size: 9, color: D.C.off, align: 'right' });
  },
};
