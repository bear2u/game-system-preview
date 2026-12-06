import * as D from '../src/engine/draw.js';
import { tag } from '../src/engine/light-a-grid.js';
import { traceReflection } from '../src/core/light-a.js';

// 옆에서 본 방: 왼쪽 위 카메라가 반짝이는 바닥을 내려다본다. 등불은 카메라 화면(노란 부채꼴) 밖 위쪽에 매달려 있다.
const FLOOR = 140;
const VIEW = { eye: { x: 14, y: 44 }, a0: 0.22, a1: 1.25 };
const CRATE = { x0: 192, y0: 114, x1: 218, y1: FLOOR, color: '#c9a26b' };
const PLANT = { x0: 270, y0: 100, x1: 282, y1: FLOOR, color: '#30a46c' };
const HOLD = 30, SPOTS = [150, 180, 210, 240, 270];
const lanternAt = (k) => ({ x0: SPOTS[k] - 8, y0: 26, x1: SPOTS[k] + 8, y1: 46, color: '#ffb224' });
const SKY = '#9db4cc';
const under = (x) => [CRATE, PLANT].some((b) => x >= b.x0 - 1 && x <= b.x1 + 1);
const XS = Array.from({ length: 94 }, (_, i) => 34 + i * 3).filter((x) => !under(x));

export default {
  id: 'light-raytrace',
  keys: [],
  frames: HOLD * SPOTS.length,
  variants: [
    { label: 'OFF', sub: '미지원 기기: 화면 공간 반사로 대체', params: { mode: 'screen' } },
    { label: 'ON', sub: '레이 쿼리 지원: 하드웨어가 광선 검사', params: { mode: 'ray' } },
  ],
  init: ({ params }) => cast({ k: 0 }, params),
  update(s, inp, { frame, params }) {
    const k = Math.min(SPOTS.length - 1, Math.floor(frame / HOLD));
    if (k !== s.k) { s.k = k; cast(s, params); }
  },
  trace: (s) => ({ k: s.k, lanternHits: s.lanternHits, left: s.left }),
  draw(ctx, s, { params }) {
    ctx.fillStyle = '#dfe8f2'; ctx.fillRect(0, 0, 320, 180);
    // 카메라 화면(보이는 범위)
    const e = VIEW.eye, R = 420;
    ctx.fillStyle = 'rgba(255,214,102,0.28)';
    ctx.beginPath(); ctx.moveTo(e.x, e.y);
    ctx.lineTo(e.x + Math.cos(VIEW.a0) * R, e.y + Math.sin(VIEW.a0) * R);
    ctx.lineTo(e.x + Math.cos(VIEW.a1) * R, e.y + Math.sin(VIEW.a1) * R);
    ctx.fill();
    D.text(ctx, '카메라 화면', 60, 74, { size: 9, color: D.C.ink, bg: 'rgba(255,214,102,0.9)' });
    // 바닥과 반사 띠
    ctx.fillStyle = '#2f3542'; ctx.fillRect(0, FLOOR, 320, 40);
    s.refl.forEach((r) => { ctx.fillStyle = r.obj ? r.obj.color : SKY; ctx.fillRect(r.x - 1, FLOOR + 1, 3, 12); });
    // 물체
    const L = s.lantern;
    ctx.strokeStyle = '#4a4f5c'; ctx.beginPath(); ctx.moveTo((L.x0 + L.x1) / 2, 0); ctx.lineTo((L.x0 + L.x1) / 2, L.y0); ctx.stroke();
    for (const b of [CRATE, PLANT, L]) { ctx.fillStyle = b.color; ctx.fillRect(b.x0, b.y0, b.x1 - b.x0, b.y1 - b.y0); }
    D.text(ctx, '등불(화면 밖)', (L.x0 + L.x1) / 2, L.y1 + 8, { size: 8, color: D.C.ink, align: 'center' });
    // 반사 광선 몇 개
    s.refl.forEach((r, i) => {
      const toLantern = r.obj === L;
      if (i % 8 !== 3 && !toLantern) return;
      ctx.strokeStyle = toLantern ? 'rgba(255,140,0,0.9)' : 'rgba(62,99,221,0.6)';
      ctx.lineWidth = toLantern ? 1.5 : 1;
      ctx.beginPath(); ctx.moveTo(r.x, FLOOR); ctx.lineTo(r.end.x, r.end.y); ctx.stroke();
      if (r.left) { ctx.fillStyle = D.C.off; ctx.fillRect(r.end.x - 2, r.end.y - 2, 4, 4); }
    });
    ctx.lineWidth = 1;
    ctx.fillStyle = D.C.ink; ctx.beginPath(); ctx.arc(e.x, e.y, 4, 0, 7); ctx.fill();
    const msg = params.mode === 'ray'
      ? `반사 광선 ${s.refl.length}개 중 ${s.lanternHits}개가 등불을 찾음`
      : `반사 광선 ${s.left}개가 화면 밖으로 나가 포기 · 등불 0`;
    D.text(ctx, msg, 8, 162, { size: 9, color: D.C.white, bg: params.mode === 'ray' ? D.C.on : D.C.off });
    tag(ctx, params.mode === 'ray' ? '개념 · 화면 밖 물체도 반사됨' : '개념 · 빨간 점 = 화면을 벗어난 곳', 175, 320);
  },
};

function cast(s, params) {
  s.lantern = lanternAt(s.k);
  const boxes = [CRATE, PLANT, s.lantern];
  s.refl = XS.map((x) => {
    const d = { x: x - VIEW.eye.x, y: -(FLOOR - VIEW.eye.y) }; // 바닥에서 거울처럼 튕긴 방향
    return { x, ...traceReflection({ x, y: FLOOR - 0.5 }, d, boxes, VIEW, params.mode) };
  });
  s.lanternHits = s.refl.filter((r) => r.obj === s.lantern).length;
  s.left = s.refl.filter((r) => r.left).length;
  return s;
}
