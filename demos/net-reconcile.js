import { createChannel, createPredictedClient } from '../src/core/net.js';
import { createSmoothedView } from '../src/core/net-a.js';
import * as D from '../src/engine/draw.js';
import { simTag, dots } from '../src/engine/net-a-ui.js';

const GROUND = 140;
const LATENCY = 7; // 전송 프레임 포함 편도 6프레임 = 100ms, 왕복 200ms
const SPEED = 2;
const BLOB_X = 178;
const KNOCK = 44;
const walk = (st, i) => ({ x: Math.min(300, st.x + i.dx) });

export default {
  id: 'net-reconcile',
  keys: ['right'],
  frames: 200,
  variants: [
    { label: 'OFF', sub: '서버 정답으로 바로 맞춤', params: { decay: 0 } },
    { label: 'ON', sub: '차이를 몇 프레임에 나눠 맞춤', params: { decay: 0.8 } },
  ],
  input: (f) => ({ right: f >= 10 && f < 185 }),
  init: ({ params }) => ({
    view: createSmoothedView(createPredictedClient({ initial: { x: 40 }, apply: walk, predict: true }), params.decay),
    up: createChannel({ latency: LATENCY }), down: createChannel({ latency: LATENCY }),
    server: { x: 40, ack: 0, hit: false, hitAt: -99 }, seq: 0, shown: { x: 40, y: 0 }, maxJump: 0, trail: [], f: 0, fixFrames: 0,
  }),
  update(s, inp, { frame, params }) {
    s.f = frame;
    if (inp.right) {
      const msg = { seq: ++s.seq, dx: SPEED };
      s.view.input(msg);
      s.up.send(msg);
    }
    for (const m of s.up.tick()) {
      s.server.x = walk(s.server, m).x;
      s.server.ack = m.seq;
      // 서버에서만 일어난 일: 적과 부딪혀 뒤로 밀림 (클라이언트는 예측하지 못함)
      if (!s.server.hit && s.server.x >= BLOB_X - 16) { s.server.x -= KNOCK; s.server.hit = true; s.server.hitAt = frame; }
    }
    s.down.send({ ackSeq: s.server.ack, state: { x: s.server.x } });
    const before = s.view.client.state.x;
    for (const m of s.down.tick()) s.view.receive(m);
    const corr = Math.abs(s.view.client.state.x - before);
    const prev = s.shown;
    s.shown = s.view.frame();
    const jump = Math.abs(s.shown.x - prev.x);
    if (frame > 10) s.maxJump = Math.max(s.maxJump, jump);
    const err = Math.abs(s.shown.x - s.view.client.state.x);
    if (corr > 1) {
      const msg = params.decay ? `서버와 ${Math.round(corr)}px 차이 → 나눠서 보정` : `서버와 ${Math.round(corr)}px 차이 → 순간이동`;
      D.popup(s, msg, Math.min(240, Math.max(80, s.shown.x)), GROUND - 70, params.decay ? D.C.on : D.C.off, 90);
    }
    if (err > 1) s.fixFrames++;
    s.trail.push({ x: s.shown.x, y: GROUND - 6 });
    if (s.trail.length > 40) s.trail.shift();
  },
  trace: (s) => ({ shown: +s.shown.x.toFixed(1), truth: s.view.client.state.x, server: s.server.x, maxJump: +s.maxJump.toFixed(1), fix: s.fixFrames }),
  draw(ctx, s, { assets, params }) {
    D.background(ctx, { pit: false });
    D.solids(ctx, [{ x: 0, y: GROUND, w: 320, h: 40 }]);
    D.sprite(ctx, assets.blob, BLOB_X + 6, GROUND + 1, 24);
    simTag(ctx, '왕복 지연 200ms (시뮬레이션)', 30);
    if (s.server.hit && s.f - s.server.hitAt < 40) D.text(ctx, '서버: 적과 부딪혀 44px 밀림', BLOB_X, 50, { size: 9, color: D.C.white, bg: D.C.info, align: 'center' });
    dots(ctx, s.trail, params.decay ? D.C.on : D.C.off, 2);
    D.sprite(ctx, assets.hero, s.server.x, GROUND + 1, 42, { alpha: 0.3 });
    D.text(ctx, '서버', s.server.x, GROUND + 12, { size: 9, color: D.C.white, bg: D.C.info, align: 'center' });
    D.sprite(ctx, assets.hero, s.shown.x, GROUND + 1, 42);
    D.text(ctx, '내 화면', s.shown.x, GROUND - 50, { size: 9, color: D.C.white, bg: D.C.ink, align: 'center' });
    D.text(ctx, `한 프레임 최대 이동 ${Math.round(s.maxJump)}px · 보정 ${s.fixFrames}프레임`, 8, 168, { size: 10, color: D.C.white, bg: s.maxJump > 12 ? D.C.off : D.C.on });
    D.drawPopups(ctx, s);
  },
};
