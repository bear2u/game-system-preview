import { createChannel, createPredictedClient } from '../src/core/net.js';
import { netSchedule, createLink, createInputSender, createInputReceiver } from '../src/core/net-a.js';
import * as D from '../src/engine/draw.js';
import { simTag, dots } from '../src/engine/net-a-ui.js';

const GROUND = 140;
const SPEED = 2;
const walk = (st, i) => ({ x: Math.min(300, st.x + i.dx) });
// 위쪽(입력) 링크: 편도 100ms, 5% 무작위 손실 + 0.4초 동안 연속 손실 (같은 일정을 두 패널이 공유)
export const NET = { base: 6, jitter: 0, loss: 0.05, burst: [56, 80], seed: 3, frames: 210 };
const schedule = () => netSchedule(D.rng(NET.seed), 400, NET).map((p, i) => (i >= NET.burst[0] && i < NET.burst[1] ? { ...p, lost: true } : p));

export default {
  id: 'net-rubberband',
  keys: ['right'],
  frames: NET.frames,
  variants: [
    { label: 'OFF', sub: '패킷에 이번 입력만 실음', params: { redundant: false } },
    { label: 'ON', sub: '확인 안 된 입력을 모두 다시 실음', params: { redundant: true } },
  ],
  input: (f) => ({ right: f >= 10 && f < 180 }),
  init: ({ params }) => ({
    client: createPredictedClient({ initial: { x: 30 }, apply: walk, predict: true }),
    sender: createInputSender({ redundant: params.redundant }),
    server: createInputReceiver({ initial: { x: 30 }, apply: walk }),
    up: createLink(schedule()), down: createChannel({ latency: 7 }),
    seq: 0, sent: [], back: 0, maxBack: 0, trail: [], f: 0,
  }),
  update(s, inp, { frame, params }) {
    s.f = frame;
    if (inp.right) {
      const msg = { seq: ++s.seq, dx: SPEED };
      s.client.input(msg);
      const p = s.up.send(s.sender.pack(msg), frame);
      s.sent.push(!p.lost);
      if (s.sent.length > 56) s.sent.shift();
    }
    for (const pk of s.up.receive(frame)) s.server.receive(pk);
    s.down.send({ ackSeq: s.server.ack, state: { ...s.server.state } });
    const before = s.client.state.x;
    for (const m of s.down.tick()) { s.client.receive(m); s.sender.ack(m.ackSeq); }
    const back = before - s.client.state.x;
    if (back > 0.5) {
      s.back += back; s.maxBack = Math.max(s.maxBack, back);
      if (back > 8) D.popup(s, `고무줄처럼 ${Math.round(back)}px 되돌아감`, Math.min(240, Math.max(80, s.client.state.x)), GROUND - 66, D.C.off, 80);
    }
    s.trail.push({ x: s.client.state.x, y: GROUND - 6 });
    if (s.trail.length > 40) s.trail.shift();
  },
  trace: (s) => ({ x: s.client.state.x, server: s.server.state.x, back: s.back, maxBack: s.maxBack }),
  draw(ctx, s, { assets, params }) {
    D.background(ctx, { pit: false });
    D.solids(ctx, [{ x: 0, y: GROUND, w: 320, h: 40 }]);
    simTag(ctx, '편도 100ms · 입력 패킷 손실 (시뮬레이션)', 30);
    // 최근 입력 패킷: 초록 = 도착, 빨강 = 손실
    D.text(ctx, '보낸 입력 패킷', 8, 50, { size: 9, color: D.C.ink });
    s.sent.forEach((ok, i) => { ctx.fillStyle = ok ? D.C.on : D.C.off; ctx.fillRect(80 + i * 4, 45, 3, 10); });
    dots(ctx, s.trail, params.redundant ? D.C.on : D.C.off, 2);
    D.sprite(ctx, assets.hero, s.server.state.x, GROUND + 1, 42, { alpha: 0.3 });
    D.text(ctx, '서버', s.server.state.x, GROUND + 12, { size: 9, color: D.C.white, bg: D.C.info, align: 'center' });
    D.sprite(ctx, assets.hero, s.client.state.x, GROUND + 1, 42);
    D.text(ctx, '내 화면', s.client.state.x, GROUND - 50, { size: 9, color: D.C.white, bg: D.C.ink, align: 'center' });
    D.text(ctx, `되돌아간 거리 합계 ${Math.round(s.back)}px · 최대 ${Math.round(s.maxBack)}px`, 8, 168, { size: 10, color: D.C.white, bg: s.back > 0 ? D.C.off : D.C.on });
    D.drawPopups(ctx, s);
  },
};
