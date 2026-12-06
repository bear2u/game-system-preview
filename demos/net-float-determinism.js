import { createBall, stepBall, toFixedWorld } from '../src/core/net-c.js';
import * as D from '../src/engine/draw.js';
import { tag, card, mono } from '../src/engine/net-c-ui.js';

// 테스트도 같은 값을 쓴다
export const FLT = {
  world: (() => {
    const pegs = [];
    for (let r = 0; r < 4; r++) for (let c = 0; c < 5; c++) pegs.push({ x: 44 + c * 34 + (r % 2) * 17, y: 72 + r * 24, r: 7 });
    return { pegs, box: { x0: 14, x1: 214, y0: 42, y1: 166 }, g: 0.3 };
  })(),
  start: [40.3, 50.1, 2.13, 0],
  one: 1024, // 고정소수점: 1px = 1024
  stepsPerFrame: 2,
};
const TRAIL = 14;

export default {
  id: 'net-float-determinism',
  keys: [],
  frames: 150,
  variants: [
    { label: '개념', color: D.C.off, sub: '소수점(float): 기기마다 더하는 순서가 다름', params: { fixed: false } },
    { label: '개념', color: D.C.on, sub: '정수(고정소수점): 순서가 달라도 같음', params: { fixed: true } },
  ],
  init: ({ params }) => {
    const world = params.fixed ? toFixedWorld(FLT.world, FLT.one) : FLT.world;
    const k = params.fixed ? FLT.one : 1;
    return { world, k, balls: ['A', 'B'].map(() => createBall(world, ...FLT.start)), trails: [[], []], gap: 0, splitAt: null, steps: 0 };
  },
  update(s, inp, { frame }) {
    for (let i = 0; i < FLT.stepsPerFrame; i++) {
      stepBall(s.balls[0], s.world, 'A');
      stepBall(s.balls[1], s.world, 'B');
      s.steps++;
    }
    const [a, b] = s.balls;
    s.gap = Math.hypot(a.x - b.x, a.y - b.y) / s.k;
    if (s.splitAt === null && s.gap > 1) { s.splitAt = s.steps; D.popup(s, `${s.steps}걸음 만에 1px 넘게 갈라짐`, 114, 34, D.C.off, 70); }
    s.balls.forEach((ball, i) => { s.trails[i].push({ x: ball.x / s.k, y: ball.y / s.k }); if (s.trails[i].length > TRAIL) s.trails[i].shift(); });
  },
  trace: (s) => ({ steps: s.steps, gap: s.gap, splitAt: s.splitAt }),
  draw(ctx, s, { params }) {
    D.background(ctx, { hills: false });
    const { box, pegs } = FLT.world;
    ctx.fillStyle = 'rgba(255,255,255,0.45)'; ctx.fillRect(box.x0 - 6, box.y0 - 6, box.x1 - box.x0 + 12, box.y1 - box.y0 + 12);
    ctx.fillStyle = '#6b7280';
    for (const p of pegs) { ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 7); ctx.fill(); }
    const colors = [D.C.info, D.C.accent];
    s.trails.forEach((t, i) => {
      ctx.strokeStyle = colors[i]; ctx.lineWidth = 1.5; ctx.globalAlpha = 0.7;
      ctx.beginPath(); t.forEach((p, k) => (k ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y))); ctx.stroke();
      ctx.globalAlpha = 1; ctx.lineWidth = 1;
    });
    s.balls.forEach((b, i) => {
      ctx.beginPath(); ctx.arc(b.x / s.k, b.y / s.k, i ? 6 : 4.5, 0, 7);
      if (i) { ctx.strokeStyle = colors[1]; ctx.lineWidth = 2.5; ctx.stroke(); ctx.lineWidth = 1; } else { ctx.fillStyle = colors[0]; ctx.fill(); }
    });
    // 오른쪽 설명 카드
    const cx = 222, w = D.PANEL_W - cx - 4;
    card(ctx, cx, 40, w, 128);
    D.text(ctx, '기기 A', cx + 5, 50, { size: 9, color: D.C.info });
    mono(ctx, '(y + v) + g/2', cx + 5, 62, { size: 8 });
    D.text(ctx, '기기 B', cx + 5, 76, { size: 9, color: '#c47f00' });
    mono(ctx, 'y + (v + g/2)', cx + 5, 88, { size: 8 });
    D.text(ctx, params.fixed ? '값: 1/1024px 정수' : '값: 64비트 소수', cx + 5, 102, { size: 8, color: '#6b7280' });
    D.text(ctx, '두 공의 거리', cx + 5, 118, { size: 9 });
    const gapStr = s.gap === 0 ? '0 (비트까지 같음)' : s.gap < 0.01 ? `${s.gap.toExponential(1)}px` : `${s.gap.toFixed(1)}px`;
    D.text(ctx, gapStr, cx + 5, 133, { size: 9, color: D.C.white, bg: s.gap > 1 ? D.C.off : s.gap > 0 ? D.C.accent : D.C.on });
    D.text(ctx, `${s.steps}걸음 계산`, cx + 5, 154, { size: 8, color: '#6b7280' });
    tag(ctx, '한 JS 안에서 기기 차이를 흉내 냄', 30);
    D.drawPopups(ctx, s);
  },
};
