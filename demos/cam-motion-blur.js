import * as D from '../src/engine/draw.js';
import * as P from '../src/engine/cam-a-post.js';
import { shutterTimes } from '../src/core/cam-a.js';

// 카메라는 고정. 움직이는 물체(블롭, 던진 보석)만 셔터가 열린 동안의 서브프레임 16장에 실제로 그려 평균(누적)한다.
// 멈춘 주인공은 12장이 같은 자리라 그대로 선명하다.
const W = 320, H = 180, GROUND = 140;
const SHUTTER = 1; // 360°: 프레임 시간 전체 동안 열림
const SUB = 16;
const ss = (k) => (k <= 0 ? 0 : k >= 1 ? 1 : k * k * (3 - 2 * k));
const seg = (t, t0, t1, x0, x1) => x0 + (x1 - x0) * ss((t - t0) / (t1 - t0));

// 연속 시간 t(프레임)에서의 위치
function blobX(t) {
  if (t < 90) return seg(t, 10, 36, -40, 220); // 달려와서 멈춤
  if (t < 190) return seg(t, 90, 116, 220, 380); // 다시 달려 나감
  return seg(t, 196, 224, -40, 380); // 전속력으로 가로지름
}
const GEM0 = { t: 130, x: 70, y: 100, vx: 5.6, vy: -6.6, g: 0.3 };
function gemPos(t) {
  if (t < GEM0.t) return null;
  const k = t - GEM0.t;
  const p = { x: GEM0.x + GEM0.vx * k, y: GEM0.y + GEM0.vy * k + 0.5 * GEM0.g * k * k };
  return p.y > 200 || p.x > 340 ? null : p;
}
const speedOf = (fn, t) => {
  const a = fn(t - 0.5), b = fn(t + 0.5);
  if (!a || !b) return 0;
  return typeof a === 'number' ? Math.abs(b - a) : Math.hypot(b.x - a.x, b.y - a.y);
};

function drawStatic(c, assets) {
  P.sky(c, W, H, '#8fd3ff', '#e8f7ff', GROUND);
  P.hills(c, W, 112, D.C.hillFar, 8, 0.03);
  P.hills(c, W, 128, D.C.hillNear, 5, 0.05, 1);
  P.ground(c, W, GROUND);
  if (assets.tree) D.sprite(c, assets.tree, 280, GROUND + 2, 66);
  if (assets.hero) D.sprite(c, assets.hero, 52, GROUND + 1, 42);
}

export default {
  id: 'cam-motion-blur',
  keys: [],
  frames: 250,
  variants: [
    { label: 'OFF', sub: '셔터 한순간: 서브프레임 1장', params: { sub: 1 } },
    { label: 'ON', sub: `셔터 360°: 서브프레임 ${SUB}장을 평균`, params: { sub: SUB } },
  ],
  init: () => ({ t: 0 }),
  update(s, inp, { frame }) { s.t = frame; },
  trace: (s) => ({ blob: Math.round(blobX(s.t)), v: +speedOf(blobX, s.t).toFixed(1) }),
  draw(ctx, s, { assets, params, index }) {
    if (!s.bg) {
      const st = P.surface(`mb-bg-${index}`);
      drawStatic(st.ctx, assets);
      s.bg = P.readLinear(st);
    }
    const buf = Float32Array.from(s.bg);
    const mv = P.surface(`mb-mv-${index}`);
    const acc = new Float32Array(W * H * 4);
    const times = params.sub > 1 ? shutterTimes(params.sub, SHUTTER) : [0];
    for (const dt of times) {
      mv.ctx.clearRect(0, 0, W, H);
      const t = s.t + dt;
      if (assets.blob) D.sprite(mv.ctx, assets.blob, blobX(t), GROUND + 1, 30);
      const g = gemPos(t);
      if (g && assets.gem) D.sprite(mv.ctx, assets.gem, g.x, g.y, 20, { pivot: 'center', rot: (t - GEM0.t) * 0.25 });
      const l = P.readLinear(mv, true);
      for (let i = 0; i < acc.length; i++) acc[i] += l[i] / times.length;
    }
    P.over(buf, acc);
    P.present(ctx, `mb-${index}`, buf, W, H);

    // 속도와 꼬리 길이(속도 × 셔터) 표시
    const on = params.sub > 1;
    const vb = speedOf(blobX, s.t), bx = blobX(s.t);
    if (bx > -10 && bx < 330) {
      const tail = on ? vb * SHUTTER : 0;
      P.card(ctx, `${vb.toFixed(0)}px/f → 꼬리 ${tail.toFixed(0)}px`, Math.max(60, Math.min(260, bx)), GROUND + 16, on && tail >= 2 ? D.C.on : 'rgba(27,31,39,0.85)', 'center');
    }
    const g = gemPos(s.t);
    if (g && g.y < 170 && g.x < 300) {
      const vg = speedOf(gemPos, s.t);
      P.card(ctx, `${vg.toFixed(0)}px/f → 꼬리 ${(on ? vg * SHUTTER : 0).toFixed(0)}px`, Math.max(60, Math.min(260, g.x)), Math.max(46, g.y - 20), on ? D.C.on : 'rgba(27,31,39,0.85)', 'center');
    }
    P.card(ctx, '멈춘 주인공: 꼬리 0px', 8, 30);
  },
};
