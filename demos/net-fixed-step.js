import { createJumper, stepJumper, createFixedStepper } from '../src/core/net-c.js';
import * as D from '../src/engine/draw.js';
import { tag, card } from '../src/engine/net-c-ui.js';

// 테스트도 같은 값을 쓴다
export const FIX = {
  jump: { vx: 300, vy: 420, g: -1200 }, // px/s, px/s, px/s²
  wall: { x0: 100, x1: 118, top: 60 },
  launch: 20, // 이 프레임에 두 기기가 같이 뛴다
  machines: [{ name: '기기 A', fps: 60 }, { name: '기기 B', fps: 12 }],
};
const S = 0.62; // 화면 배율
const X0 = 46;
const LANES = [96, 166]; // 바닥 y
const sx = (x) => X0 + x * S;

function makeLane(m) {
  return { m, body: createJumper(FIX.jump), stepper: createFixedStepper(1 / 60), every: 60 / m.fps, steps: 0, trail: [], wasBlocked: false, landed: false };
}

export default {
  id: 'net-fixed-step',
  keys: ['jump'],
  frames: 120,
  variants: [
    { label: 'OFF', sub: '가변 dt: 프레임 시간만큼 한 번에 계산', params: { fixed: false } },
    { label: 'ON', sub: '고정 dt: 1/60초씩 나눠 계산', params: { fixed: true } },
  ],
  input: (f) => ({ jump: f >= FIX.launch && f < FIX.launch + 6 }),
  init: () => ({ lanes: FIX.machines.map(makeLane), started: false }),
  update(s, inp, { frame, params }) {
    if (inp.jumpPressed) s.started = true;
    if (!s.started) return;
    const t = frame - FIX.launch + 1; // 점프 뒤 흐른 프레임 수
    s.lanes.forEach((L, i) => {
      if (t % L.every !== 0) return; // 이 기기는 아직 다음 프레임이 안 왔다
      const elapsed = L.every / 60;
      const b = L.body;
      const step = (dt) => { if (b.landedX === null) L.steps++; stepJumper(b, dt, { wall: FIX.wall }); };
      if (params.fixed) L.stepper.advance(elapsed, step);
      else step(elapsed);
      L.trail.push({ x: sx(b.x), y: LANES[i] - b.h * S });
      if (b.blocked && !L.wasBlocked) { L.wasBlocked = true; D.popup(s, '벽에 막힘', sx(FIX.wall.x0) - 24, LANES[i] - 50, D.C.off, 60); }
      if (b.landedX !== null && !L.landed) {
        L.landed = true;
        if (!b.blocked) D.popup(s, `착지 x=${Math.round(b.landedX)}`, sx(b.landedX) - 40, LANES[i] - 22, D.C.on, 60);
      }
    });
  },
  trace: (s) => s.lanes.map((L) => ({ x: +L.body.x.toFixed(1), apex: +L.body.apex.toFixed(1), blocked: L.body.blocked, steps: L.steps, landed: L.body.landedX })),
  draw(ctx, s, { assets, params }) {
    D.background(ctx, { hills: false });
    tag(ctx, '같은 점프 입력 · 실제 계산', 30);
    s.lanes.forEach((L, i) => {
      const gy = LANES[i];
      const b = L.body;
      // 바닥과 벽
      ctx.fillStyle = D.C.dirt; ctx.fillRect(0, gy, D.PANEL_W, 8);
      ctx.fillStyle = D.C.grass; ctx.fillRect(0, gy, D.PANEL_W, 3);
      const wx = sx(FIX.wall.x0), ww = (FIX.wall.x1 - FIX.wall.x0) * S, wh = FIX.wall.top * S;
      ctx.fillStyle = '#a0703f'; ctx.fillRect(wx, gy - wh, ww, wh);
      ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(wx, gy - wh, 3, wh);
      // 기기 B 줄에는 A의 궤적을 흐리게 겹쳐 비교
      if (i === 1) { ctx.fillStyle = 'rgba(62,99,221,0.3)'; for (const p of s.lanes[0].trail) { ctx.beginPath(); ctx.arc(p.x, p.y + LANES[1] - LANES[0], 1.5, 0, 7); ctx.fill(); } }
      // 궤적: 계산한 지점마다 점
      ctx.fillStyle = i === 0 ? D.C.info : (b.blocked ? D.C.off : D.C.on);
      for (const p of L.trail) { ctx.beginPath(); ctx.arc(p.x, p.y, 2, 0, 7); ctx.fill(); }
      D.sprite(ctx, assets.hero, sx(b.x) - 7, gy - b.h * S + 1, 26); // x는 몸 앞쪽 끝
      // 이름표와 숫자 (오른쪽)
      const cx = D.PANEL_W - 122, cy = gy - 56;
      card(ctx, cx, cy, 118, 40);
      D.text(ctx, `${L.m.name} · ${L.m.fps}fps (${Math.round(1000 / L.m.fps)}ms마다)`, cx + 5, cy + 8, { size: 9 });
      D.text(ctx, `계산 ${L.steps}번 · 최고 ${Math.round(b.apex)}px`, cx + 5, cy + 20, { size: 9, color: b.blocked ? D.C.off : D.C.ink });
      const res = b.blocked ? '결과: 벽에 막힘' : b.landedX !== null ? `결과: 넘어서 착지` : '';
      if (res) D.text(ctx, res, cx + 5, cy + 32, { size: 9, color: b.blocked ? D.C.off : D.C.on });
    });
    D.drawPopups(ctx, s);
  },
};
