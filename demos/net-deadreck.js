import { extrapolate, createErrorSmoother, netSchedule, createLink } from '../src/core/net-a.js';
import * as D from '../src/engine/draw.js';
import { simTag, dots } from '../src/engine/net-a-ui.js';

// 서버는 6프레임(10Hz)마다 위치와 속도를 보낸다. 편도 지연 100~167ms, 패킷 35% 손실.
export const NET = { interval: 6, base: 6, jitter: 4, loss: 0.35, frames: 220, seed: 5 };
const BOX = { x0: 30, x1: 290, y0: 58, y1: 134 };

// 서버의 실제 움직임: 상자 안에서 벽에 튕기는 공
const TRUTH = (() => {
  const out = [];
  let x = 60, y = 80, vx = 2.4, vy = 1.1;
  for (let f = 0; f <= NET.frames + 2; f++) {
    out.push({ x, y, vx, vy });
    x += vx; y += vy;
    if (x < BOX.x0 || x > BOX.x1) { vx = -vx; x += 2 * vx; }
    if (y < BOX.y0 || y > BOX.y1) { vy = -vy; y += 2 * vy; }
  }
  return out;
})();

export default {
  id: 'net-deadreck',
  keys: [],
  frames: NET.frames,
  variants: [
    { label: 'OFF', sub: '새 위치가 올 때까지 멈춰 있음', params: { dr: false } },
    { label: 'ON', sub: '마지막 속도로 앞을 내다봄', params: { dr: true } },
  ],
  input: () => ({}),
  init: () => ({
    link: createLink(netSchedule(D.rng(NET.seed), 80, NET)),
    last: { t: 0, ...TRUTH[0] }, shown: { x: TRUTH[0].x, y: TRUTH[0].y },
    sm: createErrorSmoother(0.82), trail: [], errSum: 0, n: 0, sent: 0, lost: 0, f: 0, gap: 0,
  }),
  update(s, inp, { frame, params }) {
    s.f = frame;
    if (frame % NET.interval === 0) {
      const p = s.link.send({ t: frame, ...TRUTH[frame] }, frame);
      s.sent++; if (p.lost) s.lost++;
    }
    const got = s.link.receive(frame).filter((m) => m.t > s.last.t);
    s.gap++;
    if (got.length) {
      const newest = got.reduce((a, b) => (b.t > a.t ? b : a));
      if (params.dr) s.sm.correct(s.shown, extrapolate(newest, frame));
      s.last = newest;
      s.gap = 0;
    }
    s.sm.step();
    s.shown = params.dr ? s.sm.apply(extrapolate(s.last, frame)) : { x: s.last.x, y: s.last.y };
    const t = TRUTH[frame];
    s.errSum += Math.hypot(s.shown.x - t.x, s.shown.y - t.y); s.n++;
    s.trail.push({ ...s.shown });
    if (s.trail.length > 24) s.trail.shift();
  },
  trace: (s) => ({ avgErr: +(s.errSum / s.n).toFixed(1), lost: s.lost, sent: s.sent }),
  draw(ctx, s, { assets, params }) {
    D.background(ctx, { hills: false });
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    D.roundRect(ctx, BOX.x0 - 14, BOX.y0 - 14, BOX.x1 - BOX.x0 + 28, BOX.y1 - BOX.y0 + 28, 8); ctx.fill();
    const t = TRUTH[s.f];
    // 오차 선: 보이는 위치 → 서버 실제 위치
    ctx.strokeStyle = D.C.off; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(s.shown.x, s.shown.y); ctx.lineTo(t.x, t.y); ctx.stroke(); ctx.lineWidth = 1;
    ctx.fillStyle = 'rgba(27,31,39,0.2)';
    ctx.beginPath(); ctx.arc(t.x, t.y, 11, 0, Math.PI * 2); ctx.fill();
    dots(ctx, s.trail, params.dr ? D.C.on : D.C.off, 2);
    D.sprite(ctx, assets.blob, s.shown.x, s.shown.y, 24, { pivot: 'center' });
    if (params.dr) {
      // 내다보는 방향 화살표
      const a = extrapolate(s.last, s.f + 10);
      const b = extrapolate(s.last, s.f);
      ctx.strokeStyle = D.C.on; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(b.x, b.y); ctx.lineTo(a.x, a.y); ctx.stroke(); ctx.lineWidth = 1;
    }
    const wait = Math.round((s.gap * 1000) / 60);
    if (s.gap > 12) D.text(ctx, `새 위치 못 받음 ${wait}ms`, 160, 150, { size: 10, color: D.C.white, bg: D.C.accent, align: 'center' });
    simTag(ctx, `편도 100~167ms · 패킷 ${s.lost}/${s.sent}개 손실 (시뮬레이션)`, 30);
    const avg = s.errSum / s.n;
    D.text(ctx, `실제 위치와 평균 오차 ${avg.toFixed(0)}px`, 8, 168, { size: 10, color: D.C.white, bg: params.dr ? D.C.on : D.C.off });
    D.text(ctx, '회색 원: 서버 실제 · 빨간 선: 오차', 312, 168, { size: 8, color: D.C.white, bg: 'rgba(27,31,39,0.6)', align: 'right' });
  },
};
