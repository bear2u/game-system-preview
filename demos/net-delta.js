import { encodeSnapshot, decodeSnapshot, snapshotBaseSeq, netSchedule, createLink } from '../src/core/net-a.js';
import { createChannel } from '../src/core/net.js';
import * as D from '../src/engine/draw.js';
import { simTag } from '../src/engine/net-a-ui.js';

// 서버는 3프레임(20Hz)마다 엔티티 24개의 스냅샷을 보낸다. 아래 링크: 편도 100~133ms, 10% 손실.
export const NET = { every: 3, base: 6, jitter: 2, loss: 0.1, seed: 21, frames: 210 };
const BLAST = { at: 120, x: 200, y: 74, r: 56 };

function makeWorld() {
  const list = [];
  let id = 1;
  for (let r = 0; r < 4; r++) for (let c = 0; c < 6; c++) list.push({ id: id++, x: 30 + c * 52, y: 48 + r * 17, hp: 100 });
  return list;
}
// 움직이는 엔티티 3개, 120프레임에 폭발로 주변 체력 감소
function worldAt(f) {
  return makeWorld().map((e, i) => {
    let { x, y, hp } = e;
    if (i === 3 || i === 10 || i === 19) { x = Math.round(x + 18 * Math.sin(f * 0.07 + i)); y = Math.round(y + 7 * Math.cos(f * 0.07 + i)); }
    if (f >= BLAST.at && Math.hypot(e.x - BLAST.x, e.y - BLAST.y) < BLAST.r) hp = 60;
    return { id: e.id, x, y, hp };
  });
}

export default {
  id: 'net-delta',
  keys: [],
  frames: NET.frames,
  variants: [
    { label: 'OFF', sub: '매번 전체 상태를 보냄', params: { delta: false } },
    { label: 'ON', sub: '받았다고 확인된 스냅샷과의 차이만 보냄', params: { delta: true } },
  ],
  input: () => ({}),
  init: () => ({
    seq: 0, history: new Map(), acked: null,
    down: createLink(netSchedule(D.rng(NET.seed), 200, NET)), up: createChannel({ latency: 7 }),
    got: new Map(), newest: 0, shown: worldAt(0), touched: new Set(), sizes: [], total: 0, sent: 0, bad: 0, f: 0,
  }),
  update(s, inp, { frame, params }) {
    s.f = frame;
    if (frame % NET.every === 0) {
      const cur = worldAt(frame);
      s.seq++;
      s.history.set(s.seq, cur);
      const base = params.delta && s.acked !== null ? s.history.get(s.acked) : null;
      const bytes = encodeSnapshot(cur, base, s.acked ?? 0);
      s.down.send({ seq: s.seq, bytes }, frame);
      s.sizes.push(bytes.length); if (s.sizes.length > 48) s.sizes.shift();
      s.total += bytes.length; s.sent++;
    }
    for (const m of s.down.receive(frame)) {
      const bs = snapshotBaseSeq(m.bytes);
      const base = bs === null ? null : s.got.get(bs);
      if (bs !== null && !base) continue;
      const list = decodeSnapshot(m.bytes, base);
      if (JSON.stringify(list) !== JSON.stringify(s.history.get(m.seq))) s.bad++;
      s.got.set(m.seq, list);
      s.up.send(m.seq);
      if (m.seq > s.newest) {
        s.newest = m.seq;
        s.touched = new Set(base ? list.filter((e) => JSON.stringify(e) !== JSON.stringify(base.find((b) => b.id === e.id))).map((e) => e.id) : list.map((e) => e.id));
        s.shown = list;
      }
    }
    for (const a of s.up.tick()) s.acked = Math.max(s.acked ?? 0, a);
    if (frame === BLAST.at) D.popup(s, '폭발: 주변 엔티티 체력이 한꺼번에 바뀜', 160, 66, D.C.accent, 40);
  },
  trace: (s) => ({ avg: Math.round(s.total / Math.max(1, s.sent)), last: s.sizes.at(-1), bad: s.bad, sent: s.sent }),
  draw(ctx, s, { params }) {
    D.background(ctx, { hills: false, pit: false });
    simTag(ctx, '편도 100~133ms · 손실 10% · 20Hz (시뮬레이션)', 30);
    if (s.f >= BLAST.at && s.f < BLAST.at + 20) {
      ctx.fillStyle = `rgba(255,178,36,${0.5 - (s.f - BLAST.at) / 40})`;
      ctx.beginPath(); ctx.arc(BLAST.x, BLAST.y, BLAST.r, 0, Math.PI * 2); ctx.fill();
    }
    // 클라이언트가 복원한 세계 (이번 패킷에 실린 엔티티는 노란 테두리)
    for (const e of s.shown) {
      ctx.fillStyle = e.hp < 100 ? '#c0563f' : '#8a5a3b';
      ctx.fillRect(e.x - 6, e.y - 6, 12, 12);
      if (s.touched.has(e.id)) { ctx.strokeStyle = D.C.accent; ctx.lineWidth = 2; ctx.strokeRect(e.x - 8, e.y - 8, 16, 16); ctx.lineWidth = 1; }
    }
    // 스냅샷 크기 막대
    const gx = 8, gy = 160, gh = 34;
    ctx.fillStyle = 'rgba(255,255,255,0.75)'; ctx.fillRect(gx - 4, gy - gh - 14, 312, gh + 18);
    D.text(ctx, '스냅샷마다 보낸 바이트', gx, gy - gh - 6, { size: 9 });
    s.sizes.forEach((b, i) => { ctx.fillStyle = params.delta ? D.C.on : D.C.off; const h = (b / 171) * gh; ctx.fillRect(gx + i * 4, gy - h, 3, h); });
    const avg = s.total / Math.max(1, s.sent);
    D.text(ctx, `최근 ${s.sizes.at(-1) ?? 0}B · 평균 ${Math.round(avg)}B · 초당 ${((avg * 20) / 1024).toFixed(2)}KB`, 312, gy - gh - 6, { size: 9, align: 'right', color: params.delta ? D.C.on : D.C.off });
    D.text(ctx, `노란 테두리: 이번 패킷에 실린 엔티티 · 복원 오류 ${s.bad}`, 160, 170, { size: 8, color: D.C.white, bg: 'rgba(27,31,39,0.7)', align: 'center' });
    D.drawPopups(ctx, s);
  },
};
