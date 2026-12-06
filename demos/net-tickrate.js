import { createTickServer, arrowStep } from '../src/core/net-a.js';
import * as D from '../src/engine/draw.js';
import { simTag, dots } from '../src/engine/net-a-ui.js';

const GROUND = 140;
const ARROW_SPEED = 9; // 9px/프레임 = 초당 540px
const X0 = 40;
const TARGET = { x: 175, w: 14 };

export default {
  id: 'net-tickrate',
  keys: ['fire'],
  frames: 216,
  variants: [
    { label: '낮음', color: D.C.off, sub: '틱 레이트 10Hz (0.1초마다 계산)', params: { tickRate: 10 } },
    { label: '높음', color: D.C.on, sub: '틱 레이트 60Hz (매 프레임 계산)', params: { tickRate: 60 } },
  ],
  input: (f) => ({ fire: [20, 88, 158].some((x) => f >= x && f < x + 4) }),
  init: ({ params }) => ({
    server: createTickServer({
      tickRate: params.tickRate,
      initial: { arrows: [], blob: 60, hits: 0, shots: 0, pending: 0 },
      step: (st, dt) => {
        const arrows = st.arrows.map((a) => arrowStep(a, dt, TARGET));
        const hits = st.hits + arrows.filter((a, i) => a.hit && !st.arrows[i].hit).length;
        const fresh = Array.from({ length: st.pending }, () => ({ x: X0, speed: ARROW_SPEED, hit: false, done: false }));
        return { arrows: [...arrows.filter((a) => !a.done || a.hit), ...fresh].slice(-3), blob: st.blob + 1.5 * dt, hits, shots: st.shots + st.pending, pending: 0 };
      },
    }),
    tickLog: [], pressAt: null, trail: [], flash: 0, f: 0,
  }),
  update(s, inp, { frame }) {
    s.f = frame;
    if (inp.firePressed) { s.server.state.pending++; s.pressAt = frame; }
    const before = s.server.state.hits;
    if (s.server.advance(frame)) {
      s.tickLog.push(frame);
      if (s.pressAt !== null) {
        const ms = Math.round(((frame - s.pressAt) * 1000) / 60);
        D.popup(s, `발사 입력이 다음 틱까지 ${ms}ms 대기`, 100, 96, ms > 20 ? D.C.off : D.C.on, 40);
        s.pressAt = null;
      }
      s.trail.push({ x: 60 + ((s.server.state.blob - 60) % 220), y: 56 });
      if (s.trail.length > 16) s.trail.shift();
    }
    s.tickLog = s.tickLog.filter((t) => t > frame - 60);
    if (s.server.state.hits > before) { s.flash = 12; D.popup(s, '명중', TARGET.x, GROUND - 64, D.C.on, 30); }
    if (s.flash > 0) s.flash--;
  },
  trace: (s) => ({ hits: s.server.state.hits, shots: s.server.state.shots, ticks: s.server.ticks }),
  draw(ctx, s, { assets, params }) {
    D.background(ctx, { pit: false });
    D.solids(ctx, [{ x: 0, y: GROUND, w: 320, h: 40 }]);
    simTag(ctx, '지연 0ms · 서버 계산 간격만 비교 (시뮬레이션)', 30);
    const st = s.server.state;
    // 최근 1초 동안의 서버 틱
    D.text(ctx, `최근 1초 서버 계산 ${s.tickLog.length}번`, 8, 50, { size: 9 });
    for (const t of s.tickLog) { ctx.fillStyle = D.C.info; ctx.fillRect(150 + (t - (s.f - 60)) * 2.6, 45, 2, 10); }
    // 위 줄: 틱마다만 위치가 바뀌는 적
    const bx = 60 + ((st.blob - 60) % 220);
    dots(ctx, s.trail, D.C.info, 2);
    D.sprite(ctx, assets.blob, bx, 74, 18);
    // 표적 (얇은 판자)
    ctx.fillStyle = s.flash ? D.C.on : '#a0703f';
    ctx.fillRect(TARGET.x - TARGET.w / 2, GROUND - 46, TARGET.w, 46);
    ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(TARGET.x - TARGET.w / 2, GROUND - 46, 3, 46);
    D.sprite(ctx, assets.hero, 24, GROUND + 1, 40);
    for (const a of st.arrows) {
      if (a.done && !a.hit) continue;
      ctx.strokeStyle = D.C.ink; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(a.x - 16, GROUND - 22); ctx.lineTo(a.x, GROUND - 22); ctx.stroke(); ctx.lineWidth = 1;
      ctx.fillStyle = D.C.ink; ctx.beginPath(); ctx.moveTo(a.x + 4, GROUND - 22); ctx.lineTo(a.x - 2, GROUND - 26); ctx.lineTo(a.x - 2, GROUND - 18); ctx.fill();
      if (!a.hit && a.x > TARGET.x) D.text(ctx, '판정 없이 통과', a.x, GROUND - 36, { size: 8, color: D.C.white, bg: D.C.off, align: 'center' });
    }
    D.text(ctx, `화살 명중 ${st.hits} / ${st.shots}발 · 한 틱 이동 ${ARROW_SPEED * s.server.every}px`, 8, 168, { size: 10, color: D.C.white, bg: st.hits === st.shots ? D.C.on : D.C.off });
    D.drawPopups(ctx, s);
  },
};
