import { ntpSample, bestOffset, netSchedule, createLink } from '../src/core/net-a.js';
import * as D from '../src/engine/draw.js';
import { simTag, packet } from '../src/engine/net-a-ui.js';

// 내 시계는 서버보다 750ms 빠르다. 핑은 12프레임마다, 편도 지연 50~200ms(위아래 따로 들쭉날쭉).
const SKEW = 750;
const START = 3000; // 서버 시각 3.00초에 라운드 시작
const PING_EVERY = 12;
const ms = (f) => Math.round((f * 1000) / 60);
const serverNow = (f) => ms(f);
const clientNow = (f) => ms(f) + SKEW;
const NET = { base: 3, jitter: 9 };

export default {
  id: 'net-clock',
  keys: [],
  frames: 220,
  variants: [
    { label: 'OFF', sub: '내 시계를 그대로 서버 시각으로 씀', params: { sync: false } },
    { label: 'ON', sub: '핑 왕복으로 시계 차이를 재서 보정', params: { sync: true } },
  ],
  input: () => ({}),
  init: () => ({
    up: createLink(netSchedule(D.rng(31), 40, NET)), down: createLink(netSchedule(D.rng(32), 40, NET)),
    samples: [], offset: 0, flying: [], startedAt: null, f: 0,
  }),
  update(s, inp, { frame, params }) {
    s.f = frame;
    if (params.sync) {
      if (frame % PING_EVERY === 0) { const p = s.up.send({ t0: clientNow(frame), sentF: frame }, frame); s.flying.push({ from: frame, to: frame + p.delay, up: true }); }
      for (const m of s.up.receive(frame)) {
        // 서버: 받은 시각과 답한 시각(같은 프레임)을 적어 돌려보낸다
        const reply = { ...m, t1: serverNow(frame), t2: serverNow(frame) };
        const p = s.down.send(reply, frame);
        s.flying.push({ from: frame, to: frame + p.delay, up: false });
      }
      for (const m of s.down.receive(frame)) {
        s.samples.push(ntpSample(m.t0, m.t1, m.t2, clientNow(frame)));
        s.offset = bestOffset(s.samples);
      }
      s.flying = s.flying.filter((p) => p.to > frame);
    }
    const est = clientNow(frame) + s.offset;
    if (s.startedAt === null && est >= START) {
      s.startedAt = frame;
      const diff = serverNow(frame) - START;
      D.popup(s, diff < -20 ? `라운드 시작! (서버 기준 ${(-diff / 1000).toFixed(2)}초 일찍)` : `라운드 시작! (서버 기준 오차 ${Math.abs(diff)}ms)`, 160, 136, diff < -20 ? D.C.off : D.C.on, 90);
    }
  },
  trace: (s) => ({ offset: s.offset, samples: s.samples.length, startedAt: s.startedAt, err: clientNow(s.f) + s.offset - serverNow(s.f) }),
  draw(ctx, s, { assets, params }) {
    D.background(ctx, { pit: false });
    D.solids(ctx, [{ x: 0, y: 150, w: 320, h: 30 }]);
    simTag(ctx, '편도 50~200ms · 내 시계 +750ms (시뮬레이션)', 30);
    const card = (x, title, val, color) => {
      ctx.fillStyle = 'rgba(255,255,255,0.88)'; D.roundRect(ctx, x, 42, 96, 34, 6); ctx.fill();
      D.text(ctx, title, x + 48, 51, { size: 8, align: 'center', color: '#5b616e' });
      D.text(ctx, `${(val / 1000).toFixed(2)}초`, x + 48, 66, { size: 12, align: 'center', color });
    };
    const est = clientNow(s.f) + s.offset;
    const err = est - serverNow(s.f);
    card(8, '서버 시계 (정답)', serverNow(s.f), D.C.info);
    card(112, '내 시계', clientNow(s.f), D.C.ink);
    card(216, '내가 쓰는 서버 시각', est, Math.abs(err) > 30 ? D.C.off : D.C.on);
    // 나와 서버 사이 핑
    D.sprite(ctx, assets.hero, 34, 151, 36);
    D.sprite(ctx, assets.tower, 290, 151, 60);
    ctx.strokeStyle = 'rgba(27,31,39,0.2)'; ctx.beginPath(); ctx.moveTo(54, 112); ctx.lineTo(270, 112); ctx.stroke();
    for (const p of s.flying) {
      const k = (s.f - p.from) / (p.to - p.from);
      const x = p.up ? 54 + 216 * k : 270 - 216 * k;
      packet(ctx, x, p.up ? 108 : 116, p.up ? D.C.info : D.C.accent, 3);
    }
    D.text(ctx, params.sync ? `핑 ${s.samples.length}번 · 추정 차이 ${Math.round(-s.offset)}ms` : '핑 없음 · 차이 모름', 160, 96, { size: 9, align: 'center', color: D.C.white, bg: 'rgba(27,31,39,0.6)' });
    const left = (START - est) / 1000;
    D.text(ctx, s.startedAt === null ? `라운드 시작까지 ${left.toFixed(2)}초` : '라운드 진행 중', 160, 136, { size: 11, align: 'center', color: D.C.white, bg: s.startedAt === null ? '#5b616e' : D.C.accent });
    D.text(ctx, `서버 시각과 오차 ${Math.round(err)}ms`, 8, 168, { size: 10, color: D.C.white, bg: Math.abs(err) > 30 ? D.C.off : D.C.on });
    D.drawPopups(ctx, s);
  },
};
