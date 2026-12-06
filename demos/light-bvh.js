import * as D from '../src/engine/draw.js';
import { tag } from '../src/engine/light-a-grid.js';
import { createBvhScene, bruteForceTrace } from '../src/core/light-a.js';

// 나무(줄기+잎 2칸)와 상자 24개. 물건마다 부품 상자 1~3개 → 각 물건의 BLAS
const TREE = [{ x0: 4, y0: 10, x1: 8, y1: 26 }, { x0: 0, y0: 0, x1: 12, y1: 10 }, { x0: 2, y0: -6, x1: 10, y1: 0 }];
const CRATE = [{ x0: 0, y0: 10, x1: 14, y1: 24 }];
const EYE = { x: 14, y: 84 };
const HOLD = 22;
const ANGLES = [-0.4, -0.27, -0.15, -0.04, 0.07, 0.18, 0.3, 0.42];
const CART_K = 24, CART_Y = 130;
const cartX = (k) => 300 - k * 30;
const CART = [{ x0: 0, y0: 6, x1: 22, y1: 16 }, { x0: 2, y0: 0, x1: 10, y1: 6 }];
function makeObjects() {
  const r = D.rng(9);
  const objs = [];
  // 8칸 × 3줄 엇갈린 배치 + 약간의 흔들림 (사이로 광선이 빠져나갈 틈이 생긴다)
  for (let row = 0; row < 3; row++) for (let col = 0; col < 8; col++) {
    const pos = { x: 62 + col * 30 + (row % 2) * 15 + Math.round(r() * 6), y: 28 + row * 34 + Math.round(r() * 6) };
    objs.push({ parts: objs.length % 4 === 3 ? CRATE : TREE, pos });
  }
  objs.push({ parts: CART, pos: { x: cartX(0), y: CART_Y } }); // 움직이는 수레 (마지막)
  return objs;
}

export default {
  id: 'light-bvh',
  keys: [],
  frames: HOLD * ANGLES.length,
  variants: [
    { label: 'OFF', sub: '계층 없음: 부품 상자를 전부 검사', params: { bvh: false } },
    { label: 'ON', sub: 'BVH: TLAS(물건) → BLAS(부품)', params: { bvh: true } },
  ],
  init: ({ params }) => {
    const scene = createBvhScene(makeObjects());
    return cast({ scene, blas0: scene.blasBuilds, tlas0: scene.tlasBuilds, k: 0, total: 0, casts: 0 }, params);
  },
  update(s, inp, { frame, params }) {
    const k = Math.min(ANGLES.length - 1, Math.floor(frame / HOLD));
    if (k !== s.k) {
      s.k = k;
      s.scene.move(CART_K, { x: cartX(k), y: CART_Y }); // 수레만 움직임: TLAS만 다시 만든다
      cast(s, params);
    }
  },
  trace: (s) => ({ k: s.k, tests: s.res.tests, t: s.res.t.toFixed(1), avg: (s.total / s.casts).toFixed(1), tlas: s.scene.tlasBuilds, blas: s.scene.blasBuilds }),
  draw(ctx, s, { params }) {
    ctx.fillStyle = '#e9eef5'; ctx.fillRect(0, 0, 320, 180);
    const sc = s.scene;
    for (const o of sc.objects) for (const b of o.parts) {
      const tree = o.parts === TREE;
      ctx.fillStyle = o.parts === CART ? '#8d6a4b' : tree ? (b === TREE[0] ? '#8a5a3b' : '#6cc04a') : '#c9a26b';
      ctx.fillRect(o.pos.x + b.x0, o.pos.y + b.y0, b.x1 - b.x0, b.y1 - b.y0);
    }
    // 검사한 상자
    if (params.bvh) {
      for (const v of s.res.visited) {
        ctx.strokeStyle = v.level === 'tlas' ? (v.hit ? D.C.info : 'rgba(62,99,221,0.45)') : (v.hit ? D.C.accent : 'rgba(255,178,36,0.6)');
        ctx.lineWidth = v.hit ? 2 : 1;
        ctx.strokeRect(v.box.x0 - 1, v.box.y0 - 1, v.box.x1 - v.box.x0 + 2, v.box.y1 - v.box.y0 + 2);
      }
    } else {
      ctx.strokeStyle = D.C.accent; ctx.lineWidth = 1.5;
      for (const o of sc.objects) for (const b of o.parts) ctx.strokeRect(o.pos.x + b.x0 - 1, o.pos.y + b.y0 - 1, b.x1 - b.x0 + 2, b.y1 - b.y0 + 2);
    }
    ctx.lineWidth = 1;
    // 광선과 맞은 점
    const d = s.dir, t = Math.min(s.res.t, 400);
    ctx.strokeStyle = D.C.off; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(EYE.x, EYE.y); ctx.lineTo(EYE.x + d.x * t, EYE.y + d.y * t); ctx.stroke(); ctx.lineWidth = 1;
    if (s.res.t < Infinity) { ctx.fillStyle = D.C.off; ctx.beginPath(); ctx.arc(EYE.x + d.x * t, EYE.y + d.y * t, 3.5, 0, 7); ctx.fill(); }
    ctx.fillStyle = D.C.ink; ctx.beginPath(); ctx.arc(EYE.x, EYE.y, 4, 0, 7); ctx.fill();
    const nT = s.res.visited ? s.res.visited.filter((v) => v.level === 'tlas').length : 0;
    const msg = params.bvh ? `검사한 상자 ${s.res.tests}개 (TLAS ${nT} + BLAS ${s.res.tests - nT})` : `검사한 상자 ${s.res.tests}개 (부품 전부)`;
    D.text(ctx, msg, 8, 162, { size: 10, color: D.C.white, bg: params.bvh ? D.C.on : D.C.off });
    D.text(ctx, params.bvh ? `수레 이동 ${sc.tlasBuilds - s.tlas0}번: BLAS 다시 만듦 ${sc.blasBuilds - s.blas0} · TLAS 갱신 ${sc.tlasBuilds - s.tlas0}` : `광선 하나마다 ${s.res.tests}번`, 8, 175, { size: 8, color: D.C.white, bg: 'rgba(27,31,39,0.75)' });
    tag(ctx, '2D 시뮬레이션', 175, 320);
  },
};

function cast(s, params) {
  const a = ANGLES[s.k];
  s.dir = { x: Math.cos(a), y: Math.sin(a) };
  s.res = params.bvh ? s.scene.trace(EYE, s.dir) : bruteForceTrace(s.scene, EYE, s.dir);
  s.total += s.res.tests; s.casts++;
  return s;
}
