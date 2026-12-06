import { interpolateAt, netSchedule, createLink } from '../src/core/net-a.js';
import * as D from '../src/engine/draw.js';
import { simTag, dots } from '../src/engine/net-a-ui.js';

// 서버는 6프레임(10Hz)마다 위치를 보낸다. 편도 지연 6~8프레임(100~133ms).
export const NET = { interval: 6, base: 6, jitter: 2, renderDelay: 14, frames: 210, seed: 11 };
const GROUND = 150;

// 서버에서 실제로 움직이는 상대 캐릭터 (8자 경로)
export const truePos = (t) => ({ x: 160 + 118 * Math.sin(t * 0.03), y: 92 + 26 * Math.sin(t * 0.06) });

export default {
  id: 'net-interp',
  keys: [],
  frames: NET.frames,
  variants: [
    { label: 'OFF', sub: '받은 최신 위치에 바로 그림', params: { interp: false } },
    { label: 'ON', sub: '0.23초 늦게, 두 스냅샷 사이를 보간', params: { interp: true } },
  ],
  input: () => ({}),
  init: () => {
    const sched = netSchedule(D.rng(NET.seed), 80, { base: NET.base, jitter: NET.jitter });
    const t0 = truePos(0);
    return { link: createLink(sched), snaps: [{ t: 0, ...t0 }], shown: { ...t0 }, trail: [], still: 0, moving: 0, f: 0 };
  },
  update(s, inp, { frame, params }) {
    s.f = frame;
    if (frame % NET.interval === 0) s.link.send({ t: frame, ...truePos(frame) }, frame);
    for (const m of s.link.receive(frame)) s.snaps.push(m);
    s.snaps.sort((a, b) => a.t - b.t);
    if (s.snaps.length > 12) s.snaps.shift();
    const prev = s.shown;
    s.shown = params.interp ? interpolateAt(s.snaps, frame - NET.renderDelay) : { x: s.snaps.at(-1).x, y: s.snaps.at(-1).y };
    if (frame > 30) {
      s.moving++;
      if (Math.hypot(s.shown.x - prev.x, s.shown.y - prev.y) < 0.01) s.still++;
    }
    s.trail.push({ ...s.shown });
    if (s.trail.length > 28) s.trail.shift();
  },
  trace: (s) => ({ still: s.still, moving: s.moving, x: +s.shown.x.toFixed(1) }),
  draw(ctx, s, { assets, params }) {
    D.background(ctx, { pit: false });
    D.solids(ctx, [{ x: 0, y: GROUND, w: 320, h: 30 }]);
    // 서버의 실제 위치 (흐린 유령)
    const real = truePos(s.f);
    ctx.fillStyle = 'rgba(27,31,39,0.18)';
    ctx.beginPath(); ctx.arc(real.x, real.y + 2, 13, 0, Math.PI * 2); ctx.fill();
    // 받은 스냅샷 점
    for (const p of s.snaps) {
      ctx.strokeStyle = D.C.info; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(p.x, p.y + 10, 3.5, 0, Math.PI * 2); ctx.stroke();
    }
    dots(ctx, s.trail, params.interp ? D.C.on : D.C.off, 2.2);
    D.sprite(ctx, assets.npc, s.shown.x, s.shown.y + 18, 36);
    D.text(ctx, '내 화면의 상대', s.shown.x, s.shown.y - 26, { size: 9, color: D.C.white, bg: D.C.ink, align: 'center' });
    simTag(ctx, '편도 지연 100~133ms · 10Hz (시뮬레이션)', 30);
    const pct = s.moving ? Math.round((s.still / s.moving) * 100) : 0;
    D.text(ctx, `멈춰 보인 프레임 ${pct}%`, 8, GROUND + 15, { size: 10, color: D.C.white, bg: pct > 20 ? D.C.off : D.C.on });
    D.text(ctx, '파란 원: 받은 스냅샷 · 회색 원: 서버 실제', 312, GROUND + 15, { size: 8, color: D.C.white, bg: 'rgba(27,31,39,0.6)', align: 'right' });
    D.drawPopups(ctx, s);
  },
};
