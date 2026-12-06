import { createChannel, createPredictedClient } from '../src/core/net.js';
import * as D from '../src/engine/draw.js';

const GROUND = 140;
const LATENCY = 13; // 전송 프레임 포함 편도 12프레임 = 200ms, 왕복 400ms
const SPEED = 2;
const apply = (st, i) => ({ x: Math.max(20, Math.min(300, st.x + i.dx)) });

export default {
  id: 'client-prediction',
  keys: ['left', 'right'],
  frames: 200,
  variants: [
    { label: 'OFF', sub: '서버 확인 후에야 움직임', params: { predict: false } },
    { label: 'ON', sub: '내 화면에서 먼저 움직임', params: { predict: true } },
  ],
  input: (f) => ({ right: f >= 20 && f < 70, left: f >= 110 && f < 150 }),
  init: ({ params }) => ({
    client: createPredictedClient({ initial: { x: 80 }, apply, predict: params.predict }),
    up: createChannel({ latency: LATENCY }), down: createChannel({ latency: LATENCY }),
    server: { x: 80, ack: 0 }, seq: 0, pressAt: null, lastX: 80, facing: 1,
  }),
  update(s, inp, { frame }) {
    const dx = ((inp.right ? 1 : 0) - (inp.left ? 1 : 0)) * SPEED;
    if (inp.rightPressed || inp.leftPressed) s.pressAt = frame;
    if (dx !== 0) {
      s.facing = Math.sign(dx);
      const msg = { seq: ++s.seq, dx };
      s.client.input(msg);
      s.up.send(msg);
    }
    for (const m of s.up.tick()) { s.server.x = apply(s.server, m).x; s.server.ack = m.seq; }
    s.down.send({ ackSeq: s.server.ack, state: { x: s.server.x } });
    for (const m of s.down.tick()) s.client.receive(m);
    const x = s.client.state.x;
    if (s.pressAt !== null && x !== s.lastX) {
      const ms = Math.round(((frame - s.pressAt) * 1000) / 60);
      D.popup(s, `입력 → 반응 ${ms}ms`, x, GROUND - 60, ms > 100 ? D.C.off : D.C.on, 70);
      s.pressAt = null;
    }
    s.lastX = x;
  },
  draw(ctx, s, { assets }) {
    D.background(ctx, { pit: false });
    D.solids(ctx, [{ x: 0, y: GROUND, w: 320, h: 40 }]);
    D.text(ctx, '왕복 지연 400ms (시뮬레이션)', 312, 30, { size: 9, color: D.C.white, bg: 'rgba(27,31,39,0.6)', align: 'right' });
    const flip = s.facing < 0;
    // 서버가 알고 있는 위치 (유령)
    D.sprite(ctx, assets.hero, s.server.x, GROUND + 1, 44, { alpha: 0.3, flip });
    D.text(ctx, '서버', s.server.x, GROUND + 14, { size: 9, color: D.C.white, bg: D.C.info, align: 'center' });
    D.sprite(ctx, assets.hero, s.client.state.x, GROUND + 1, 44, { flip });
    D.text(ctx, '내 화면', s.client.state.x, GROUND - 52, { size: 9, color: D.C.white, bg: D.C.ink, align: 'center' });
    D.drawPopups(ctx, s);
  },
};
